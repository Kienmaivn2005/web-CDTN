const db = require('../../config/db/connect')
const util = require('node:util')
const query = util.promisify(db.query).bind(db)
const bcrypt = require('bcryptjs')

const account = function () { }


account.updateInfo = async (req) => {
    const name = String(req.body.user_name || '').trim()
    const email = String(req.body.user_email || '').trim()
    const phone = String(req.body.user_phone || '').trim()
    const address = String(req.body.user_address || '').trim()
    const birth = String(req.body.user_birth || '').trim()
    const sex = String(req.body.user_sex || '').trim()

    if (!name || name.length > 100 ||
        !/^0\d{9}$/.test(phone) ||
        (email && (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
        address.length > 255 ||
        (sex && sex !== 'Nam' && sex !== 'Nữ') ||
        (birth && (!/^\d{4}-\d{2}-\d{2}$/.test(birth) ||
            Number.isNaN(Date.parse(`${birth}T00:00:00Z`)) ||
            new Date(`${birth}T00:00:00Z`).toISOString().slice(0, 10) !== birth))) {
        const error = new Error('Thông tin cá nhân không hợp lệ')
        error.status = 400
        throw error
    }

    const result = await query(
        `UPDATE users SET
            user_name = ?,
            user_birth = ?,
            user_sex = ?,
            user_email = ?,
            user_phone = ?,
            user_address = ?
         WHERE user_id = ?`,
        [name, birth || null, sex || null, email || null, phone, address || null, req.user.user_id]
    )
    return result.affectedRows
}


account.checkPassword = async (req, callback) => {
    const user_password = req.body.user_password
    const user_id = req.user.user_id

    db.query('SELECT user_password FROM users WHERE user_id = ?', [user_id], async (err, result) => {
        if (err) return callback(err, 0, 0)
        if (!result.length) return callback(null, 1, 0)
        try {
            const matches = await bcrypt.compare(user_password, result[0].user_password)
            return callback(null, matches ? 0 : 1, matches ? 1 : 0)
        } catch (error) {
            return callback(error, 0, 0)
        }
    })
}

account.getPurchaseHistory = async (customer_id, order_status, order_id) => {
    const allowedStatuses = ['Chờ thanh toán', 'Đang giao hàng', 'Hoàn thành', 'Đã hủy']
    const conditions = ['customer_id = ?']
    const values = [customer_id]
    if (order_id !== undefined && order_id !== null && Number(order_id) !== 0) {
        const orderId = Number(order_id)
        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            const error = new Error('Mã đơn hàng không hợp lệ')
            error.status = 400
            throw error
        }
        conditions.push('order_id = ?')
        values.push(orderId)
    }
    if (order_status !== undefined && order_status !== null &&
        order_status !== 0 && order_status !== '0') {
        if (!allowedStatuses.includes(order_status)) {
            const error = new Error('Trạng thái đơn hàng không hợp lệ')
            error.status = 400
            throw error
        }
        conditions.push('order_status = ?')
        values.push(order_status)
    }
    const purchaseHistory = await query(
        `SELECT * FROM view_orders WHERE ${conditions.join(' AND ')}
         ORDER BY order_date DESC, order_id DESC`,
        values
    )
    await Promise.all(purchaseHistory.map(async (purchase) => {
        purchase.order_details = await account.getDetailPurchaseHistorys(purchase.order_id, customer_id)
    }))
    return purchaseHistory
}

account.getDetailPurchaseHistorys = async (order_id, customer_id) => {
    const details = await query(
        `SELECT vod.* FROM view_order_detail vod
         JOIN orders o ON o.order_id = vod.order_id
         WHERE vod.order_id = ? AND o.customer_id = ?`,
        [order_id, customer_id]
    )
    await Promise.all(details.map(async (detail) => {
        detail.feedback = await account.viewFeedback(
            customer_id,
            detail.order_id,
            detail.product_variant_id
        )
    }))
    return details
}

account.insertFeedbacks = async (customer_id, order_id, feedbacks) => {
    const connection = await util.promisify(db.getConnection).bind(db)()
    const run = util.promisify(connection.query).bind(connection)
    try {
        await util.promisify(connection.beginTransaction).bind(connection)()
        const orders = await run(
            `SELECT order_id FROM orders
             WHERE order_id = ? AND customer_id = ? AND order_status IN ('Hoàn thành', 'Đang giao hàng')
             FOR UPDATE`,
            [order_id, customer_id]
        )
        if (!orders.length) {
            const error = new Error('Chỉ có thể đánh giá sản phẩm trong đơn đang giao hoặc đã hoàn thành')
            error.status = 409
            throw error
        }

        for (const feedback of feedbacks) {
            const purchased = await run(
                'SELECT 1 FROM order_details WHERE order_id = ? AND product_variant_id = ?',
                [order_id, feedback.product_variant_id]
            )
            if (!purchased.length) {
                const error = new Error('Sản phẩm không thuộc đơn hàng này')
                error.status = 400
                throw error
            }
            const existing = await run(
                `SELECT 1 FROM feedbacks
                 WHERE order_id = ? AND customer_id = ? AND product_variant_id = ?
                 FOR UPDATE`,
                [order_id, customer_id, feedback.product_variant_id]
            )
            if (existing.length) {
                const error = new Error('Sản phẩm trong đơn hàng đã được đánh giá')
                error.status = 409
                throw error
            }
            await run(
                `INSERT INTO feedbacks
                    (product_variant_id, customer_id, order_id, feedback_rate, feedback_content)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                    feedback.product_variant_id,
                    customer_id,
                    order_id,
                    feedback.feedback_rate,
                    feedback.feedback_content || 'Bạn không để lại lời nhận xét nào',
                ]
            )
        }
        await util.promisify(connection.commit).bind(connection)()
        return feedbacks.length
    } catch (error) {
        try {
            await util.promisify(connection.rollback).bind(connection)()
        } catch (rollbackError) {
            console.error('Feedback rollback failed:', rollbackError)
        }
        throw error
    } finally {
        connection.release()
    }
}

account.viewFeedback = async (customer_id, order_id, product_variant_id) => {
    const feedback = await query(
        'SELECT * FROM feedbacks WHERE customer_id = ? AND order_id = ? AND product_variant_id = ? LIMIT 1',
        [customer_id, order_id, product_variant_id]
    )
    return feedback[0] || 0
}

module.exports = account