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

async function getProductPage({ whereSql, params, page, limit, orderSql, extra }) {
    const countRows = await query(
        `SELECT COUNT(*) AS total FROM view_products_resume${whereSql}`,
        params
    )
    const totalRow = Number(countRows[0] && countRows[0].total || 0)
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
    const searchKey = String(req.query.searchKey || '').trim().slice(0, 100)
    const conditions = []
    const params = []

    if (searchKey) {
        conditions.push('(product_name LIKE ? OR category_name LIKE ?)')
        params.push(`%${searchKey}%`, `%${searchKey}%`)
    }
    if (isEnabled(req.query.discount)) conditions.push('discount_amount IS NOT NULL')

    const whereSql = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : ''
    const hot = isEnabled(req.query.hotProduct)
    const newest = isEnabled(req.query.newProduct)
    let orderSql = ''
    if (hot && newest) {
        orderSql = ' ORDER BY product_variant_is_bestseller DESC, product_view_count DESC, product_lastdate_added DESC'
    } else if (hot) {
        orderSql = ' ORDER BY product_variant_is_bestseller DESC, product_view_count DESC'
    } else if (newest) {
        orderSql = ' ORDER BY product_lastdate_added DESC'
    } else {
        orderSql = ' ORDER BY product_name ASC'
    }

    return getProductPage({
        whereSql,
        params,
        page: req.query.page,
        limit,
        orderSql,
        extra: { searchKey },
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
        }
    }

    return getProductPage({
        whereSql: ' WHERE category_id = ?',
        params: [categoryId],
        page: req.query.page,
        limit,
        orderSql: ' ORDER BY product_variant_is_bestseller DESC, product_name ASC',
        extra: {
            category_id: categoryId,
            category_name: String(req.query.category_name || '').slice(0, 100),
        },
    })
}

module.exports = search
