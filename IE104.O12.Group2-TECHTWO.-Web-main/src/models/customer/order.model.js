const db = require('../../config/db/connect');
const util = require('node:util')
const jwt = require('jsonwebtoken')
const query = util.promisify(db.query).bind(db)
const general = require('../general.model');
const index = require('./index.model')

const order = function () { }

order.addCart = async (customer_id, product_variant_id, cart_quantity) => {

    let findCart = `SELECT * FROM carts WHERE customer_id = ${customer_id} AND product_variant_id = ${product_variant_id}`
    let updateCart = `UPDATE carts SET cart_quantity = cart_quantity + ${cart_quantity}, cart_added_date = current_timestamp() WHERE customer_id = ${customer_id} AND product_variant_id = ${product_variant_id}`
    let addCart = `INSERT INTO carts (customer_id, product_variant_id, cart_quantity) VALUES (${customer_id}, ${product_variant_id}, ${cart_quantity})`

    let find = await query(findCart)
    if (find[0]) {
        await query(updateCart)
    } else {
        await query(addCart)
    }
    return 1
}

order.getDetailCart = async (customer_id) => {
    let getlistCart = `SELECT * FROM view_cart WHERE customer_id = ${customer_id}`

    let listCart = await query(getlistCart)

    return new Promise(async (resolve, reject) => {
        const promises = [];
        listCart.forEach(async (cart) => {
            promises.push(
                general.getProductVariants(cart.product_variant_id).then((variant) => {
                    cart.cart_product_variant = variant
                })
            );
        })
        await Promise.all(promises);
        resolve(listCart);
    })
}

order.deleteCart = function (customer_id, productsDeleteCart, callback) {
    let deleteCart = `DELETE FROM carts WHERE customer_id = ${customer_id} AND product_variant_id = ${productsDeleteCart[0].product_variant_id}`

    for (let i = 1; i < productsDeleteCart.length; i++) {
        deleteCart += ` OR product_variant_id = ${productsDeleteCart[i].product_variant_id}`
    }

    db.query(deleteCart, (err, result) => {
        if (err) {
            console.error(err);
            callback(1, 0)
        } else {
            callback(0, 1)
        }
    })
}

order.updateCart = async function (customer_id, productsUpdateCart, callback) {
    productsUpdateCart.forEach(async product => {
        await order.addCart(customer_id, product.product_variant_id, product.cart_quantity)
    })
}

order.insertOrder = async function (customer_id, orderInfo, orderDetails, callback) {
    try {
        const [{ next_id }] = await query('SELECT COALESCE(MAX(order_id), 0) + 1 AS next_id FROM orders');
        const isPaid = 0;
        const orderStatus = (orderInfo.paying_method_id == 1 || orderInfo.paying_method_id == 3)
            ? 'Đang giao hàng'
            : 'Chờ thanh toán';

        await query(
            `INSERT INTO orders (order_id, customer_id, order_name, order_phone, order_delivery_date, order_delivery_address, order_note, paying_method_id, order_paying_date, order_is_paid, order_status)
             VALUES (?, ?, ?, ?, CURDATE(), ?, ?, ?, CURDATE(), ?, ?)`,
            [
                next_id,
                customer_id,
                orderInfo.order_name,
                orderInfo.order_phone,
                orderInfo.order_delivery_address,
                orderInfo.order_note || '',
                orderInfo.paying_method_id,
                isPaid,
                orderStatus,
            ]
        );

        order.insertOrderDetails(next_id, orderDetails, function (error) {
            if (error) {
                console.log(error);
                callback(1, 0, 0, 0);
            } else {
                callback(0, 1, next_id);
            }
        });
    } catch (err) {
        console.error(err);
        callback(1, 0, 0, 0);
    }
}

order.insertOrderDetails = async (order_id, orderDetails, callback) => {
    try {
        let totalBefore = 0;
        let totalAfter = 0;

        for (const item of orderDetails) {
            const qty = Number(item.order_detail_quantity) || 1;
            const variants = await query(
                `SELECT pv.product_variant_price, vd.discount_amount
                 FROM product_variants pv
                 LEFT JOIN view_discounts vd ON pv.discount_id = vd.discount_id
                 WHERE pv.product_variant_id = ?`,
                [item.product_variant_id]
            );
            const unitPrice = variants[0] ? Number(variants[0].product_variant_price) : 0;
            const discountPct = variants[0] && variants[0].discount_amount ? Number(variants[0].discount_amount) : 0;
            const priceBefore = unitPrice * qty;
            const priceAfter = Math.round(unitPrice * (1 - discountPct / 100)) * qty;

            totalBefore += priceBefore;
            totalAfter += priceAfter;

            await query(
                `INSERT INTO order_details (order_id, product_variant_id, order_detail_quantity, order_detail_price_before, order_detail_price_after)
                 VALUES (?, ?, ?, ?, ?)`,
                [order_id, item.product_variant_id, qty, priceBefore, priceAfter]
            );
        }

        await query(
            `UPDATE orders SET order_total_before = ?, order_total_after = ? WHERE order_id = ?`,
            [totalBefore, totalAfter, order_id]
        );

        callback(0, 1);
    } catch (err) {
        console.log(err);
        callback(1, 0);
    }
}

order.getOrderForPayment = async (order_id) => {
    const rows = await query(
        `SELECT o.order_id, o.customer_id, o.order_total_after, o.order_is_paid, o.order_status, o.paying_method_id,
                COALESCE((SELECT SUM(od.order_detail_price_after) FROM order_details od WHERE od.order_id = o.order_id), o.order_total_after) AS computed_total
         FROM orders o
         WHERE o.order_id = ?`,
        [order_id]
    );
    return rows[0] || null;
}

order.markOrderPaid = async (order_id) => {
    const result = await query(
        `UPDATE orders
         SET order_is_paid = 1,
             order_paying_date = CURDATE(),
             order_status = CASE WHEN order_status = 'Chờ thanh toán' THEN 'Đang giao hàng' ELSE order_status END
         WHERE order_id = ? AND order_status != 'Đã hủy'`,
        [order_id]
    );
    return result.affectedRows > 0;
}

order.updateCancelOrder = async (order_id, callback) => {
    let updateCancelOrder = `UPDATE orders 
                            SET orders.order_status = 'Đã hủy'
                            WHERE orders.order_id = ${order_id}`
    db.query(updateCancelOrder, (err, result) => {
        if (err) {
            console.log(err);
            callback(1, 0);
        } else {
            callback(0, 1);
        }
    })
}

module.exports = order