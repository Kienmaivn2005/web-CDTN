// Polyfill SlowBuffer for Node 24/25+ compatibility (used by buffer-equal-constant-time in jsonwebtoken)
const bufferMod = require('buffer');
if (!bufferMod.SlowBuffer) {
    bufferMod.SlowBuffer = bufferMod.Buffer;
}

// import lib
const ejs = require('ejs');
const path = require('path')
const express = require('express')
const util = require('util')
const app = express()
const dotdenv = require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'techtwo_default_jwt_secret_key_change_in_prod';
process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';
process.env.JWT_COOKIE_EXPIRES = process.env.JWT_COOKIE_EXPIRES || '7';
const cookieParser = require('cookie-parser')

// connect to db
const db = require('./src/config/db/connect');
const query = util.promisify(db.query).bind(db)

const cfg = require('./src/config/index')
const route = require('./src/routes/index')
const orderController = require('./src/controllers/customer/orderController')

// set view engine
app.set('views', path.join(__dirname, 'src', 'views'));
app.set('view engine', 'ejs');

// use static folder with browser & CDN caching
app.use(express.static(path.join(__dirname, 'src', 'public'), {
    maxAge: '7d',
    etag: true
}))

//parse URL-encoded bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser('secret'))

//app.use('/', require('./routes/index'))

// health check
app.get('/health', (req, res) => {
    db.query('SELECT 1 AS ok', (err) => {
        if (err) {
            return res.status(500).json({
                ok: false,
                error: err.code || err.message,
                message: err.message,
                hasHost: Boolean(process.env.DATABASE_HOST || process.env.DB_HOST),
                port: process.env.DATABASE_PORT || process.env.DB_PORT || '3306',
                hasDb: Boolean(process.env.DATABASE || process.env.DB_NAME)
            })
        }
        if (req.query.detail === '1') {
            db.query('SELECT COUNT(*) AS cnt FROM products', (e1, r1) => {
                db.query('SELECT * FROM view_products_resume LIMIT 1', (e2, r2) => {
                    db.query('SELECT categories.*, COUNT(product_id) AS category_count FROM categories LEFT JOIN products ON products.category_id = categories.category_id AND category_is_display = 1 GROUP by category_id', (e3, r3) => {
                        return res.status(200).json({
                            ok: true,
                            db: 'connected',
                            productsCount: e1 ? (e1.code || e1.message) : r1[0].cnt,
                            viewResume: e2 ? (e2.code || e2.message) : r2.length,
                            catesQuery: e3 ? (e3.code || e3.message) : r3.length
                        })
                    })
                })
            })
            return
        }
        return res.status(200).json({ ok: true, db: 'connected' })
    })
})

// SePay webhook & IPN alias
app.all('/webhook/sepay', orderController.sepayWebhook)

// route init
route(app)

app.use((err, req, res, next) => {
    console.error('Unhandled Express error:', err)
    res.status(500).send(`Server error: ${err.code || err.message}`)
})

if (!process.env.VERCEL) {
    app.listen(cfg.port, () => {
        console.log(`Website is running at http://${cfg.host}:${cfg.port}`)
    })
}

module.exports = app