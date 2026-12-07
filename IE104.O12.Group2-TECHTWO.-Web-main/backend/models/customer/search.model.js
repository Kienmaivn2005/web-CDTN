const db = require('../../config/db/connect')
const util = require('node:util')
const query = util.promisify(db.query).bind(db)

function parsePage(value) {
    const page = Number(value)
    return Number.isSafeInteger(page) && page > 0 ? page : 1
}

function isEnabled(value) {
    return value === '1' || value === 'true'
}

function resolvePriceBounds(q) {
    const bounds = { min: null, max: null }
    const range = String(q.priceRange || '').trim()
    if (range === 'under-5m') bounds.max = 5000000
    else if (range === '5m-10m') { bounds.min = 5000000; bounds.max = 10000000 }
    else if (range === '10m-15m') { bounds.min = 10000000; bounds.max = 15000000 }
    else if (range === '15m-20m') { bounds.min = 15000000; bounds.max = 20000000 }
    else if (range === 'over-20m') bounds.min = 20000000

    if (q.min_price !== undefined && q.min_price !== '' && !Number.isNaN(Number(q.min_price))) {
        bounds.min = Number(q.min_price)
    }
    if (q.max_price !== undefined && q.max_price !== '' && !Number.isNaN(Number(q.max_price))) {
        bounds.max = Number(q.max_price)
    }
    return bounds
}

function resolveOrderSql(q) {
    const sort = String(q.sort || '').trim()
    if (sort === 'price_asc' || sort === 'price-a-to-z') {
        return ' ORDER BY product_variant_price ASC, product_name ASC'
    }
    if (sort === 'price_desc' || sort === 'price-z-to-a') {
        return ' ORDER BY product_variant_price DESC, product_name ASC'
    }
    if (sort === 'sale') {
        return ' ORDER BY product_variant_is_bestseller DESC, product_view_count DESC'
    }
    if (sort === 'rating') {
        return ' ORDER BY product_rate DESC, product_view_count DESC'
    }
    if (sort === 'newest') {
        return ' ORDER BY product_lastdate_added DESC'
    }
    if (sort === 'hot') {
        return ' ORDER BY product_variant_is_bestseller DESC, product_view_count DESC'
    }

    const hot = isEnabled(q.hotProduct)
    const newest = isEnabled(q.newProduct)
    if (hot && newest) {
        return ' ORDER BY product_variant_is_bestseller DESC, product_view_count DESC, product_lastdate_added DESC'
    }
    if (hot) {
        return ' ORDER BY product_variant_is_bestseller DESC, product_view_count DESC'
    }
    if (newest) {
        return ' ORDER BY product_lastdate_added DESC'
    }
    return ' ORDER BY product_variant_is_bestseller DESC, product_name ASC'
}

function buildFilterQuery(req, baseConditions = [], baseParams = []) {
    const conditions = [...baseConditions]
    const params = [...baseParams]
    const q = req.query || {}

    if (isEnabled(q.discount)) {
        conditions.push('discount_amount IS NOT NULL')
    }

    const brand = String(q.brand || '').trim().slice(0, 60)
    if (brand) {
        conditions.push(
            '(product_name LIKE ? OR EXISTS (SELECT 1 FROM products p JOIN suppliers s ON s.supplier_id = p.supplier_id WHERE p.product_id = view_products_resume.product_id AND s.supplier_name LIKE ?))'
        )
        params.push(`%${brand}%`, `%${brand}%`)
    }

    const { min, max } = resolvePriceBounds(q)
    if (min !== null) {
        conditions.push('product_variant_price >= ?')
        params.push(min)
    }
    if (max !== null) {
        conditions.push('product_variant_price <= ?')
        params.push(max)
    }

    const whereSql = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : ''
    const orderSql = resolveOrderSql(q)
    const filters = {
        searchKey: String(q.searchKey || q.q || '').trim().slice(0, 100),
        category_id: q.category_id ? Number(q.category_id) : null,
        brand,
        priceRange: String(q.priceRange || '').trim(),
        sort: String(q.sort || '').trim(),
        discount: isEnabled(q.discount),
        hotProduct: isEnabled(q.hotProduct),
        newProduct: isEnabled(q.newProduct),
    }

    return { whereSql, params, orderSql, filters }
}

async function getProductPage({ whereSql, params, page, limit, orderSql, extra }) {
    const countRows = await query(
        `SELECT COUNT(*) AS total FROM view_products_resume${whereSql}`,
        params
    )
    const totalRow = Number((countRows[0] && countRows[0].total) || 0)
    const totalPage = Math.max(1, Math.ceil(totalRow / limit))
    const currentPage = Math.min(parsePage(page), totalPage)
    const offset = (currentPage - 1) * limit
    const products = await query(
        `SELECT * FROM view_products_resume${whereSql}${orderSql} LIMIT ?, ?`,
        [...params, offset, limit]
    )
    return {
        products,
        totalRow,
        totalPage,
        page: currentPage,
        limit,
        ...extra,
    }
}

const search = {}

search.findProductsBySearchKey = async (req, limit = 24) => {
    const searchKey = String(req.query.searchKey || req.query.q || '').trim().slice(0, 100)
    const baseConditions = []
    const baseParams = []

    if (searchKey) {
        baseConditions.push('(product_name LIKE ? OR category_name LIKE ?)')
        baseParams.push(`%${searchKey}%`, `%${searchKey}%`)
    }

    const { whereSql, params, orderSql, filters } = buildFilterQuery(req, baseConditions, baseParams)

    return getProductPage({
        whereSql,
        params,
        page: req.query.page,
        limit,
        orderSql,
        extra: { searchKey, filters },
    })
}

search.findProductsByCateId = async (req, limit = 24) => {
    const categoryId = Number(req.query.category_id)
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
        return {
            products: [],
            category_id: null,
            category_name: '',
            totalRow: 0,
            totalPage: 1,
            page: 1,
            limit,
            filters: {},
        }
    }

    const { whereSql, params, orderSql, filters } = buildFilterQuery(req, ['category_id = ?'], [categoryId])

    return getProductPage({
        whereSql,
        params,
        page: req.query.page,
        limit,
        orderSql,
        extra: {
            category_id: categoryId,
            category_name: String(req.query.category_name || '').slice(0, 100),
            filters,
        },
    })
}

module.exports = search
