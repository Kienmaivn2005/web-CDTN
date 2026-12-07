const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
dotenv.config();

const SEED_USERS = [
    {
        loginName: 'admin@techtwo.vn',
        email: 'admin@techtwo.vn',
        phone: '0900000001',
        fullName: 'Quản trị viên TECHTWO',
        password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
        role: 'admin',
        address: 'Phường Ea Kao, tỉnh Đắk Lắk',
    },
    {
        loginName: 'khachhang@techtwo.vn',
        email: 'khachhang@techtwo.vn',
        phone: '0900000002',
        fullName: 'Nguyễn Minh Khách',
        password: process.env.SEED_CUSTOMER_PASSWORD || 'Customer@123',
        role: 'customer',
        address: '123 Lê Duẩn, TP. Buôn Ma Thuột, Đắk Lắk',
    },
];

// 35 sản phẩm điện máy - gia dụng thực tế chia đều cho 7 danh mục trọng tâm
const SEED_PRODUCTS = [
    // 1. Máy sấy (category_id: 11)
    { category_id: 11, supplier_id: 3, name: 'Máy sấy bơm nhiệt LG Inverter 9 kg DVHP09W', variant: '9 kg - Trắng', price: 16490000, stock: 18, period: 24, rate: 4.9, power: '1000W', capacity: '9 kg', inverter: 'Dual Inverter Heat Pump', origin: 'Hàn Quốc' },
    { category_id: 11, supplier_id: 1, name: 'Máy sấy bơm nhiệt Samsung Inverter 9 kg DV90TA240AE', variant: '9 kg - Trắng', price: 13990000, stock: 22, period: 24, rate: 4.8, power: '800W', capacity: '9 kg', inverter: 'Digital Inverter', origin: 'Trung Quốc' },
    { category_id: 11, supplier_id: 10, name: 'Máy sấy thông hơi Electrolux 8.5 kg EDV854J3WB', variant: '8.5 kg - Trắng', price: 8990000, stock: 25, period: 24, rate: 4.7, power: '2250W', capacity: '8.5 kg', inverter: 'Cảm biến Smart Sensor', origin: 'Thái Lan' },
    { category_id: 11, supplier_id: 7, name: 'Máy sấy ngưng tụ Toshiba 8 kg TD-K90MEV(SK)', variant: '8 kg - Xám', price: 9490000, stock: 15, period: 24, rate: 4.6, power: '2700W', capacity: '8 kg', inverter: 'SenseDry tiết kiệm điện', origin: 'Trung Quốc' },
    { category_id: 11, supplier_id: 9, name: 'Máy sấy bơm nhiệt AQUA Inverter 10 kg AQH-H1000H', variant: '10 kg - Xám bạc', price: 12990000, stock: 14, period: 24, rate: 4.8, power: '650W', capacity: '10 kg', inverter: 'Heat Pump Inverter', origin: 'Trung Quốc' },

    // 2. Máy nước nóng (category_id: 16)
    { category_id: 16, supplier_id: 10, name: 'Máy nước nóng trực tiếp Panasonic 4500W DH-4RP1VW', variant: 'Có bơm trợ lực', price: 3290000, stock: 30, period: 24, rate: 4.8, power: '4500W', capacity: 'Trực tiếp', inverter: 'Ổn định nhiệt ELCB', origin: 'Malaysia' },
    { category_id: 16, supplier_id: 7, name: 'Máy nước nóng trực tiếp Toshiba 4500W TWH-45EMCPVN', variant: '4500W - Trắng', price: 2890000, stock: 26, period: 24, rate: 4.7, power: '4500W', capacity: 'Trực tiếp', inverter: 'SensTemp tiết kiệm điện', origin: 'Thái Lan' },
    { category_id: 16, supplier_id: 9, name: 'Máy nước nóng gián tiếp Ariston 20 lít AN2 20 R', variant: '20 lít', price: 2990000, stock: 20, period: 36, rate: 4.9, power: '2500W', capacity: '20 lít', inverter: 'Thanh đốt đồng Eco', origin: 'Việt Nam' },
    { category_id: 16, supplier_id: 6, name: 'Máy nước nóng trực tiếp Electrolux 4500W EWE451KB-DWG2', variant: '4500W - Bơm êm', price: 3490000, stock: 19, period: 24, rate: 4.7, power: '4500W', capacity: 'Trực tiếp', inverter: 'SafeReady chống giật', origin: 'Malaysia' },
    { category_id: 16, supplier_id: 10, name: 'Máy nước nóng gián tiếp Panasonic 30 lít DH-30HAMVW', variant: '30 lít', price: 3890000, stock: 16, period: 36, rate: 4.8, power: '2500W', capacity: '30 lít', inverter: 'Cách nhiệt Styrofoam', origin: 'Malaysia' },

    // 3. Máy lạnh (category_id: 1)
    { category_id: 1, supplier_id: 3, name: 'Máy lạnh LG Inverter 1 HP V10WIN1', variant: '1 HP (9200 BTU)', price: 8490000, stock: 35, period: 24, rate: 4.9, power: '920W', capacity: '1 HP - Phòng < 15m²', inverter: 'Dual Inverter', origin: 'Thái Lan' },
    { category_id: 1, supplier_id: 10, name: 'Máy lạnh Panasonic Inverter 1.5 HP CU/CS-PU12ZKH-8M', variant: '1.5 HP (11900 BTU)', price: 11890000, stock: 28, period: 24, rate: 4.9, power: '1050W', capacity: '1.5 HP - Phòng 15-20m²', inverter: 'Inverter + ECO AI', origin: 'Malaysia' },
    { category_id: 1, supplier_id: 1, name: 'Máy lạnh Samsung Inverter 1 HP AR10CYHAAWKNSV', variant: '1 HP (9000 BTU)', price: 7990000, stock: 32, period: 24, rate: 4.7, power: '860W', capacity: '1 HP - Phòng < 15m²', inverter: 'Digital Inverter Boost', origin: 'Thái Lan' },
    { category_id: 1, supplier_id: 4, name: 'Máy lạnh Casper Inverter 1.5 HP GC-12IS35', variant: '1.5 HP (12000 BTU)', price: 7490000, stock: 40, period: 36, rate: 4.6, power: '1100W', capacity: '1.5 HP - Phòng 15-20m²', inverter: 'True Inverter', origin: 'Thái Lan' },
    { category_id: 1, supplier_id: 7, name: 'Máy lạnh Toshiba Inverter 2 HP RAS-H18E2KCVG-V', variant: '2 HP (17700 BTU)', price: 15990000, stock: 14, period: 24, rate: 4.8, power: '1550W', capacity: '2 HP - Phòng 20-30m²', inverter: 'Hybrid Inverter', origin: 'Thái Lan' },

    // 4. Laptop, Máy tính (category_id: 5)
    { category_id: 5, supplier_id: 1, name: 'Laptop ASUS Vivobook 15 i5-1235U 16GB/512GB', variant: 'i5 / 16GB / 512GB', price: 13990000, stock: 20, period: 24, rate: 4.8, power: '45W Adapter', capacity: '15.6 inch - 1.7 kg', inverter: 'Intel Core i5 Gen 12 tiết kiệm điện', origin: 'Trung Quốc' },
    { category_id: 5, supplier_id: 8, name: 'Laptop Dell Inspiron 15 3520 i5-1235U 8GB/512GB', variant: 'i5 / 8GB / 512GB', price: 14490000, stock: 18, period: 12, rate: 4.7, power: '65W Adapter', capacity: '15.6 inch - 1.65 kg', inverter: 'Pin 3-cell 41Wh tối ưu', origin: 'Trung Quốc' },
    { category_id: 5, supplier_id: 3, name: 'Laptop LG Gram 14 i7-1360P 16GB/512GB', variant: '14 inch - Siêu nhẹ 999g', price: 27990000, stock: 10, period: 24, rate: 4.9, power: '65W USB-C PD', capacity: '14 inch - 0.99 kg', inverter: 'Intel Evo tiết kiệm pin', origin: 'Hàn Quốc' },
    { category_id: 5, supplier_id: 8, name: 'Laptop Xiaomi RedmiBook 15 R5-7530U 16GB/512GB', variant: 'Ryzen 5 / 16GB / 512GB', price: 12490000, stock: 24, period: 12, rate: 4.6, power: '65W USB-C', capacity: '15.6 inch - 1.6 kg', inverter: 'AMD Ryzen tiết kiệm năng lượng', origin: 'Trung Quốc' },
    { category_id: 5, supplier_id: 2, name: 'Laptop Lenovo IdeaPad Slim 3 i3-1315U 8GB/512GB', variant: 'i3 / 8GB / 512GB', price: 10990000, stock: 26, period: 24, rate: 4.7, power: '65W', capacity: '15.6 inch - 1.62 kg', inverter: 'Smart Power tối ưu pin', origin: 'Trung Quốc' },

    // 5. Bếp từ (category_id: 19)
    { category_id: 19, supplier_id: 10, name: 'Bếp từ đôi lắp âm Panasonic KY-A227EKRA', variant: '2 vùng nấu - 3200W', price: 11490000, stock: 16, period: 24, rate: 4.9, power: '3200W', capacity: '2 vùng nấu', inverter: 'Inverter kiểm soát nhiệt IR', origin: 'Nhật Bản' },
    { category_id: 19, supplier_id: 7, name: 'Bếp từ đôi lắp âm Electrolux EHI7280BA', variant: '2 vùng nấu - 3700W', price: 9890000, stock: 20, period: 24, rate: 4.8, power: '3700W', capacity: '2 vùng nấu', inverter: 'PowerBoost gia nhiệt nhanh', origin: 'Đức / Trung Quốc' },
    { category_id: 19, supplier_id: 6, name: 'Bếp từ đơn Kangaroo KG15IC1 1800W', variant: '1 vùng nấu - 1800W', price: 990000, stock: 45, period: 12, rate: 4.6, power: '1800W', capacity: '1 vùng nấu', inverter: 'Điều chỉnh 8 mức công suất', origin: 'Trung Quốc' },
    { category_id: 19, supplier_id: 1, name: 'Bếp từ đôi lắp âm Sunhouse Mama MMB9208DIH', variant: '2 vùng nấu - 3600W', price: 6990000, stock: 22, period: 36, rate: 4.7, power: '3600W', capacity: '2 vùng nấu', inverter: 'Inverter đun liu riu ổn định', origin: 'Việt Nam' },
    { category_id: 19, supplier_id: 3, name: 'Bếp từ đôi lắp âm Hafele HC-I2712A', variant: '2 vùng nấu - 4000W', price: 10490000, stock: 14, period: 24, rate: 4.8, power: '4000W', capacity: '2 vùng nấu', inverter: 'Inverter tiết kiệm 30% điện', origin: 'Malaysia' },

    // 6. Tủ lạnh (category_id: 7)
    { category_id: 7, supplier_id: 10, name: 'Tủ lạnh Panasonic Inverter 325 lít NR-BV361BPKV', variant: '325 lít - Đen', price: 12490000, stock: 18, period: 24, rate: 4.9, power: '98W', capacity: '325 lít', inverter: 'Inverter + Econavi', origin: 'Việt Nam' },
    { category_id: 7, supplier_id: 3, name: 'Tủ lạnh LG Inverter 374 lít LTD37BLM', variant: '374 lít - Đen nhám', price: 11290000, stock: 20, period: 24, rate: 4.8, power: '110W', capacity: '374 lít', inverter: 'Smart Inverter', origin: 'Indonesia' },
    { category_id: 7, supplier_id: 1, name: 'Tủ lạnh Samsung Inverter 305 lít RT31CG5424S9SV', variant: '305 lít - Bạc', price: 9490000, stock: 24, period: 24, rate: 4.8, power: '95W', capacity: '305 lít', inverter: 'Digital Inverter', origin: 'Thái Lan' },
    { category_id: 7, supplier_id: 7, name: 'Tủ lạnh Toshiba Inverter 253 lít GR-RT329WE-PMV', variant: '253 lít - Xám', price: 6990000, stock: 28, period: 24, rate: 4.7, power: '85W', capacity: '253 lít', inverter: 'Origin Inverter', origin: 'Thái Lan' },
    { category_id: 7, supplier_id: 9, name: 'Tủ lạnh AQUA Inverter 456 lít AQR-IG525AM(GB)', variant: '456 lít - Multi Door', price: 16490000, stock: 12, period: 24, rate: 4.9, power: '125W', capacity: '456 lít', inverter: 'Twin Inverter', origin: 'Trung Quốc' },

    // 7. Bếp điện (category_id: 10)
    { category_id: 10, supplier_id: 10, name: 'Bếp điện đôi hồng ngoại - từ Sunhouse SHB9105MT', variant: '2 vùng nấu - 3600W', price: 5490000, stock: 25, period: 24, rate: 4.7, power: '3600W', capacity: '2 vùng nấu', inverter: 'Tự ngắt khi quá nhiệt', origin: 'Việt Nam' },
    { category_id: 10, supplier_id: 6, name: 'Bếp điện hồng ngoại đơn Kangaroo KG20IF1', variant: '1 vùng nấu - 2000W', price: 1190000, stock: 34, period: 12, rate: 4.6, power: '2000W', capacity: '1 vùng nấu', inverter: 'Không kén nồi', origin: 'Trung Quốc' },
    { category_id: 10, supplier_id: 7, name: 'Bếp điện từ hồng ngoại Electrolux EHC726BA', variant: '2 vùng nấu - 3000W', price: 8490000, stock: 17, period: 24, rate: 4.8, power: '3000W', capacity: '2 vùng nấu', inverter: 'Eco Timer hẹn giờ tiết kiệm', origin: 'Thái Lan' },
    { category_id: 10, supplier_id: 1, name: 'Bếp điện đôi lắp âm Junger SIS-66', variant: '2 vùng nấu - 4200W', price: 11990000, stock: 12, period: 36, rate: 4.8, power: '4200W', capacity: '2 vùng nấu', inverter: 'Inverter tiết kiệm điện', origin: 'Thái Lan' },
    { category_id: 10, supplier_id: 8, name: 'Bếp điện đơn Xiaomi Mijia Induction Cooker Lite', variant: '1 vùng nấu - 2100W', price: 1290000, stock: 30, period: 12, rate: 4.7, power: '2100W', capacity: '1 vùng nấu', inverter: '9 mức gia nhiệt chính xác', origin: 'Trung Quốc' },
];

async function runSeed() {
    const util = require('node:util');
    const db = require('../config/db/connect');
    const query = util.promisify(db.query).bind(db);

    try {
        console.log('Bắt đầu seed dữ liệu TECHTWO...');

        // 1. Seed Users (Admin + Customer)
        for (const u of SEED_USERS) {
            const existing = await query('SELECT user_id FROM users WHERE user_login_name = ? OR user_email = ? LIMIT 1', [u.loginName, u.email]);
            if (existing.length > 0) {
                console.log(`- Tài khoản ${u.email} đã tồn tại (user_id=${existing[0].user_id})`);
                continue;
            }
            const [{ nextUid }] = await query('SELECT COALESCE(MAX(user_id), 0) + 1 AS nextUid FROM users');
            const hashed = await bcrypt.hash(u.password, 8);
            await query(
                `INSERT INTO users (user_id, user_login_name, user_password, user_name, user_email, user_phone, user_address, user_register_date, user_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE(), 1)`,
                [nextUid, u.loginName, hashed, u.fullName, u.email, u.phone, u.address]
            );
            if (u.role === 'admin') {
                const [{ nextSid }] = await query('SELECT COALESCE(MAX(staff_id), 0) + 1 AS nextSid FROM staffs');
                await query('INSERT INTO staffs (staff_id, user_id, staff_role) VALUES (?, ?, ?)', [nextSid, nextUid, 'Admin']);
            } else {
                const [{ nextCid }] = await query('SELECT COALESCE(MAX(customer_id), 0) + 1 AS nextCid FROM customers');
                await query('INSERT INTO customers (customer_id, user_id) VALUES (?, ?)', [nextCid, nextUid]);
            }
            console.log(`+ Đã tạo tài khoản ${u.role}: ${u.email}`);
        }

        // 2. Seed Products (>= 30 products)
        let insertedCount = 0;
        for (const p of SEED_PRODUCTS) {
            const exists = await query('SELECT product_id FROM products WHERE product_name = ? LIMIT 1', [p.name]);
            if (exists.length > 0) continue;

            const [{ nextPid }] = await query('SELECT COALESCE(MAX(product_id), 0) + 1 AS nextPid FROM products');
            const [{ nextVid }] = await query('SELECT COALESCE(MAX(product_variant_id), 0) + 1 AS nextVid FROM product_variants');

            const desc = `<p><strong>${p.name}</strong> mang đến hiệu năng vượt trội, tiết kiệm điện với công nghệ <strong>${p.inverter}</strong>. Thiết kế sang trọng, bảo hành chính hãng ${p.period} tháng tận nhà.</p>`;

            await query(
                `INSERT INTO products (product_id, category_id, supplier_id, product_name, product_avt_img, product_rate, product_view_count, product_description, product_period, product_is_display)
                 VALUES (?, ?, ?, ?, 'default.png', ?, 100, ?, ?, 1)`,
                [nextPid, p.category_id, p.supplier_id, p.name, p.rate, desc, p.period]
            );

            await query(
                `INSERT INTO product_variants (product_variant_id, product_id, product_variant_name, product_variant_price, product_variant_available, product_variant_is_bestseller, product_variant_added_date, product_variant_is_display)
                 VALUES (?, ?, ?, ?, ?, 1, CURDATE(), 1)`,
                [nextVid, nextPid, p.variant, p.price, p.stock]
            );

            const specs = [
                ['Công suất', p.power],
                ['Khối lượng / Dung tích', p.capacity],
                ['Công nghệ Inverter', p.inverter],
                ['Xuất xứ', p.origin],
                ['Thời gian bảo hành', `${p.period} tháng`],
            ];
            for (const [k, v] of specs) {
                const [{ nextDid }] = await query('SELECT COALESCE(MAX(product_detail_id), 0) + 1 AS nextDid FROM product_details');
                await query(
                    'INSERT INTO product_details (product_detail_id, product_id, product_detail_name, product_detail_value) VALUES (?, ?, ?, ?)',
                    [nextDid, nextPid, k, v]
                );
            }
            insertedCount++;
        }

        console.log(`Hoàn tất seed! Đã thêm mới ${insertedCount} sản phẩm (tổng dataset: ${SEED_PRODUCTS.length} sản phẩm).`);
    } catch (err) {
        console.error('Lỗi seed dữ liệu:', err);
        process.exitCode = 1;
    } finally {
        db.end();
    }
}

if (require.main === module) {
    runSeed();
}

module.exports = { SEED_USERS, SEED_PRODUCTS, runSeed };
