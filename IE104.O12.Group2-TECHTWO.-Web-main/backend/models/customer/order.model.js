const db = require('../../config/db/connect');
const util = require('node:util');
const query = util.promisify(db.query).bind(db);
const general = require('../general.model');

const order = {};

function invalidInput(message) {
    const error = new Error(message);
    error.status = 400;
    return error;
}

function positiveInteger(value, name) {
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number <= 0) {
        throw invalidInput(`${name} không hợp lệ`);
    }
    return number;
}

async function transaction(action) {
    const connection = await util.promisify(db.getConnection).bind(db)();
    const run = util.promisify(connection.query).bind(connection);
    try {
        await util.promisify(connection.beginTransaction).bind(connection)();
        const result = await action(run);
        await util.promisify(connection.commit).bind(connection)();
        return result;
    } catch (error) {
        try {
            await util.promisify(connection.rollback).bind(connection)();
        } catch (rollbackError) {
            console.error('Database rollback failed:', rollbackError);
        }
        throw error;
    } finally {
        connection.release();
    }
}

function normalizeCartItems(items, requireQuantity) {
    if (!Array.isArray(items)) throw invalidInput('Danh sách sản phẩm không hợp lệ');
    return items.map((item) => {
        const product_variant_id = positiveInteger(item && item.product_variant_id, 'Sản phẩm');
        if (!requireQuantity) return { product_variant_id };

        const cart_quantity = Number(item && (item.cart_quantity ?? item.order_detail_quantity));
        if (!Number.isSafeInteger(cart_quantity) || cart_quantity < 1 || cart_quantity > 99) {
            throw invalidInput('Số lượng sản phẩm không hợp lệ');
        }
        return { product_variant_id, cart_quantity };
    });
}

order.addCart = async (customerId, productVariantId, quantity) => {
    customerId = positiveInteger(customerId, 'Tài khoản');
    productVariantId = positiveInteger(productVariantId, 'Sản phẩm');
    quantity = Number(quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
        throw invalidInput('Số lượng sản phẩm không hợp lệ');
    }

    return transaction(async (run) => {
        const variants = await run(
            `SELECT product_variant_available, product_variant_is_stock, product_variant_is_display
             FROM product_variants
             WHERE product_variant_id = ?
             FOR UPDATE`,
            [productVariantId]
        );
        const variant = variants[0];
        if (!variant || Number(variant.product_variant_is_stock) !== 1 ||
            Number(variant.product_variant_is_display) !== 1) {
            throw invalidInput('Sản phẩm hiện không khả dụng');
        }

        const carts = await run(
            'SELECT cart_quantity FROM carts WHERE customer_id = ? AND product_variant_id = ? FOR UPDATE',
            [customerId, productVariantId]
        );
        const nextQuantity = Number(carts[0] && carts[0].cart_quantity || 0) + quantity;
        if (nextQuantity > Number(variant.product_variant_available)) {
            throw invalidInput('Số lượng sản phẩm vượt quá số hàng hiện có');
        }

        if (carts[0]) {
            await run(
                'UPDATE carts SET cart_quantity = ?, cart_added_date = CURRENT_TIMESTAMP WHERE customer_id = ? AND product_variant_id = ?',
                [nextQuantity, customerId, productVariantId]
            );
        } else {
            await run(
                'INSERT INTO carts (customer_id, product_variant_id, cart_quantity) VALUES (?, ?, ?)',
                [customerId, productVariantId, quantity]
            );
        }
        return true;
    });
};

order.getDetailCart = async (customerId) => {
    const carts = await query('SELECT * FROM view_cart WHERE customer_id = ?', [customerId]);
    await Promise.all(carts.map(async (cart) => {
        cart.cart_product_variant = await general.getProductVariants(cart.product_variant_id);
    }));
    return carts;
};

order.deleteCart = async (customerId, products) => {
    customerId = positiveInteger(customerId, 'Tài khoản');
    const items = normalizeCartItems(products, false);
    const ids = [...new Set(items.map((item) => item.product_variant_id))];
    if (!ids.length) return 0;

    const result = await query(
        'DELETE FROM carts WHERE customer_id = ? AND product_variant_id IN (?)',
        [customerId, ids]
    );
    return result.affectedRows;
};

order.updateCart = async (customerId, products, previousProducts = []) => {
    customerId = positiveInteger(customerId, 'Tài khoản');
    const updates = normalizeCartItems(products, true);
    const previous = normalizeCartItems(previousProducts, false);
    const updatedIds = updates.map((item) => item.product_variant_id);
    if (new Set(updatedIds).size !== updatedIds.length) {
        throw invalidInput('Sản phẩm bị lặp trong giỏ hàng');
    }
    const oldIds = [...new Set(previous.map((item) => item.product_variant_id))];

    return transaction(async (run) => {
        if (updatedIds.length) {
            const variants = await run(
                `SELECT product_variant_id, product_variant_available, product_variant_is_stock, product_variant_is_display
                 FROM product_variants
                 WHERE product_variant_id IN (?)
                 FOR UPDATE`,
                [updatedIds]
            );
            const byId = new Map(variants.map((variant) => [Number(variant.product_variant_id), variant]));
            for (const item of updates) {
                const variant = byId.get(item.product_variant_id);
                if (!variant || Number(variant.product_variant_is_stock) !== 1 ||
                    Number(variant.product_variant_is_display) !== 1 ||
                    item.cart_quantity > Number(variant.product_variant_available)) {
                    throw invalidInput('Sản phẩm không còn đủ số lượng trong kho');
                }
            }
        }

        const idsToDelete = [...new Set([...oldIds, ...updatedIds])];
        if (idsToDelete.length) {
            await run(
                'DELETE FROM carts WHERE customer_id = ? AND product_variant_id IN (?)',
                [customerId, idsToDelete]
            );
        }
        for (const item of updates) {
            await run(
                'INSERT INTO carts (customer_id, product_variant_id, cart_quantity) VALUES (?, ?, ?)',
                [customerId, item.product_variant_id, item.cart_quantity]
            );
        }
        return true;
    });
};

order.insertOrder = async (customerId, orderInfo, orderDetails) => {
    customerId = positiveInteger(customerId, 'Tài khoản');
    const name = String(orderInfo && orderInfo.order_name || '').trim();
    const phone = String(orderInfo && orderInfo.order_phone || '').replace(/\s+/g, '').trim();
    const rawAddress = String(orderInfo && orderInfo.order_delivery_address || '').trim();
    const address = rawAddress.slice(0, 100);
    const note = String(orderInfo && orderInfo.order_note || '').trim();
    const payingMethodId = Number(orderInfo && orderInfo.paying_method_id);
    const details = normalizeCartItems(orderDetails, true);

    if (!name || name.length > 100) throw invalidInput('Tên người nhận không hợp lệ');
    if (!/^0\d{9,10}$/.test(phone)) throw invalidInput('Số điện thoại không hợp lệ');
    if (!rawAddress || rawAddress.length > 250) throw invalidInput('Địa chỉ giao hàng không hợp lệ');
    if (!Number.isInteger(payingMethodId) || ![1, 2, 3].includes(payingMethodId)) {
        throw invalidInput('Phương thức thanh toán không hợp lệ');
    }
    if (!details.length || details.length > 50) throw invalidInput('Đơn hàng không có sản phẩm hợp lệ');
    const variantIds = details.map((item) => item.product_variant_id);
    if (new Set(variantIds).size !== variantIds.length) {
        throw invalidInput('Đơn hàng có sản phẩm bị lặp');
    }

    return transaction(async (run) => {
        const variants = await run(
            `SELECT pv.product_variant_id, pv.product_variant_price, pv.product_variant_available,
                    pv.product_variant_is_stock, pv.product_variant_is_display, vd.discount_amount
             FROM product_variants pv
             LEFT JOIN view_discounts vd ON vd.discount_id = pv.discount_id
             WHERE pv.product_variant_id IN (?)
             FOR UPDATE`,
            [variantIds]
        );
        const byId = new Map(variants.map((variant) => [Number(variant.product_variant_id), variant]));
        if (byId.size !== details.length) throw invalidInput('Một số sản phẩm không còn tồn tại');

        for (const item of details) {
            const variant = byId.get(item.product_variant_id);
            if (Number(variant.product_variant_is_stock) !== 1 ||
                Number(variant.product_variant_is_display) !== 1) {
                throw invalidInput('Một số sản phẩm hiện không khả dụng');
            }
            if (item.cart_quantity > Number(variant.product_variant_available)) {
                throw invalidInput('Số lượng sản phẩm vượt quá số hàng hiện có');
            }
        }

        const status = payingMethodId === 2 ? 'Chờ thanh toán' : 'Đang giao hàng';
        const nextRows = await run('SELECT COALESCE(MAX(order_id), 0) + 1 AS nextOid FROM orders FOR UPDATE');
        const orderId = Number(nextRows[0] && nextRows[0].nextOid);
        await run(
            `INSERT INTO orders
                (order_id, customer_id, order_name, order_phone, order_delivery_date, order_delivery_address,
                 order_note, paying_method_id, order_paying_date, order_is_paid, order_status)
             VALUES (?, ?, ?, ?, CURDATE(), ?, ?, ?, CURDATE(), 0, ?)`,
            [orderId, customerId, name, phone, address, note, payingMethodId, status]
        );

        for (const item of details) {
            const variant = byId.get(item.product_variant_id);
            const price = Number(variant.product_variant_price);
            const discount = Math.min(100, Math.max(0, Number(variant.discount_amount) || 0));
            const priceAfter = Math.round(price * (1 - discount / 100));
            await run(
                `INSERT INTO order_details
                    (order_id, product_variant_id, order_detail_quantity, order_detail_price_before, order_detail_price_after)
                 VALUES (?, ?, ?, ?, ?)`,
                [orderId, item.product_variant_id, item.cart_quantity, Math.round(price), priceAfter]
            );
            await run(
                `UPDATE product_variants
                 SET product_variant_available = GREATEST(0, product_variant_available - ?)
                 WHERE product_variant_id = ?`,
                [item.cart_quantity, item.product_variant_id]
            );
        }

        const totals = await run(
            `SELECT COALESCE(SUM(order_detail_price_before * order_detail_quantity), 0) AS total_before,
                    COALESCE(SUM(order_detail_price_after * order_detail_quantity), 0) AS total_after
             FROM order_details WHERE order_id = ?`,
            [orderId]
        );
        await run(
            'UPDATE orders SET order_total_before = ?, order_total_after = ? WHERE order_id = ?',
            [totals[0].total_before, totals[0].total_after, orderId]
        );
        await run(
            'DELETE FROM carts WHERE customer_id = ? AND product_variant_id IN (?)',
            [customerId, variantIds]
        );
        return { order_id: orderId, paying_method_id: payingMethodId };
    });
};

order.getOrderForPayment = async (orderId) => {
    const rows = await query(
        `SELECT o.order_id, o.customer_id, o.order_total_after, o.order_is_paid, o.order_status, o.paying_method_id,
                COALESCE((SELECT SUM(od.order_detail_price_after * od.order_detail_quantity)
                          FROM order_details od WHERE od.order_id = o.order_id), o.order_total_after) AS computed_total
         FROM orders o
         WHERE o.order_id = ?`,
        [orderId]
    );
    return rows[0] || null;
};

order.markOrderPaid = async (orderId) => {
    const result = await query(
        `UPDATE orders
         SET order_is_paid = 1,
             order_paying_date = CURDATE(),
             order_status = CASE WHEN order_status = 'Chờ thanh toán' THEN 'Đang giao hàng' ELSE order_status END
         WHERE order_id = ? AND paying_method_id = 2 AND order_status != 'Đã hủy'`,
        [orderId]
    );
    return result.affectedRows > 0;
};

order.updateCancelOrder = async (orderId, customerId) => {
    orderId = positiveInteger(orderId, 'Đơn hàng');
    customerId = positiveInteger(customerId, 'Tài khoản');
    return transaction(async (run) => {
        const rows = await run(
            'SELECT order_is_paid, order_status FROM orders WHERE order_id = ? AND customer_id = ? FOR UPDATE',
            [orderId, customerId]
        );
        const current = rows[0];
        if (!current) return false;
        if (Number(current.order_is_paid) === 1 ||
            !['Chờ thanh toán', 'Đang giao hàng'].includes(current.order_status)) {
            return false;
        }

        const result = await run(
            `UPDATE orders SET order_status = 'Đã hủy'
             WHERE order_id = ? AND customer_id = ? AND order_is_paid = 0`,
            [orderId, customerId]
        );
        return result.affectedRows > 0;
    });
};

module.exports = order;
