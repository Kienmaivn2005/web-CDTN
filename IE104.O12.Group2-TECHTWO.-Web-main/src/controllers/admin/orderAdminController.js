const db = require('../../config/db/connect');
const util = require('node:util');
const query = util.promisify(db.query).bind(db);
const orderAdmin = require('../../models/admin/orderAdmin.model')
const general = require('../../models/general.model')

const ALLOWED_STATUSES = ['Chờ thanh toán', 'Đang giao hàng', 'Hoàn thành', 'Đã hủy'];

const orderAdminController = {};

// [GET] /admin/orders_admin
orderAdminController.getOrders = async (req, res) => {
    try {
        const status = req.query.order_status;
        const requestedPage = Number(req.query.page);
        const pageInput = Number.isSafeInteger(requestedPage) && requestedPage > 0
            ? requestedPage
            : 1
        const requestedLimit = Number(req.query.limit);
        const limit = Number.isSafeInteger(requestedLimit)
            ? Math.min(50, Math.max(1, requestedLimit))
            : 20

        let whereSql = '';
        const params = [];
        if (status && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({ status: 'error', message: 'Trạng thái đơn hàng không hợp lệ' });
        }
        if (status) {
            whereSql = ' WHERE order_status = ?';
            params.push(status);
        }

        const [{ total }] = await query(`SELECT COUNT(*) AS total FROM orders${whereSql}`, params);
        const totalPage = total > 0 ? Math.ceil(total / limit) : 1;
        const page = Math.min(pageInput, totalPage);
        const offset = (page - 1) * limit;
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

        const wantsJson = req.query.format === 'json' || (req.headers.accept && !req.headers.accept.includes('text/html'));
        if (wantsJson) {
            return res.status(200).json({
                status: 'success',
                page,
                limit,
                total,
                totalPage,
                orders,
            });
        }

        const formatFunction = await general.formatFunction();
        return res.status(200).render('admin/pages/orders_admin', {
            title: 'QUẢN LÝ ĐƠN HÀNG',
            admin: req.admin,
            orders,
            currentStatus: status || '',
            allowedStatuses: ALLOWED_STATUSES,
            page,
            totalPage,
            total,
            formatFunction,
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
        const rawPaid = req.body.order_is_paid;
        const isPaid = rawPaid === undefined
            ? null
            : rawPaid === true || rawPaid === 1 || rawPaid === '1'
                ? 1
                : rawPaid === false || rawPaid === 0 || rawPaid === '0'
                    ? 0
                    : NaN

        if (!Number.isSafeInteger(orderId) || orderId < 1 ||
            !ALLOWED_STATUSES.includes(orderStatus) ||
            (isPaid !== null && ![0, 1].includes(isPaid))) {
            return res.status(400).json({ status: 'error', message: 'Thông tin cập nhật đơn hàng không hợp lệ' });
        }

        const updated = await orderAdmin.updateOrderStatus(orderId, orderStatus, isPaid);
        return res.status(200).json({ status: 'success', ...updated });
    } catch (err) {
        if (err.status) {
            return res.status(err.status).json({ status: 'error', message: err.message });
        }
        console.error('updateOrderStatus error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể cập nhật trạng thái đơn hàng' });
    }
};

module.exports = orderAdminController;
