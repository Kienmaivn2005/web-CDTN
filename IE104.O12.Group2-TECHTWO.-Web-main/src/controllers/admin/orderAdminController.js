const db = require('../../config/db/connect');
const util = require('node:util');
const query = util.promisify(db.query).bind(db);

const ALLOWED_STATUSES = ['Chờ thanh toán', 'Đang giao hàng', 'Hoàn thành', 'Đã hủy'];

const orderAdminController = {};

// [GET] /admin/orders_admin
orderAdminController.getOrders = async (req, res) => {
    try {
        const status = req.query.order_status;
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
        const offset = (page - 1) * limit;

        let whereSql = '';
        const params = [];
        if (status && ALLOWED_STATUSES.includes(status)) {
            whereSql = ' WHERE order_status = ?';
            params.push(status);
        }

        const [{ total }] = await query(`SELECT COUNT(*) AS total FROM orders${whereSql}`, params);
        const orders = await query(
            `SELECT o.order_id, o.customer_id, o.order_name, o.order_phone, o.order_date,
                    o.order_delivery_address, o.order_total_after, o.paying_method_id,
                    pm.paying_method_name, o.order_is_paid, o.order_status
             FROM orders o
             LEFT JOIN paying_methods pm ON pm.paying_method_id = o.paying_method_id${whereSql}
             ORDER BY o.order_id DESC
             LIMIT ?, ?`,
            [...params, offset, limit]
        );

        return res.status(200).json({
            status: 'success',
            page,
            limit,
            total,
            totalPage: total > 0 ? Math.ceil(total / limit) : 1,
            orders,
        });
    } catch (err) {
        console.error('getOrders error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể tải danh sách đơn hàng' });
    }
};

// [POST] /admin/orders_admin/update-status
orderAdminController.updateOrderStatus = async (req, res) => {
    try {
        const orderId = Number(req.body.order_id);
        const orderStatus = req.body.order_status;
        const isPaid = req.body.order_is_paid !== undefined ? (Number(req.body.order_is_paid) ? 1 : 0) : null;

        if (!orderId || !ALLOWED_STATUSES.includes(orderStatus)) {
            return res.status(400).json({ status: 'error', message: 'Thông tin cập nhật đơn hàng không hợp lệ' });
        }

        if (isPaid !== null) {
            await query(
                `UPDATE orders SET order_status = ?, order_is_paid = ?, order_paying_date = CASE WHEN ? = 1 THEN CURDATE() ELSE order_paying_date END WHERE order_id = ?`,
                [orderStatus, isPaid, isPaid, orderId]
            );
        } else {
            await query('UPDATE orders SET order_status = ? WHERE order_id = ?', [orderStatus, orderId]);
        }

        return res.status(200).json({ status: 'success', order_id: orderId, order_status: orderStatus });
    } catch (err) {
        console.error('updateOrderStatus error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể cập nhật trạng thái đơn hàng' });
    }
};

module.exports = orderAdminController;
