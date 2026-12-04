const general = require('../../models/general.model')
const db = require('../../config/db/connect');
const util = require('node:util')
const query = util.promisify(db.query).bind(db)


const product = function () { }

product.getProductInfo = async (product_variant_id) => {
    const variantId = Number(product_variant_id)
    if (!Number.isSafeInteger(variantId) || variantId < 1) return null
    const rows = await query(
        `SELECT p.* FROM products p
         JOIN product_variants pv ON pv.product_id = p.product_id
         WHERE pv.product_variant_id = ? AND pv.product_variant_is_display = 1
           AND p.product_is_display = 1
         LIMIT 1`,
        [variantId]
    )
    return rows[0] || null
}

product.getProductDetails = async (product_variant_id) => {
    const productId = await general.getProductId(product_variant_id)
    if (!productId) return []
    return query('SELECT * FROM product_details WHERE product_id = ?', [productId])
}

product.getProductImgs = async (product_variant_id) => {
    const productId = await general.getProductId(product_variant_id)
    if (!productId) return []
    return query('SELECT * FROM product_imgs WHERE product_id = ?', [productId])
}

product.getProductFeedbacks = async (product_variant_id) => {
    const productId = await general.getProductId(product_variant_id)
    if (!productId) return []
    return query(
        'SELECT * FROM view_product_feedbacks WHERE product_id = ?',
        [productId]
    )
}

module.exports = product

