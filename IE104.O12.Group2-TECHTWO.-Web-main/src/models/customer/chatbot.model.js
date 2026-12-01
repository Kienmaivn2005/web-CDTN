const db = require('../../config/db/connect')
const util = require('node:util')
const { getLatestBudget, getLatestCategoryId } = require('../../services/chatbot-utils')
const query = util.promisify(db.query).bind(db)

function stripHtml(value) {
    return String(value || '')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, ' ')
        .trim()
}

function getSalePrice(price, discount) {
    const discountPercent = Math.min(100, Math.max(0, Number(discount) || 0))
    return Math.round(Number(price) * (1 - discountPercent / 100))
}

async function findProducts(messages) {
    const userMessages = messages
        .filter(message => message.role === 'user')
        .map(message => message.content)
    const budgetVnd = getLatestBudget(userMessages)
    const categories = await query(
        'SELECT category_id, category_name FROM categories WHERE category_is_display = 1'
    )
    const categoryId = getLatestCategoryId(userMessages, categories)

    let sql = `
        SELECT
            p.product_id,
            p.product_name,
            p.product_avt_img,
            p.product_rate,
            p.product_description,
            c.category_name,
            pv.product_variant_id,
            pv.product_variant_name,
            pv.product_variant_price,
            pv.product_variant_available,
            pv.product_variant_is_bestseller,
            d.discount_amount
        FROM products p
        JOIN categories c ON c.category_id = p.category_id
        JOIN product_variants pv ON pv.product_id = p.product_id
        LEFT JOIN view_discounts d ON d.discount_id = pv.discount_id
        WHERE p.product_is_display = 1
            AND c.category_is_display = 1
            AND pv.product_variant_is_display = 1
            AND pv.product_variant_is_stock = 1
            AND pv.product_variant_available > 0
    `
    const params = []

    if (categoryId) {
        sql += ' AND c.category_id = ?'
        params.push(categoryId)
    }

    sql += `
        ORDER BY
            pv.product_variant_is_bestseller DESC,
            p.product_rate DESC,
            pv.product_variant_price ASC
        LIMIT 120
    `

    const rows = await query(sql, params)
    const bestVariantByProduct = new Map()

    rows.forEach(row => {
        const discountPercent = Math.min(100, Math.max(0, Number(row.discount_amount) || 0))
        const product = {
            variantId: Number(row.product_variant_id),
            productId: Number(row.product_id),
            name: row.product_name,
            category: row.category_name,
            variant: row.product_variant_name,
            priceVnd: getSalePrice(row.product_variant_price, discountPercent),
            originalPriceVnd: Number(row.product_variant_price),
            discountPercent,
            rating: Number(row.product_rate) || 0,
            available: Number(row.product_variant_available) || 0,
            bestseller: Boolean(row.product_variant_is_bestseller),
            image: row.product_avt_img,
            description: stripHtml(row.product_description).slice(0, 700),
        }

        const current = bestVariantByProduct.get(product.productId)
        if (!current || product.priceVnd < current.priceVnd)
            bestVariantByProduct.set(product.productId, product)
    })

    let candidates = Array.from(bestVariantByProduct.values())
    const inBudget = budgetVnd
        ? candidates.filter(product => product.priceVnd <= budgetVnd)
        : candidates

    if (budgetVnd && inBudget.length) {
        candidates = inBudget
    } else if (budgetVnd) {
        candidates = candidates
            .sort((a, b) => a.priceVnd - b.priceVnd)
            .slice(0, 5)
    } else {
        candidates.sort((a, b) =>
            Number(b.bestseller) - Number(a.bestseller) ||
            b.rating - a.rating ||
            a.priceVnd - b.priceVnd
        )
    }

    candidates = candidates.slice(0, 40)
    if (!candidates.length)
        return { budgetVnd, categoryName: null, candidates: [] }

    const productIds = [...new Set(candidates.map(product => product.productId))]
    const details = await query(
        `SELECT product_id, product_detail_name, product_detail_value, product_detail_unit
         FROM product_details
         WHERE product_id IN (?)`,
        [productIds]
    )
    const detailsByProduct = new Map()

    details.forEach(detail => {
        const productDetails = detailsByProduct.get(Number(detail.product_id)) || []
        productDetails.push({
            name: detail.product_detail_name,
            value: stripHtml(detail.product_detail_value).slice(0, 300),
            unit: detail.product_detail_unit || '',
        })
        detailsByProduct.set(Number(detail.product_id), productDetails)
    })

    candidates = candidates.map(product => ({
        ...product,
        fitsBudget: !budgetVnd || product.priceVnd <= budgetVnd,
        details: (detailsByProduct.get(product.productId) || []).slice(0, 16),
    }))

    const categoryName = categoryId
        ? categories.find(category => Number(category.category_id) === Number(categoryId)).category_name
        : null

    return { budgetVnd, categoryName, candidates }
}

module.exports = { findProducts }
