const account = require('../../models/customer/account.model')
const index = require('../../models/customer/index.model')
const general = require('../../models/general.model')

const accountController = () => { }

// [GET] /account/information
accountController.information = async (req, res) => {
    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    res.render('./pages/account/information', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

//GET /account/edit-information
accountController.getEditInformation = async (req, res) => {
    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    res.render('./pages/account/edit-information', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

//POST /account/edit-information
accountController.editInformation = async (req, res) => {
    try {
        await account.updateInfo(req)
        return res.status(200).json({ status: 'success' })
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ status: 'error', error: error.message })
        }
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ status: 'error', error: 'Số điện thoại đã được sử dụng.' })
        }
        console.error('Profile update failed:', error)
        return res.status(500).json({ status: 'error', error: 'Không thể cập nhật thông tin lúc này.' })
    }
}


// [GET] /account/pruchase-history
accountController.purchaseHistory = async (req, res) => {
    let customer_id = req.user.customer_id
    let order_status = req.query.order_status ?? 0
    let order_id = req.params.order_id ?? 0

    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    let purchaseHistory = await account.getPurchaseHistory(customer_id, order_status, order_id)

    res.render('./pages/account/purchase-history', {
        header: header,
        user: header_user,
        purchaseHistory: purchaseHistory,
        formatFunction: formatFunction,
    })
}

// [GET] /account/pruchase-history/detail
accountController.purchaseDetail = async (req, res) => {
    let customer_id = req.user.customer_id
    let order_status = req.body.order_status ?? 0
    let order_id = req.params.order_id ?? 0

    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    let purchaseHistory = await account.getPurchaseHistory(customer_id, order_status, order_id)
    if (!purchaseHistory.length) {
        return res.status(404).render('./pages/site/404-error')
    }

    res.render('./pages/account/purchase-detail', {
        header: header,
        user: header_user,
        purchaseHistory: purchaseHistory[0],
        formatFunction: formatFunction,
    })
}

// [GET] /account/feedback
accountController.feedback = async (req, res) => {
    let order_id = req.query.order_id
    let customer_id = req.user.customer_id

    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()
    let orderDetails = await account.getDetailPurchaseHistorys(order_id, customer_id)

    res.render('./pages/account/feedback', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
        orderDetails: orderDetails,
    })
}

// [POST] /account/feedback
accountController.sendFeedback = async (req, res) => {
    const orderId = Number(req.body.order_id)
    const feedbacks = req.body.feedbacks
    if (!Number.isSafeInteger(orderId) || orderId < 1 ||
        !Array.isArray(feedbacks) || !feedbacks.length || feedbacks.length > 50) {
        return res.status(400).json({ status: 'error', message: 'Thông tin đánh giá không hợp lệ' })
    }

    const normalized = []
    const seenVariants = new Set()
    for (const feedback of feedbacks) {
        const variantId = Number(feedback && feedback.product_variant_id)
        const rate = Number(feedback && feedback.feedback_rate)
        const content = String(feedback && feedback.feedback_content || '').trim()
        if (!Number.isSafeInteger(variantId) || variantId < 1 ||
            !Number.isInteger(rate) || rate < 1 || rate > 5 || content.length > 2000 ||
            seenVariants.has(variantId)) {
            return res.status(400).json({ status: 'error', message: 'Thông tin đánh giá không hợp lệ' })
        }
        seenVariants.add(variantId)
        normalized.push({
            product_variant_id: variantId,
            feedback_rate: rate,
            feedback_content: content,
        })
    }

    try {
        await account.insertFeedbacks(req.user.customer_id, orderId, normalized)
        return res.status(200).json({ status: 'success' })
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ status: 'error', message: error.message })
        }
        console.error('sendFeedback error:', error)
        return res.status(500).json({ status: 'error', message: 'Không thể gửi đánh giá' })
    }
}

accountController.checkUser = async (req, res) => {
    account.checkPassword(req, function (err, wrong, success) {
        if (err) {
            return res.json({
                status: 'error',
                error: 'Lỗi truy cập.',
            })
        } else if (wrong) {
            return res.json({
                status: 'wrongPassword',
                error: 'Mật khẩu không chính xác!',
            })
        } else if (success) {
            return res.json({
                status: 'success',
                error: 'Thành công.',
            })
        }
    })
}

// [GET] /account/warranty-claim
accountController.warrantyClaim = async (req, res) => {
    let customer_id = req.user.customer_id
    let order_status = req.query.order_status ?? 0
    let order_id = req.params.order_id ?? 0

    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    let purchaseHistory = await account.getPurchaseHistory(customer_id, order_status, order_id)

    res.render('./pages/account/warranty-claim', {
        header: header,
        user: header_user,
        purchaseHistory: purchaseHistory,
        formatFunction: formatFunction,
    })
}

//GET /account/changePassword
accountController.changePassword = async (req, res) => {
    let customer_id = req.user.customer_id

    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    res.render('./pages/account/changePassword', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

//GET /account/sidebar_account
accountController.mobileAccount = async (req, res) => {
    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    res.render('./pages/account/mobile-account', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
    })
}

module.exports = accountController