const db = require('../config/db/connect');
const util = require('node:util')
const query = util.promisify(db.query).bind(db)

const general = function () { }

// Simple in-memory TTL cache + in-flight deduplication for public catalog queries
const CACHE_TTL_MS = 5 * 60 * 1000;
const memoryCache = new Map();
const inFlight = new Map();

function getCached(key, fetcher) {
    const entry = memoryCache.get(key);
    if (entry && entry.expiresAt > Date.now()) {
        return Promise.resolve(entry.data);
    }
    if (inFlight.has(key)) {
        return inFlight.get(key);
    }
    const promise = fetcher()
        .then((data) => {
            if (Array.isArray(data) && data.length > 0) {
                memoryCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
            }
            return data;
        })
        .finally(() => {
            inFlight.delete(key);
        });
    inFlight.set(key, promise);
    return promise;
}

general.clearCache = function () {
    memoryCache.clear();
}

// Hàm xử lý datetỉme ---> Thứ x, ngày x tháng x năm x
general.toXDDMMYYYY = function (datetime) {
    let day = ''
    switch (datetime.getDay()) {
        case 0:
            day = 'Chủ nhật'
            break

        case 1:
            day = 'Thứ hai'
            break

        case 2:
            day = 'Thứ ba'
            break

        case 3:
            day = 'Thứ tư'
            break

        case 4:
            day = 'Thứ năm'
            break

        case 5:
            day = 'Thứ sáu'
            break

        case 6:
            day = 'Thứ bảy'
            break

    }

    let date = datetime.getDate()
    if (date < 10) {
        date = "0" + datetime.getDate();
    }

    let year = datetime.getYear() + 1900
    return (day + ', ngày ' + datetime.getDate() + ' tháng ' + datetime.getMonth() + ' năm ' + year)
}

// Hàm xử lý datetime ---> DD tháng MM năm YYYY
general.toDDthangMMnamYYYY = function (datetime) {
    let date = datetime.getDate()
    if (date < 10) {
        date = "0" + datetime.getDate();
    }
    let year = datetime.getYear() + 1900
    return (datetime.getDate() + ' tháng ' + datetime.getMonth() + ' năm ' + year)
}

// Hàm xử lý datetime ---> DD/MM/YYYY
general.toDDMMYYYY = function (datetime) {
    let date = datetime.getDate()
    if (date < 10) {
        date = "0" + datetime.getDate()
    }
    let month = datetime.getMonth()
    if (month < 10) {
        month = "0" + datetime.getMonth()
    }
    let year = datetime.getYear() + 1900
    return (date + '/' + month + '/' + year)
}

// Hàm xử lý datetime ---> DD tháng MM HH:MM
general.toDDMMYYYYHHMM = function (datetime) {
    let date = datetime.getDate()
    if (date < 10) {
        date = "0" + datetime.getDate();
    }
    let year = datetime.getYear() + 1900
    return (date + ' tháng ' + datetime.getMonth() + ' năm ' + year + ' ' + general.toHHMM(datetime))
}

// Hàm xử lý datetime ---> giờ:phút
general.toHHMM = function (datetime) {
    let hour = datetime.getHours()
    if (hour < 10) {
        hour = "0" + datetime.getHours();
    }

    let minute = datetime.getMinutes()
    if (minute < 10) {
        minute = "0" + datetime.getMinutes();
    }

    return (hour + ':' + minute)
}

general.toCurrency = function (money) {
    let currency = money.toFixed(0).replace(/./g, function (c, i, a) {
        return i > 0 && c !== "," && (a.length - i) % 3 === 0 ? "." + c : c;
    });
    return currency + 'đ';
}

general.getProductId = async (product_variant_id) => {
    const variantId = Number(product_variant_id)
    if (!Number.isSafeInteger(variantId) || variantId < 1) return null
    const rows = await query(
        'SELECT product_id FROM product_variants WHERE product_variant_id = ?',
        [variantId]
    )
    return rows[0] ? rows[0].product_id : null
}

general.getCategoryId = async (product_id) => {
    const productId = Number(product_id)
    if (!Number.isSafeInteger(productId) || productId < 1) return null
    const rows = await query(
        'SELECT category_id FROM view_product_variants WHERE product_id = ? LIMIT 1',
        [productId]
    )
    return rows[0] ? rows[0].category_id : null
}

general.getCates = async (req) => {
    return getCached('cates_with_bestsellers', () => {
        const getCate = `SELECT categories.*, COUNT(product_id) AS category_count
                FROM categories LEFT JOIN products
                ON products.category_id = categories.category_id
                AND category_is_display = 1
                GROUP BY category_id;`;

        const getAllBestSellers = `SELECT * FROM (
                SELECT v.*, ROW_NUMBER() OVER (PARTITION BY v.category_id ORDER BY v.product_variant_is_bestseller DESC, v.product_id ASC) AS rn
                FROM view_products_resume v
            ) ranked WHERE ranked.rn <= 8;`;

        return Promise.all([query(getCate), query(getAllBestSellers)]).then(([cates, bestSellers]) => {
            const grouped = new Map()
            for (const item of bestSellers) {
                const list = grouped.get(item.category_id) || []
                list.push(item)
                grouped.set(item.category_id, list)
            }
            for (const cate of cates) {
                cate.bestSellerProductsOfCates = grouped.get(cate.category_id) || []
            }
            return cates
        })
    });
}

general.getBestSellerProductsOfCates = async (category_id, limit) => {
    const categoryId = Number(category_id)
    const productLimit = Number(limit)
    if (!Number.isSafeInteger(categoryId) || categoryId < 1 ||
        !Number.isSafeInteger(productLimit) || productLimit < 1 || productLimit > 100) {
        return []
    }
    return query(
        `SELECT * FROM view_products_resume
         WHERE category_id = ?
         ORDER BY product_variant_is_bestseller DESC
         LIMIT ?`,
        [categoryId, productLimit]
    )
}

general.getOutstandingProducts = async () => {
    return getCached('outstanding_products', () => {
        return query('SELECT * FROM view_products_resume ORDER BY product_view_count DESC LIMIT 7')
    })
}

general.getNewProducts = async () => {
    return getCached('new_products', () => {
        return query('SELECT * FROM view_products_resume ORDER BY product_lastdate_added DESC')
    })
}

general.getDiscountProducts = async () => {
    return getCached('discount_products', () => {
        return query(
            'SELECT * FROM view_product_variants WHERE discount_amount IS NOT NULL ORDER BY discount_amount DESC'
        )
    })
}

general.getCateProducts = async (req, product_variant_id, limit = 8) => {
    const productId = await general.getProductId(product_variant_id)
    if (!productId) return []
    const categoryId = Number(req.query.category_id || await general.getCategoryId(productId))
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) return []
    return query(
        `SELECT * FROM view_products_resume
         WHERE category_id = ?
         ORDER BY product_variant_is_bestseller DESC
         LIMIT ?`,
        [categoryId, limit]
    )
}

general.getNotCateProducts = async (req, product_variant_id, limit = 8) => {
    const productId = await general.getProductId(product_variant_id)
    if (!productId) return []
    const categoryId = Number(req.query.category_id || await general.getCategoryId(productId))
    if (!Number.isSafeInteger(categoryId) || categoryId < 1) return []
    return query(
        `SELECT * FROM view_products_resume
         WHERE category_id <> ?
         ORDER BY product_variant_is_bestseller DESC
         LIMIT ?`,
        [categoryId, limit]
    )
}


general.getVariantProduct = async (product_variant_id) => {
    const variantId = Number(product_variant_id)
    if (!Number.isSafeInteger(variantId) || variantId < 1) return []
    return query(
        'SELECT * FROM view_product_variants WHERE product_variant_id = ?',
        [variantId]
    )
}

general.getProductVariants = async (product_variant_id) => {
    const productId = await general.getProductId(product_variant_id)
    if (!productId) return []
    return query(
        'SELECT * FROM view_product_variant_detail WHERE product_id = ?',
        [productId]
    )
}

general.formatFunction = async () => {
    let formatFunction = {
        toCurrency: general.toCurrency,
        toDDMMYYYY: general.toDDMMYYYY,
        toHHMM: general.toHHMM,
    }

    return formatFunction;
}


module.exports = general;