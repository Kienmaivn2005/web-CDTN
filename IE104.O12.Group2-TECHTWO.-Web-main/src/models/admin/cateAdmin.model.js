const db = require('../../config/db/connect');
const util = require('node:util');
const query = util.promisify(db.query).bind(db);
const general = require('../general.model');

const cateAdmin = function () { };

cateAdmin.getCategories = async (searchKey, page, limit) => {
    let whereSql = '';
    const params = [];
    if (searchKey) {
        const kw = `%${searchKey}%`;
        whereSql = ' WHERE view_cate_admin.category_name LIKE ? OR view_cate_admin.category_id LIKE ?';
        params.push(kw, kw);
    }

    const rowData = await query(`SELECT COUNT(*) as total FROM view_cate_admin${whereSql}`, params);
    const totalRow = rowData[0].total;
    const totalPage = totalRow > 0 ? Math.ceil(totalRow / limit) : 1;
    page = page > 0 ? Math.floor(page) : 1;
    page = page <= totalPage ? Math.floor(page) : totalPage;
    const start = (page - 1) * limit;

    const cate = await query(
        `SELECT * FROM view_cate_admin${whereSql} ORDER BY view_cate_admin.category_id LIMIT ?, ?`,
        [...params, start, Number(limit)]
    );

    return {
        categories: cate,
        searchKey,
        totalRow,
        totalPage,
        page: parseInt(page, 10),
        limit,
    };
};

cateAdmin.getProducts = async (searchKey, page, limit) => {
    let whereSql = '';
    const params = [];
    if (searchKey) {
        const kw = `%${searchKey}%`;
        whereSql = ' WHERE view_products_admin.product_name LIKE ? OR view_products_admin.product_id LIKE ?';
        params.push(kw, kw);
    }

    const rowData = await query(`SELECT COUNT(*) as total FROM view_products_admin${whereSql}`, params);
    const totalRow = rowData[0].total;
    const totalPage = totalRow > 0 ? Math.ceil(totalRow / limit) : 1;
    page = page > 0 ? Math.floor(page) : 1;
    page = page <= totalPage ? Math.floor(page) : totalPage;
    const start = (page - 1) * limit;

    const products = await query(
        `SELECT * FROM view_products_admin${whereSql} ORDER BY view_products_admin.revenue DESC LIMIT ?, ?`,
        [...params, start, Number(limit)]
    );

    return {
        products,
        searchKey,
        totalRow,
        totalPage,
        page: parseInt(page, 10),
        limit,
    };
};

cateAdmin.createCategory = async ({ category_name, category_img, categorry_type }) => {
    const [{ next_id }] = await query('SELECT COALESCE(MAX(category_id), 0) + 1 AS next_id FROM categories');
    await query(
        `INSERT INTO categories (category_id, category_name, category_img, categorry_type, category_added_date, category_is_display)
         VALUES (?, ?, ?, ?, NOW(), 1)`,
        [next_id, category_name, category_img || 'default.png', categorry_type || 'Điện máy']
    );
    general.clearCache();
    return next_id;
};

cateAdmin.deleteCategory = async (categoryId) => {
    const [{ cnt }] = await query('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?', [categoryId]);
    if (cnt > 0) {
        await query('UPDATE categories SET category_is_display = 0 WHERE category_id = ?', [categoryId]);
    } else {
        await query('DELETE FROM categories WHERE category_id = ?', [categoryId]);
    }
    general.clearCache();
    return true;
};

cateAdmin.createProduct = async ({
    category_id,
    product_name,
    supplier_id,
    product_avt_img,
    product_description,
    product_period,
    variant_name,
    variant_price,
    variant_available,
}) => {
    const [{ next_pid }] = await query('SELECT COALESCE(MAX(product_id), 0) + 1 AS next_pid FROM products');
    const [{ next_vid }] = await query('SELECT COALESCE(MAX(product_variant_id), 0) + 1 AS next_vid FROM product_variants');

    await query(
        `INSERT INTO products (product_id, category_id, product_name, supplier_id, product_avt_img, product_rate, product_description, product_period, product_view_count, product_is_display)
         VALUES (?, ?, ?, ?, ?, 5, ?, ?, 0, 1)`,
        [
            next_pid,
            Number(category_id),
            product_name,
            Number(supplier_id) || 1,
            product_avt_img || `P${next_pid}_avt.png`,
            product_description || '',
            Number(product_period) || 12,
        ]
    );

    await query(
        `INSERT INTO product_variants (product_variant_id, product_id, discount_id, product_variant_name, product_variant_price, product_variant_available, product_variant_is_stock, product_variant_is_bestseller, product_variant_added_date, product_variant_is_display)
         VALUES (?, ?, NULL, ?, ?, ?, 1, 0, NOW(), 1)`,
        [
            next_vid,
            next_pid,
            variant_name || 'Mặc định',
            Number(variant_price) || 0,
            Number(variant_available) || 10,
        ]
    );

    general.clearCache();
    return { product_id: next_pid, product_variant_id: next_vid };
};

cateAdmin.deleteProduct = async (productId) => {
    await query('UPDATE products SET product_is_display = 0 WHERE product_id = ?', [productId]);
    await query('UPDATE product_variants SET product_variant_is_display = 0 WHERE product_id = ?', [productId]);
    general.clearCache();
    return true;
};

module.exports = cateAdmin;
