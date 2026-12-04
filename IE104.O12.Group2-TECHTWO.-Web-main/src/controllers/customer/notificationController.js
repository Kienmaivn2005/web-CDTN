const index = require('../../models/customer/index.model')
const general = require('../../models/general.model')
const notifications = require('../../models/customer/noti.model')

const notificationsController = () => { }

// [GET] /notification/account-update
notificationsController.order = async (req, res) => {
    let user_id = req.user.user_id

    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    let orders = await notifications.getOrder(user_id)

    res.render('./pages/notification/order', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
        order: orders,
    })
}

// [GET] /notification/promotion
notificationsController.promotion = async (req, res) => {
    let user_id = req.user.user_id

    let header_user = await index.header_user(req)
    let header = await index.header(req)
    let formatFunction = await general.formatFunction()

    let promotions = await notifications.getPromotion(user_id)

    res.render('./pages/notification/promotion', {
        header: header,
        user: header_user,
        formatFunction: formatFunction,
        promotions: promotions,
    })
}

// [POST] /notifications/order
// [POST] /notifications/promotion
notificationsController.readNotification = async (req, res) => {
    const notiId = Number(req.body.noti_id)
    if (!Number.isSafeInteger(notiId) || notiId < 1) {
        return res.status(400).json({ status: 'error', message: 'Thông báo không hợp lệ' })
    }
    try {
        const updated = await notifications.readNotification({
            id: req.user.user_id,
            noti_id: notiId,
        })
        if (!updated) return res.status(404).json({ status: 'error' })
        return res.status(200).json({ status: 'success' })
    } catch (error) {
        console.error('readNotification error:', error)
        return res.status(500).json({ status: 'error', message: 'Không thể cập nhật thông báo' })
    }
}


// [POST] /notifications/read-all
notificationsController.readAllNotifications = async (req, res) => {
    try {
        const updated = await notifications.readAllNotifications({
            id: req.user.user_id,
            noti_type: req.body.noti_type,
        })
        return res.status(200).json({ status: 'success', updated })
    } catch (error) {
        if (error.status === 400) {
            return res.status(400).json({ status: 'error', message: error.message })
        }
        console.error('readAllNotifications error:', error)
        return res.status(500).json({ status: 'error', message: 'Không thể cập nhật thông báo' })
    }
}

module.exports = notificationsController

