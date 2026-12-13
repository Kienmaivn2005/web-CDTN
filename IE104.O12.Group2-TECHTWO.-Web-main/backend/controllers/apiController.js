const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const util = require('node:util');
const db = require('../config/db/connect');
const general = require('../models/general.model');
const cateAdmin = require('../models/admin/cateAdmin.model');

const query = util.promisify(db.query).bind(db);
const ALLOWED_ORDER_STATUSES = ['Chờ thanh toán', 'Đang giao hàng', 'Hoàn thành', 'Đã hủy'];

function extractToken(req) {
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
    if (req.cookies && req.cookies.adminSave) return req.cookies.adminSave;
    if (req.cookies && req.cookies.userSave) return req.cookies.userSave;
    return null;
}

async function requireApiAuth(req, res, next) {
    try {
        const token = extractToken(req);
        if (!token) {
            return res.status(401).json({ status: 'error', message: 'Chưa đăng nhập' });
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded && decoded.id) {
            // Check admin table when adminSave cookie is present
            if (req.cookies?.adminSave === token) {
                const adminTableRows = await query(
                    `SELECT admin_id, admin_name, admin_full_name, admin_email, admin_phone, admin_role
                     FROM admin WHERE admin_id = ? AND admin_active = 1 LIMIT 1`,
                    [decoded.id]
                );
                if (adminTableRows.length > 0) {
                    req.apiUser = {
                        id: adminTableRows[0].admin_id,
                        admin_id: adminTableRows[0].admin_id,
                        full_name: adminTableRows[0].admin_full_name || adminTableRows[0].admin_name,
                        email: adminTableRows[0].admin_email,
                        phone: adminTableRows[0].admin_phone,
                        role: 'admin',
                    };
                    return next();
                }
            }
            // Check staffs or users
            const adminRows = await query(
                `SELECT s.staff_id, s.staff_role, u.user_id, u.user_name, u.user_email, u.user_phone
                 FROM staffs s JOIN users u ON u.user_id = s.user_id
                 WHERE s.staff_id = ? OR u.user_id = ? LIMIT 1`,
                [decoded.id, decoded.id]
            );
            if (adminRows.length > 0 && req.cookies?.adminSave === token) {
                req.apiUser = {
                    id: adminRows[0].user_id,
                    staff_id: adminRows[0].staff_id,
                    full_name: adminRows[0].user_name,
                    email: adminRows[0].user_email,
                    phone: adminRows[0].user_phone,
                    role: 'admin',
                };
                return next();
            }

            const userRows = await query(
                `SELECT u.user_id, u.user_name, u.user_email, u.user_phone, u.user_address, c.customer_id, s.staff_id
                 FROM users u
                 LEFT JOIN customers c ON c.user_id = u.user_id
                 LEFT JOIN staffs s ON s.user_id = u.user_id
                 WHERE u.user_id = ? AND u.user_active = 1 LIMIT 1`,
                [decoded.id]
            );
            if (!userRows.length) {
                return res.status(401).json({ status: 'error', message: 'Tài khoản không hợp lệ' });
            }
            const u = userRows[0];
            req.apiUser = {
                id: u.user_id,
                customer_id: u.customer_id,
                staff_id: u.staff_id,
                full_name: u.user_name,
                email: u.user_email,
                phone: u.user_phone,
                address: u.user_address,
                role: decoded.role === 'admin' || u.staff_id ? 'admin' : 'customer',
            };
            return next();
        }
        return res.status(401).json({ status: 'error', message: 'Token không hợp lệ' });
    } catch (err) {
        return res.status(401).json({ status: 'error', message: 'Phiên đăng nhập hết hạn' });
    }
}

function requireAdminRole(req, res, next) {
    if (!req.apiUser || req.apiUser.role !== 'admin') {
        return res.status(403).json({ status: 'error', message: 'Chỉ Admin mới có quyền thực hiện' });
    }
    return next();
}

const apiController = {
    requireApiAuth,
    requireAdminRole,
};

// POST /api/auth/register
apiController.register = async (req, res) => {
    try {
        const fullName = String(req.body.full_name || req.body.userName || '').trim();
        const phone = String(req.body.phone || req.body.phoneNumber || '').trim();
        const email = req.body.email ? String(req.body.email).trim() : null;
        const password = String(req.body.password || '');

        if (!fullName || !phone || password.length < 6) {
            return res.status(400).json({ status: 'error', message: 'Vui lòng nhập đầy đủ họ tên, số điện thoại và mật khẩu (>= 6 ký tự)' });
        }

        const existing = await query('SELECT user_id FROM users WHERE user_phone = ? OR user_login_name = ?', [phone, phone]);
        if (existing.length > 0) {
            return res.status(409).json({ status: 'error', message: 'Số điện thoại đã được đăng ký' });
        }

        const hashed = await bcrypt.hash(password, 8);
        const [{ nextUid }] = await query('SELECT COALESCE(MAX(user_id), 0) + 1 AS nextUid FROM users');
        const [{ nextCid }] = await query('SELECT COALESCE(MAX(customer_id), 0) + 1 AS nextCid FROM customers');

        await query(
            `INSERT INTO users (user_id, user_login_name, user_password, user_name, user_email, user_phone, user_register_date, user_active)
             VALUES (?, ?, ?, ?, ?, ?, CURDATE(), 1)`,
            [nextUid, phone, hashed, fullName, email, phone]
        );
        await query('INSERT INTO customers (customer_id, user_id) VALUES (?, ?)', [nextCid, nextUid]);

        const token = jwt.sign({ id: nextUid, role: 'customer' }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });
        return res.status(201).json({
            status: 'success',
            token,
            user: { id: nextUid, customer_id: nextCid, full_name: fullName, phone, email, role: 'customer' },
        });
    } catch (err) {
        console.error('API register error:', err);
        return res.status(500).json({ status: 'error', message: 'Lỗi máy chủ khi đăng ký' });
    }
};

// POST /api/auth/login
apiController.login = async (req, res) => {
    try {
        const identifier = String(req.body.phone || req.body.phoneNumber || req.body.email || req.body.loginName || '').trim();
        const password = String(req.body.password || '');
        if (!identifier || !password) {
            return res.status(400).json({ status: 'error', message: 'Thiếu thông tin đăng nhập' });
        }

        const rows = await query(
            `SELECT u.*, c.customer_id, s.staff_id
             FROM users u
             LEFT JOIN customers c ON c.user_id = u.user_id
             LEFT JOIN staffs s ON s.user_id = u.user_id
             WHERE u.user_phone = ? OR u.user_login_name = ? OR u.user_email = ? LIMIT 1`,
            [identifier, identifier, identifier]
        );
        if (!rows.length) {
            return res.status(401).json({ status: 'error', message: 'Tài khoản không tồn tại' });
        }
        const user = rows[0];
        const ok = await bcrypt.compare(password, user.user_password);
        if (!ok) {
            return res.status(401).json({ status: 'error', message: 'Mật khẩu không chính xác' });
        }

        const role = user.staff_id ? 'admin' : 'customer';
        const token = jwt.sign({ id: user.user_id, role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });
        return res.status(200).json({
            status: 'success',
            token,
            user: {
                id: user.user_id,
                customer_id: user.customer_id,
                staff_id: user.staff_id,
                full_name: user.user_name,
                phone: user.user_phone,
                email: user.user_email,
                role,
            },
        });
    } catch (err) {
        console.error('API login error:', err);
        return res.status(500).json({ status: 'error', message: 'Lỗi máy chủ khi đăng nhập' });
    }
};

// GET /api/auth/me
apiController.me = async (req, res) => {
    return res.status(200).json({ status: 'success', user: req.apiUser });
};

// GET /api/categories
apiController.getCategories = async (req, res) => {
    try {
        const categories = await query(
            `SELECT c.category_id, c.category_name, c.category_img, c.categorry_type, c.category_is_display,
                    COUNT(p.product_id) AS product_count
             FROM categories c
             LEFT JOIN products p ON p.category_id = c.category_id AND p.product_is_display = 1
             WHERE c.category_is_display = 1
             GROUP BY c.category_id
             ORDER BY c.category_id ASC`
        );
        return res.status(200).json({ status: 'success', categories });
    } catch (err) {
        console.error('API getCategories error:', err);
        return res.status(500).json({ status: 'error', message: 'Lỗi khi tải danh mục' });
    }
};

// GET /api/products
apiController.getProducts = async (req, res) => {
    try {
        const q = (req.query.q || req.query.searchKey || '').trim();
        const categoryId = req.query.category_id ? Number(req.query.category_id) : null;
        const brand = (req.query.brand || '').trim();
        const minPrice = req.query.min_price ? Number(req.query.min_price) : null;
        const maxPrice = req.query.max_price ? Number(req.query.max_price) : null;
        const sort = req.query.sort || 'bestseller';
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
        const offset = (page - 1) * limit;

        const where = ['p.product_is_display = 1', 'pv.product_variant_is_display = 1'];
        const params = [];

        if (q) {
            where.push('(p.product_name LIKE ? OR c.category_name LIKE ?)');
            params.push(`%${q}%`, `%${q}%`);
        }
        if (categoryId) {
            where.push('p.category_id = ?');
            params.push(categoryId);
        }
        if (brand) {
            where.push('s.supplier_name LIKE ?');
            params.push(`%${brand}%`);
        }
        if (minPrice !== null && !Number.isNaN(minPrice)) {
            where.push('pv.product_variant_price >= ?');
            params.push(minPrice);
        }
        if (maxPrice !== null && !Number.isNaN(maxPrice)) {
            where.push('pv.product_variant_price <= ?');
            params.push(maxPrice);
        }

        let orderBy = 'pv.product_variant_is_bestseller DESC, p.product_view_count DESC';
        if (sort === 'price_asc') orderBy = 'pv.product_variant_price ASC';
        else if (sort === 'price_desc') orderBy = 'pv.product_variant_price DESC';
        else if (sort === 'rating') orderBy = 'p.product_rate DESC';
        else if (sort === 'newest') orderBy = 'p.product_id DESC';

        const whereSql = ' WHERE ' + where.join(' AND ');
        const [{ total }] = await query(
            `SELECT COUNT(*) AS total
             FROM product_variants pv
             JOIN products p ON p.product_id = pv.product_id
             JOIN categories c ON c.category_id = p.category_id
             LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id${whereSql}`,
            params
        );

        const products = await query(
            `SELECT p.product_id, pv.product_variant_id, p.product_name, pv.product_variant_name,
                    p.category_id, c.category_name, s.supplier_name AS brand,
                    pv.product_variant_price AS price, pv.product_variant_available AS stock_quantity,
                    p.product_avt_img, p.product_rate AS rating_avg, p.product_view_count, p.product_period
             FROM product_variants pv
             JOIN products p ON p.product_id = pv.product_id
             JOIN categories c ON c.category_id = p.category_id
             LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id${whereSql}
             ORDER BY ${orderBy}
             LIMIT ?, ?`,
            [...params, offset, limit]
        );

        return res.status(200).json({
            status: 'success',
            page,
            limit,
            total,
            totalPage: total > 0 ? Math.ceil(total / limit) : 1,
            products,
        });
    } catch (err) {
        console.error('API getProducts error:', err);
        return res.status(500).json({ status: 'error', message: 'Lỗi khi tải danh sách sản phẩm' });
    }
};

// GET /api/products/compare?ids=1,2,3
apiController.compareProducts = async (req, res) => {
    try {
        const rawIds = String(req.query.ids || '')
            .split(',')
            .map(v => parseInt(v.trim(), 10))
            .filter(v => Number.isSafeInteger(v) && v > 0)
            .slice(0, 4);
        const ids = [...new Set(rawIds)];
        if (ids.length < 1) {
            return res.status(400).json({ status: 'error', message: 'Vui lòng chọn ít nhất 1 sản phẩm để so sánh' });
        }

        const products = await query(
            `SELECT pv.product_variant_id, p.product_id, p.product_name, pv.product_variant_name,
                    pv.product_variant_price AS price, pv.product_variant_available AS stock_quantity,
                    p.product_avt_img, p.product_rate AS rating_avg, p.product_period,
                    c.category_id, c.category_name, s.supplier_name AS brand, vd.discount_amount
             FROM product_variants pv
             JOIN products p ON p.product_id = pv.product_id
             JOIN categories c ON c.category_id = p.category_id
             LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id
             LEFT JOIN view_discounts vd ON vd.discount_id = pv.discount_id
             WHERE pv.product_variant_id IN (?) OR p.product_id IN (?)`,
            [ids, ids]
        );

        const productIds = [...new Set(products.map(p => p.product_id))];
        let specsByProduct = new Map();
        if (productIds.length > 0) {
            const specs = await query(
                'SELECT product_id, product_detail_name, product_detail_value FROM product_details WHERE product_id IN (?)',
                [productIds]
            );
            for (const row of specs) {
                if (!specsByProduct.has(row.product_id)) specsByProduct.set(row.product_id, []);
                specsByProduct.get(row.product_id).push({
                    name: row.product_detail_name,
                    value: row.product_detail_value,
                });
            }
        }

        const items = products.slice(0, 4).map(p => {
            const discountPct = Number(p.discount_amount || 0);
            const finalPrice = discountPct > 0 ? Math.round(Number(p.price) * (1 - discountPct / 100)) : Number(p.price);
            return {
                ...p,
                final_price: finalPrice,
                specifications: specsByProduct.get(p.product_id) || [],
            };
        });

        return res.status(200).json({ status: 'success', products: items });
    } catch (err) {
        console.error('API compareProducts error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể tải dữ liệu so sánh' });
    }
};

// GET /api/products/:id
apiController.getProductById = async (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);
        if (!Number.isSafeInteger(id) || id < 1) {
            return res.status(400).json({ status: 'error', message: 'ID sản phẩm không hợp lệ' });
        }

        const rows = await query(
            `SELECT p.product_id, p.product_name, p.product_avt_img, p.product_rate AS rating_avg,
                    p.product_description, p.product_period, p.category_id, c.category_name,
                    s.supplier_name AS brand
             FROM products p
             JOIN categories c ON c.category_id = p.category_id
             LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id
             WHERE p.product_id = ? OR EXISTS (
                 SELECT 1 FROM product_variants pv WHERE pv.product_id = p.product_id AND pv.product_variant_id = ?
             )
             LIMIT 1`,
            [id, id]
        );
        if (!rows.length) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy sản phẩm' });
        }
        const product = rows[0];
        const variants = await query(
            `SELECT pv.*, vd.discount_amount, vd.discount_description
             FROM product_variants pv
             LEFT JOIN view_discounts vd ON pv.discount_id = vd.discount_id
             WHERE pv.product_id = ? AND pv.product_variant_is_display = 1`,
            [product.product_id]
        );
        const specifications = await query(
            `SELECT pd.product_detail_name, pd.product_detail_value
             FROM product_details pd
             WHERE pd.product_id = ?`,
            [product.product_id]
        );
        const reviews = await query(
            `SELECT f.feedback_id, f.feedback_rate, f.feedback_content, f.feedback_date,
                    u.user_name, pv.product_variant_name
             FROM feedbacks f
             JOIN product_variants pv ON pv.product_variant_id = f.product_variant_id
             LEFT JOIN customers c ON c.customer_id = f.customer_id
             LEFT JOIN users u ON u.user_id = c.user_id
             WHERE pv.product_id = ? AND f.feedback_is_display = 1
             ORDER BY f.feedback_date DESC, f.feedback_id DESC`,
            [product.product_id]
        );
        return res.status(200).json({
            status: 'success',
            product: {
                ...product,
                review_count: reviews.length,
                variants,
                specifications,
                reviews,
            },
        });
    } catch (err) {
        console.error('API getProductById error:', err);
        return res.status(500).json({ status: 'error', message: 'Lỗi khi tải chi tiết sản phẩm' });
    }
};

// POST /api/products/:id/reviews
apiController.createReview = async (req, res) => {
    try {
        const productId = Number(req.params.id);
        const rating = Number(req.body.rating);
        const comment = String(req.body.comment || '').trim();
        let variantId = req.body.product_variant_id ? Number(req.body.product_variant_id) : null;

        if (!productId || !(rating >= 1 && rating <= 5) || !comment) {
            return res.status(400).json({ status: 'error', message: 'Vui lòng chọn số sao (1-5) và nhập nội dung nhận xét' });
        }
        if (!req.apiUser.customer_id) {
            return res.status(403).json({ status: 'error', message: 'Chỉ tài khoản khách hàng mới có thể gửi đánh giá' });
        }

        if (!variantId) {
            const v = await query('SELECT product_variant_id FROM product_variants WHERE product_id = ? LIMIT 1', [productId]);
            if (!v.length) return res.status(404).json({ status: 'error', message: 'Không tìm thấy sản phẩm' });
            variantId = v[0].product_variant_id;
        }

        const [{ nextFid }] = await query('SELECT COALESCE(MAX(feedback_id), 0) + 1 AS nextFid FROM feedbacks');
        let ord = await query('SELECT order_id FROM orders WHERE customer_id = ? ORDER BY order_id DESC LIMIT 1', [req.apiUser.customer_id]);
        if (!ord.length) {
            ord = await query('SELECT order_id FROM orders ORDER BY order_id ASC LIMIT 1');
        }
        const orderId = ord.length ? ord[0].order_id : 1;

        await query(
            `INSERT INTO feedbacks (feedback_id, product_variant_id, customer_id, order_id, feedback_date, feedback_rate, feedback_content, feedback_is_display)
             VALUES (?, ?, ?, ?, NOW(), ?, ?, 1)`,
            [nextFid, variantId, req.apiUser.customer_id, orderId, rating, comment]
        );

        const [{ avgRate, reviewCount }] = await query(
            `SELECT ROUND(AVG(f.feedback_rate), 1) AS avgRate, COUNT(*) AS reviewCount
             FROM feedbacks f
             JOIN product_variants pv ON pv.product_variant_id = f.product_variant_id
             WHERE pv.product_id = ? AND f.feedback_is_display = 1`,
            [productId]
        );
        if (avgRate) {
            await query('UPDATE products SET product_rate = ? WHERE product_id = ?', [avgRate, productId]);
            general.clearCache();
        }

        return res.status(201).json({
            status: 'success',
            feedback_id: nextFid,
            rating_avg: avgRate || rating,
            review_count: Number(reviewCount || 1),
        });
    } catch (err) {
        console.error('API createReview error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể gửi đánh giá' });
    }
};

// GET /api/orders (Customer's own orders, or all if admin)
apiController.getOrders = async (req, res) => {
    try {
        if (req.apiUser.role === 'admin') {
            const orders = await query('SELECT * FROM orders ORDER BY order_id DESC LIMIT 100');
            return res.status(200).json({ status: 'success', orders });
        }
        if (!req.apiUser.customer_id) {
            return res.status(403).json({ status: 'error', message: 'Không tìm thấy hồ sơ khách hàng' });
        }
        const orders = await query(
            'SELECT * FROM orders WHERE customer_id = ? ORDER BY order_id DESC',
            [req.apiUser.customer_id]
        );
        return res.status(200).json({ status: 'success', orders });
    } catch (err) {
        console.error('API getOrders error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể tải danh sách đơn hàng' });
    }
};

// GET /api/orders/:id (Ownership enforced)
apiController.getOrderById = async (req, res) => {
    try {
        const orderId = Number(req.params.id);
        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            return res.status(400).json({ status: 'error', message: 'Mã đơn hàng không hợp lệ' });
        }
        const rows = await query('SELECT * FROM orders WHERE order_id = ? LIMIT 1', [orderId]);
        if (!rows.length) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy đơn hàng' });
        }
        const ord = rows[0];
        if (req.apiUser.role !== 'admin' && ord.customer_id !== req.apiUser.customer_id) {
            return res.status(403).json({ status: 'error', message: 'Bạn không có quyền xem đơn hàng này' });
        }
        const items = await query(
            `SELECT od.*, pv.product_variant_name, p.product_id, p.product_name, p.product_avt_img
             FROM order_details od
             JOIN product_variants pv ON pv.product_variant_id = od.product_variant_id
             JOIN products p ON p.product_id = pv.product_id
             WHERE od.order_id = ?`,
            [orderId]
        );
        return res.status(200).json({ status: 'success', order: { ...ord, items } });
    } catch (err) {
        console.error('API getOrderById error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể tải chi tiết đơn hàng' });
    }
};

// POST /api/orders (Transactional Checkout with stock check & VietQR)
apiController.createOrder = async (req, res) => {
    const conn = await db.promise().getConnection();
    try {
        if (!req.apiUser.customer_id) {
            return res.status(403).json({ status: 'error', message: 'Cần tài khoản khách hàng để đặt hàng' });
        }
        const { order_name, order_phone, order_delivery_address, order_note, payment_method, items } = req.body;
        if (!order_name || !order_phone || !order_delivery_address || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ status: 'error', message: 'Thiếu thông tin người nhận hoặc danh sách sản phẩm' });
        }

        const methodUpper = String(payment_method || 'COD').toUpperCase();
        const payingMethodId = methodUpper === 'VIETQR' ? 2 : methodUpper === 'STORE' ? 1 : 3;
        const orderStatus = payingMethodId === 2 ? 'Chờ thanh toán' : 'Đang giao hàng';

        await conn.beginTransaction();

        let totalBefore = 0;
        let totalAfter = 0;
        const resolvedItems = [];

        for (const item of items) {
            const vid = Number(item.product_variant_id);
            const qty = Number(item.quantity || item.order_detail_quantity || 1);
            if (!vid || qty < 1) {
                throw new Error('Sản phẩm hoặc số lượng không hợp lệ');
            }
            const [vRows] = await conn.query(
                `SELECT pv.product_variant_id, pv.product_variant_name, pv.product_variant_price, pv.product_variant_available, vd.discount_amount
                 FROM product_variants pv
                 LEFT JOIN view_discounts vd ON pv.discount_id = vd.discount_id
                 WHERE pv.product_variant_id = ? FOR UPDATE`,
                [vid]
            );
            if (!vRows.length) {
                throw new Error(`Không tìm thấy biến thể sản phẩm #${vid}`);
            }
            const v = vRows[0];
            if (Number(v.product_variant_available) < qty) {
                throw new Error(`Sản phẩm "${v.product_variant_name}" chỉ còn ${v.product_variant_available} sản phẩm trong kho`);
            }

            const unitPrice = Number(v.product_variant_price);
            const discountPct = v.discount_amount ? Number(v.discount_amount) : 0;
            const priceBefore = unitPrice * qty;
            const priceAfter = Math.round(unitPrice * (1 - discountPct / 100)) * qty;
            totalBefore += priceBefore;
            totalAfter += priceAfter;
            resolvedItems.push({ vid, qty, priceBefore, priceAfter });

            await conn.query(
                'UPDATE product_variants SET product_variant_available = product_variant_available - ? WHERE product_variant_id = ?',
                [qty, vid]
            );
        }

        const [[{ nextOid }]] = await conn.query('SELECT COALESCE(MAX(order_id), 0) + 1 AS nextOid FROM orders');
        await conn.query(
            `INSERT INTO orders (order_id, customer_id, order_name, order_phone, order_delivery_date, order_delivery_address, order_note, order_total_before, order_total_after, paying_method_id, order_paying_date, order_is_paid, order_status)
             VALUES (?, ?, ?, ?, CURDATE(), ?, ?, ?, ?, ?, CURDATE(), 0, ?)`,
            [nextOid, req.apiUser.customer_id, order_name, order_phone, order_delivery_address, order_note || '', totalBefore, totalAfter, payingMethodId, orderStatus]
        );

        for (const it of resolvedItems) {
            await conn.query(
                `INSERT INTO order_details (order_id, product_variant_id, order_detail_quantity, order_detail_price_before, order_detail_price_after)
                 VALUES (?, ?, ?, ?, ?)`,
                [nextOid, it.vid, it.qty, it.priceBefore, it.priceAfter]
            );
        }

        await conn.commit();

        const bankAcc = (process.env.SEPAY_BANK_ACC || '0968372005').trim();
        const bankCode = (process.env.SEPAY_BANK_CODE || 'MB').trim();
        const qrUrl = payingMethodId === 2
            ? `https://qr.sepay.vn/img?acc=${encodeURIComponent(bankAcc)}&bank=${encodeURIComponent(bankCode)}&amount=${totalAfter}&des=${encodeURIComponent('DH00' + nextOid)}`
            : null;

        return res.status(201).json({
            status: 'success',
            order_id: nextOid,
            total_amount: totalAfter,
            payment_method: methodUpper,
            order_status: orderStatus,
            qr_url: qrUrl,
        });
    } catch (err) {
        await conn.rollback();
        return res.status(400).json({ status: 'error', message: err.message || 'Đặt hàng thất bại' });
    } finally {
        conn.release();
    }
};

// POST /api/orders/:id/cancel (Restores stock)
apiController.cancelOrder = async (req, res) => {
    const conn = await db.promise().getConnection();
    try {
        const orderId = Number(req.params.id);
        await conn.beginTransaction();
        const [oRows] = await conn.query('SELECT order_id, customer_id, order_status FROM orders WHERE order_id = ? FOR UPDATE', [orderId]);
        if (!oRows.length) {
            await conn.rollback();
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy đơn hàng' });
        }
        const ord = oRows[0];
        if (req.apiUser.role !== 'admin' && ord.customer_id !== req.apiUser.customer_id) {
            await conn.rollback();
            return res.status(403).json({ status: 'error', message: 'Bạn không có quyền hủy đơn hàng này' });
        }
        if (ord.order_status === 'Đã hủy') {
            await conn.rollback();
            return res.status(400).json({ status: 'error', message: 'Đơn hàng đã bị hủy trước đó' });
        }

        const [details] = await conn.query('SELECT product_variant_id, order_detail_quantity FROM order_details WHERE order_id = ?', [orderId]);
        for (const d of details) {
            await conn.query('UPDATE product_variants SET product_variant_available = product_variant_available + ? WHERE product_variant_id = ?', [d.order_detail_quantity, d.product_variant_id]);
        }
        await conn.query("UPDATE orders SET order_status = 'Đã hủy' WHERE order_id = ?", [orderId]);
        await conn.commit();
        return res.status(200).json({ status: 'success', order_id: orderId, message: 'Đã hủy đơn và hoàn tồn kho' });
    } catch (err) {
        await conn.rollback();
        return res.status(500).json({ status: 'error', message: 'Không thể hủy đơn hàng' });
    } finally {
        conn.release();
    }
};

// Admin APIs
apiController.adminCreateCategory = async (req, res) => {
    try {
        const { name, category_name, category_img, categorry_type } = req.body;
        const finalName = (name || category_name || '').trim();
        if (!finalName) return res.status(400).json({ status: 'error', message: 'Thiếu tên danh mục' });
        const id = await cateAdmin.createCategory({ category_name: finalName, category_img, categorry_type });
        return res.status(201).json({ status: 'success', category_id: id });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Không thể tạo danh mục' });
    }
};

apiController.adminUpdateCategory = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { name, category_name, categorry_type } = req.body;
        const finalName = (name || category_name || '').trim();
        if (!id || !finalName) return res.status(400).json({ status: 'error', message: 'Thông tin không hợp lệ' });
        await query('UPDATE categories SET category_name = ?, categorry_type = COALESCE(?, categorry_type) WHERE category_id = ?', [finalName, categorry_type || null, id]);
        general.clearCache();
        return res.status(200).json({ status: 'success' });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Không thể cập nhật danh mục' });
    }
};

apiController.adminDeleteCategory = async (req, res) => {
    try {
        await cateAdmin.deleteCategory(Number(req.params.id));
        return res.status(200).json({ status: 'success' });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Không thể xóa danh mục' });
    }
};

apiController.adminCreateProduct = async (req, res) => {
    try {
        const created = await cateAdmin.createProduct(req.body);
        return res.status(201).json({ status: 'success', ...created });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Không thể tạo sản phẩm' });
    }
};

apiController.adminUpdateProduct = async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { product_name, price, stock_quantity, product_description } = req.body;
        if (!id) return res.status(400).json({ status: 'error', message: 'ID không hợp lệ' });
        if (product_name) await query('UPDATE products SET product_name = ? WHERE product_id = ?', [product_name, id]);
        if (product_description !== undefined) await query('UPDATE products SET product_description = ? WHERE product_id = ?', [product_description, id]);
        if (price !== undefined) await query('UPDATE product_variants SET product_variant_price = ? WHERE product_id = ?', [Number(price), id]);
        if (stock_quantity !== undefined) await query('UPDATE product_variants SET product_variant_available = ? WHERE product_id = ?', [Number(stock_quantity), id]);
        general.clearCache();
        return res.status(200).json({ status: 'success' });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Không thể cập nhật sản phẩm' });
    }
};

apiController.adminDeleteProduct = async (req, res) => {
    try {
        await cateAdmin.deleteProduct(Number(req.params.id));
        return res.status(200).json({ status: 'success' });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Không thể xóa sản phẩm' });
    }
};

apiController.adminGetOrders = async (req, res) => {
    try {
        const orders = await query('SELECT * FROM orders ORDER BY order_id DESC LIMIT 200');
        return res.status(200).json({ status: 'success', orders });
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Không thể tải danh sách đơn hàng' });
    }
};

apiController.adminUpdateOrderStatus = async (req, res) => {
    const conn = await db.promise().getConnection();
    try {
        const orderId = Number(req.params.id);
        const { order_status, order_is_paid } = req.body;
        if (!orderId || !ALLOWED_ORDER_STATUSES.includes(order_status)) {
            return res.status(400).json({ status: 'error', message: 'Trạng thái đơn hàng không hợp lệ' });
        }

        await conn.beginTransaction();
        const [oRows] = await conn.query('SELECT order_id, order_status FROM orders WHERE order_id = ? FOR UPDATE', [orderId]);
        if (!oRows.length) {
            await conn.rollback();
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy đơn hàng' });
        }

        const prevStatus = oRows[0].order_status;
        if (order_status === 'Đã hủy' && prevStatus !== 'Đã hủy') {
            const [details] = await conn.query('SELECT product_variant_id, order_detail_quantity FROM order_details WHERE order_id = ?', [orderId]);
            for (const d of details) {
                await conn.query('UPDATE product_variants SET product_variant_available = product_variant_available + ? WHERE product_variant_id = ?', [d.order_detail_quantity, d.product_variant_id]);
            }
        }

        const paidFlag = order_is_paid !== undefined ? (Number(order_is_paid) ? 1 : 0) : null;
        if (paidFlag !== null) {
            await conn.query(
                `UPDATE orders SET order_status = ?, order_is_paid = ?, order_paying_date = CASE WHEN ? = 1 THEN CURDATE() ELSE order_paying_date END WHERE order_id = ?`,
                [order_status, paidFlag, paidFlag, orderId]
            );
        } else {
            await conn.query('UPDATE orders SET order_status = ? WHERE order_id = ?', [order_status, orderId]);
        }
        await conn.commit();
        return res.status(200).json({ status: 'success', order_id: orderId, order_status });
    } catch (err) {
        await conn.rollback();
        return res.status(500).json({ status: 'error', message: 'Không thể cập nhật đơn hàng' });
    } finally {
        conn.release();
    }
};

apiController.adminStats = async (req, res) => {
    try {
        const [[summary]] = await query(
            `SELECT COALESCE(SUM(CASE WHEN order_is_paid = 1 AND order_status != 'Đã hủy' THEN order_total_after ELSE 0 END), 0) AS total_revenue,
                    COUNT(*) AS total_orders
             FROM orders`
        );
        const byStatus = await query('SELECT order_status, COUNT(*) AS count FROM orders GROUP BY order_status');
        const topProducts = await query(
            `SELECT p.product_id, p.product_name, SUM(od.order_detail_quantity) AS quantity_sold, SUM(od.order_detail_price_after) AS revenue
             FROM order_details od
             JOIN orders o ON o.order_id = od.order_id
             JOIN product_variants pv ON pv.product_variant_id = od.product_variant_id
             JOIN products p ON p.product_id = pv.product_id
             WHERE o.order_status != 'Đã hủy'
             GROUP BY p.product_id, p.product_name
             ORDER BY quantity_sold DESC LIMIT 5`
        );
        const dailyRevenue = await query(
            `SELECT DATE(order_date) AS date, SUM(order_total_after) AS revenue, COUNT(*) AS orders
             FROM orders
             WHERE order_status != 'Đã hủy' AND DATE(order_date) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
             GROUP BY DATE(order_date)
             ORDER BY date ASC`
        );
        const monthlyRevenue = await query(
            `SELECT YEAR(order_date) AS year, MONTH(order_date) AS month, SUM(order_total_after) AS revenue, COUNT(*) AS orders
             FROM orders WHERE order_status != 'Đã hủy'
             GROUP BY YEAR(order_date), MONTH(order_date)
             ORDER BY year DESC, month DESC LIMIT 12`
        );
        return res.status(200).json({
            status: 'success',
            total_revenue: Number(summary.total_revenue || 0),
            total_orders: Number(summary.total_orders || 0),
            orders_by_status: byStatus,
            top_products: topProducts,
            daily_revenue: dailyRevenue,
            monthly_revenue: monthlyRevenue,
        });
    } catch (err) {
        console.error('API adminStats error:', err);
        return res.status(500).json({ status: 'error', message: 'Không thể tải thống kê' });
    }
};

module.exports = apiController;
