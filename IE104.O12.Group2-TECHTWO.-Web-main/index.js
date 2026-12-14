// Polyfill SlowBuffer for Node 24/25+ compatibility (used by buffer-equal-constant-time in jsonwebtoken)
const bufferMod = require('buffer');
if (!bufferMod.SlowBuffer) {
    bufferMod.SlowBuffer = bufferMod.Buffer;
}

// import lib
const ejs = require('ejs');
const path = require('path')
const express = require('express')
const crypto = require('node:crypto')
const util = require('util')
const app = express()
app.disable('x-powered-by')
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    if (req.method === 'GET' && !req.cookies?.userSave && !req.cookies?.adminSave) {
        const publicPaths = ['/', '/policies', '/about-us', '/privacy-policy', '/compare']
        if (publicPaths.includes(req.path) || req.path.startsWith('/product/') || req.path.startsWith('/san-pham/') || req.path.startsWith('/search/')) {
            res.setHeader('Vary', 'Cookie')
            res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300')
        }
    }
    next()
})
const dotdenv = require('dotenv').config();
if (process.env.VERCEL) app.set('trust proxy', 1)
if (!process.env.JWT_SECRET) {
    const seed = process.env.DB_PASSWORD || process.env.DATABASE_PASSWORD || 'techtwo_default_secret'
    process.env.JWT_SECRET = crypto.createHash('sha256').update(`${seed}_techtwo_jwt`).digest('hex')
    console.warn('JWT_SECRET is not set; using derived fallback key.')
}
process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';
process.env.JWT_COOKIE_EXPIRES = process.env.JWT_COOKIE_EXPIRES || '7';
const cookieParser = require('cookie-parser')

// connect to db
const db = require('./backend/config/db/connect');
const query = util.promisify(db.query).bind(db)

const cfg = require('./backend/config/index')
const route = require('./backend/routes/index')
const orderController = require('./backend/controllers/customer/orderController')

// set view engine
app.set('views', path.join(__dirname, 'frontend', 'views'));
app.set('view engine', 'ejs');

// use static folder with browser & CDN caching
app.use(express.static(path.join(__dirname, 'frontend', 'public'), {
    maxAge: '7d',
    etag: true
}))

//parse URL-encoded bodies
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '50kb', parameterLimit: 500 }))
app.use(cookieParser(process.env.JWT_SECRET))

//app.use('/', require('./routes/index'))

// health check
app.get('/health', (req, res) => {
    db.query('SELECT 1 AS ok', (err) => {
        if (err) {
            console.error('Health check database query failed:', err)
            return res.status(503).json({ ok: false, db: 'unavailable' })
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
    if (res.headersSent) return next(err)
    const isApi = req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/chatbot')
    if (Number(err.status) >= 400 && Number(err.status) < 500) {
        const message = Number(err.status) === 413 ? 'Request body is too large' : 'Invalid request'
        return res.status(Number(err.status)).json({ status: 'error', message })
    }
    if (!isApi && req.accepts('html')) {
        return res.status(500).render('./pages/site/404-error')
    }
    return res.status(500).json({ status: 'error', message: 'Internal server error' })
})

if (!process.env.VERCEL) {
    app.listen(cfg.port, () => {
        console.log(`Website is running at http://${cfg.host}:${cfg.port}`)
    })
}

module.exports = app