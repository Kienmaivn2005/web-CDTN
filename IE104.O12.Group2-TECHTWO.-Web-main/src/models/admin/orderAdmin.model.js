const db = require('../../config/db/connect')
const util = require('node:util')

const orderAdmin = {}

async function transaction(action) {
    const connection = await util.promisify(db.getConnection).bind(db)()
    const run = util.promisify(connection.query).bind(connection)
    try {
        await util.promisify(connection.beginTransaction).bind(connection)()
        const result = await action(run)
        await util.promisify(connection.commit).bind(connection)()
        return result
    } catch (error) {
        try {
            await util.promisify(connection.rollback).bind(connection)()
        } catch (rollbackError) {
            console.error('Order status rollback failed:', rollbackError)
        }
        throw error
    } finally {
        connection.release()
    }
}

function statusError(message, status) {
    const error = new Error(message)
    error.status = status
    return error
}

orderAdmin.updateOrderStatus = async (orderId, newStatus, requestedPaid) => {
    return transaction(async (run) => {
        const rows = await run(
            'SELECT order_is_paid, order_status FROM orders WHERE order_id = ? FOR UPDATE',
            [orderId]
        )
        const current = rows[0]
        if (!current) throw statusError('Đơn hàng không tồn tại', 404)

        const currentlyPaid = Number(current.order_is_paid) === 1
        if (['Đã hủy', 'Hoàn thành'].includes(current.order_status) &&
            current.order_status !== newStatus) {
            throw statusError('Không thể thay đổi trạng thái của đơn đã kết thúc', 409)
        }
        if (newStatus === 'Đã hủy' && (currentlyPaid || requestedPaid === 1)) {
            throw statusError('Không thể hủy đơn hàng đã thanh toán', 409)
        }

        const isPaid = requestedPaid === null ? Number(current.order_is_paid) : requestedPaid
        if (isPaid === 0 && currentlyPaid) {
            throw statusError('Không thể chuyển đơn đã thanh toán về chưa thanh toán', 409)
        }
        if (newStatus === 'Hoàn thành' && isPaid !== 1) {
            throw statusError('Đơn hàng phải được thanh toán trước khi hoàn thành', 409)
        }
        if (newStatus === 'Chờ thanh toán' && isPaid === 1) {
            throw statusError('Đơn đã thanh toán không thể ở trạng thái chờ thanh toán', 409)
        }

        await run(
            `UPDATE orders
             SET order_status = ?, order_is_paid = ?,
                 order_paying_date = CASE WHEN ? = 1 AND ? = 0 THEN CURDATE() ELSE order_paying_date END
             WHERE order_id = ?`,
            [newStatus, isPaid, isPaid, Number(current.order_is_paid), orderId]
        )
        return { order_id: orderId, order_status: newStatus, order_is_paid: isPaid }
    })
}

module.exports = orderAdmin
