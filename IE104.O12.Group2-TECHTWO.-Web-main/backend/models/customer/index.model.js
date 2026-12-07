const general = require('../../models/general.model')
const product = require('../../models/customer/product.model')
const db = require('../../config/db/connect');
const util = require('node:util')
const jwt = require('jsonwebtoken')
const query = util.promisify(db.query).bind(db)


const index = async function () { }

index.getCountCart = async (customer_id) => {
    const rows = await query(
        'SELECT COUNT(*) AS count_cart FROM carts WHERE customer_id = ?',
        [customer_id]
    )
    return Number(rows[0] && rows[0].count_cart || 0)
};

index.getShortCart = async (customer_id) => {
    return query('SELECT * FROM view_cart WHERE customer_id = ?', [customer_id]);
};

index.checkCart = async (customer_id, product_variant_id) => {
    const rows = await query(
        'SELECT 1 FROM view_cart WHERE customer_id = ? AND product_variant_id = ? LIMIT 1',
        [customer_id, product_variant_id]
    );
    return rows.length > 0;
};

index.getNoti = async (user_id) => {
    return query('SELECT * FROM view_notifications WHERE user_id = ?', [user_id]);
}

index.header_user = async (req) => {
    if (req.user) {
        let user = req.user
        const [shortCarts, noti] = await Promise.all([
            index.getShortCart(req.user.customer_id),
            index.getNoti(req.user.user_id),
        ])
        let headers = {
            user,
            countCart: shortCarts.length,
            shortCarts,
            noti,
        }
        return (headers);
    } else {
        return 0
    }
}

index.header = async (req) => {
    let searchKey = req.query.searchKey ?? ''
    let cates = await general.getCates(req)
    let header = {
        searchKey,
        cates
    }
    return (header)
}

module.exports = index