const db = require('../../config/db/connect');
const util = require('node:util');
const query = util.promisify(db.query).bind(db);
const general = require('../general.model');

const cateAdmin = function () { };

function inputError(message) {
    const error = new Error(message)
    error.status = 400
    return error
}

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
            console.error('Catalog rollback failed:', rollbackError)
        }
        throw error
    } finally {
        connection.release()
    }
}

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
    const name = String(category_name || '').trim()
    const image = String(category_img || 'default.png').trim()
    const type = String(categorry_type || 'Điện máy').trim()
    if (!name || name.length > 100 || !/^[\w.-]+$/u.test(image) || image.length > 100 ||
        !type || type.length > 50) {
        throw inputError('Thông tin danh mục không hợp lệ')
    }
    const result = await query(
        `INSERT INTO categories (category_name, category_img, categorry_type, category_added_date, category_is_display)
         VALUES (?, ?, ?, NOW(), 1)`,
        [name, image, type]
    )
    general.clearCache();
    return result.insertId;
};

cateAdmin.deleteCategory = async (categoryId) => {
    categoryId = Number(categoryId)
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
        throw inputError('ID danh mục không hợp lệ')
    }
    await transaction(async (run) => {
        const categories = await run(
            'SELECT category_id FROM categories WHERE category_id = ? FOR UPDATE',
            [categoryId]
        )
        if (!categories.length) {
            const error = new Error('Danh mục không tồn tại')
            error.status = 404
            throw error
        }
        const [{ cnt }] = await run(
            'SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?',
            [categoryId]
        )
        if (cnt > 0) {
            await run('UPDATE categories SET category_is_display = 0 WHERE category_id = ?', [categoryId])
        } else {
            await run('DELETE FROM categories WHERE category_id = ?', [categoryId])
        }
    })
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
    const categoryId = Number(category_id)
    const supplierId = supplier_id ? Number(supplier_id) : null
    const name = String(product_name || '').trim()
    const image = String(product_avt_img || '').trim()
    const description = String(product_description || '')
    const period = product_period === undefined || product_period === '' ? 12 : Number(product_period)
    const variantName = String(variant_name || 'Mặc định').trim()
    const price = Number(variant_price)
    const available = variant_available === undefined || variant_available === ''
        ? 10
        : Number(variant_available)

    if (!Number.isSafeInteger(categoryId) || categoryId < 1 ||
        !name || name.length > 100 ||
        (supplierId !== null && (!Number.isSafeInteger(supplierId) || supplierId < 1)) ||
        (image && (!/^[\w.-]+$/u.test(image) || image.length > 100)) ||
        Buffer.byteLength(description, 'utf8') > 65000 ||
        !Number.isSafeInteger(period) || period < 0 || period > 1000 ||
        !variantName || variantName.length > 100 ||
        !Number.isFinite(price) || price <= 0 || price > 1000000000000 ||
        !Number.isSafeInteger(available) || available < 0 || available > 2147483647) {
        throw inputError('Thông tin sản phẩm không hợp lệ')
    }

    const created = await transaction(async (run) => {
        const categories = await run(
            'SELECT category_id FROM categories WHERE category_id = ? AND category_is_display = 1',
            [categoryId]
        )
        if (!categories.length) throw inputError('Danh mục không tồn tại hoặc đã bị ẩn')

        let selectedSupplierId = supplierId
        if (selectedSupplierId === null) {
            const suppliers = await run('SELECT supplier_id FROM suppliers ORDER BY supplier_id LIMIT 1')
            if (!suppliers.length) throw inputError('Chưa có nhà cung cấp')
            selectedSupplierId = suppliers[0].supplier_id
        } else {
            const suppliers = await run('SELECT supplier_id FROM suppliers WHERE supplier_id = ?', [selectedSupplierId])
            if (!suppliers.length) throw inputError('Nhà cung cấp không tồn tại')
        }

        const result = await run(
            `INSERT INTO products
                (category_id, product_name, supplier_id, product_avt_img, product_rate,
                 product_description, product_period, product_view_count, product_is_display)
             VALUES (?, ?, ?, ?, 5, ?, ?, 0, 1)`,
            [
                categoryId,
                name,
                selectedSupplierId,
                image || 'default.png',
                description,
                period,
            ]
        )
        const productId = Number(result.insertId)
        const variantResult = await run(
            `INSERT INTO product_variants
                (product_id, discount_id, product_variant_name, product_variant_price,
                 product_variant_available, product_variant_is_stock, product_variant_is_bestseller,
                 product_variant_added_date, product_variant_is_display)
             VALUES (?, NULL, ?, ?, ?, 1, 0, NOW(), 1)`,
            [productId, variantName, price, available]
        )
        return { product_id: productId, product_variant_id: Number(variantResult.insertId) }
    })

    general.clearCache();
    return created;
};

cateAdmin.deleteProduct = async (productId) => {
    productId = Number(productId)
    if (!Number.isSafeInteger(productId) || productId < 1) {
        throw inputError('ID sản phẩm không hợp lệ')
    }
    await transaction(async (run) => {
        const products = await run(
            'SELECT product_id FROM products WHERE product_id = ? FOR UPDATE',
            [productId]
        )
        if (!products.length) {
            const error = new Error('Sản phẩm không tồn tại')
            error.status = 404
            throw error
        }
        await run('UPDATE products SET product_is_display = 0 WHERE product_id = ?', [productId])
        await run('UPDATE product_variants SET product_variant_is_display = 0 WHERE product_id = ?', [productId])
    })
    general.clearCache();
    return true;
};

module.exports = cateAdmin;
