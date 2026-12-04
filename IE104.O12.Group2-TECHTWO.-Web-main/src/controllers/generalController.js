const index = require('../models/customer/index.model')
const order = require('../models/customer/order.model')
const general = require('../models/general.model')

const generalController = () => { }

// [GET] /general/product_variant_info?product_variant_id=x
generalController.getProductVariantInfo = async (req, res) => {
    const product_variant_id = Number(req.query.product_variant_id)
    if (!Number.isSafeInteger(product_variant_id) || product_variant_id < 1) {
        return res.status(400).json({ status: 'error', message: 'Mã sản phẩm không hợp lệ' })
    }
    const productVariantInfo = await general.getVariantProduct(product_variant_id)

    if (Array.isArray(productVariantInfo) && productVariantInfo.length) {
        return res.status(200).json({
            status: 'success',
            productVariantInfo: productVariantInfo,
        })
    } else {
        return res.status(404).json({
            status: 'error',
        })
    }
}

// [GET] /general/count_cart
generalController.getCountCart = async (req, res) => {
    let customer_id = req.user.customer_id

    let countCart = await index.getCountCart(customer_id)

    return res.status(200).json({ status: 'success', countCart });
}

// [GET] /general/short_cart_list
generalController.getShortCartList = async (req, res) => {
    let customer_id = req.user.customer_id
    const shortCartList = await index.getShortCart(customer_id);
    return res.status(200).json({ status: 'success', shortCartList });
}

// [GET] /general/check_cart
generalController.checkCart = async (req, res) => {
    let customer_id = req.user.customer_id
    const product_variant_id = Number(req.body.product_variant_id)
    if (!Number.isSafeInteger(product_variant_id) || product_variant_id < 1) {
        return res.status(400).json({ status: 'error', message: 'Mã sản phẩm không hợp lệ' })
    }

    let checkCart = await index.checkCart(customer_id, product_variant_id)

    return res.status(200).json({ status: checkCart ? 'exist' : 'notExist' })
}


module.exports = generalController