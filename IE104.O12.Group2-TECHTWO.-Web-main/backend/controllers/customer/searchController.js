const index = require('../../models/customer/index.model')
const search = require('../../models/customer/search.model')
const product = require('../../models/customer/product.model')
const general = require('../../models/general.model')

const searchController = () => { }

// [GET] /search/results
searchController.results = async (req, res) => {
    let header = await index.header(req)
    let header_user = await index.header_user(req)
    let formatFunction = await general.formatFunction()

    let productListResults = 0

    if (req.query.category_id) {
        productListResults = await search.findProductsByCateId(req, 24)
    } else {
        productListResults = await search.findProductsBySearchKey(req, 24)
    }

    res.status(200).render('./pages/search/results', {
        header: header,
        user: header_user,
        productListResults: productListResults,
        formatFunction: formatFunction,
    })
}

// [GET] /product/:productId | /san-pham/:slug | /search/:productId
searchController.detail = async (req, res) => {
    const rawParam = String(req.params.product_variant_id || '')
    const product_variant_id = parseInt(rawParam, 10)
    if (!Number.isSafeInteger(product_variant_id) || product_variant_id < 1) {
        return res.status(404).render('./pages/site/404-error')
    }
    let header = await index.header(req)
    let header_user = await index.header_user(req)
    let formatFunction = await general.formatFunction()

    const productInfo = await product.getProductInfo(product_variant_id)
    if (!productInfo) return res.status(404).render('./pages/site/404-error')

    const [
        productImgs,
        variantProducts,
        productDetails,
        productFeedbacks,
        cateProducts,
        notCateProducts,
    ] = await Promise.all([
        product.getProductImgs(product_variant_id),
        general.getProductVariants(product_variant_id),
        product.getProductDetails(product_variant_id),
        product.getProductFeedbacks(product_variant_id),
        general.getCateProducts(req, product_variant_id, 8),
        general.getNotCateProducts(req, product_variant_id, 12),
    ])

    res.status(200).render('./pages/search/detail', {
        user: header_user,
        header: header,
        product_variant_id: product_variant_id,
        productInfo: productInfo,
        productImgs: productImgs,
        variantProducts: variantProducts,
        productDetails: productDetails,
        productFeedbacks: productFeedbacks,
        cateProducts: cateProducts,
        notCateProducts: notCateProducts,
        formatFunction: formatFunction,
    })
}

module.exports = searchController
