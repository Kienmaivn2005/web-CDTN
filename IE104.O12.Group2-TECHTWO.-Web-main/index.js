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
const cookieParser = require('cookie-parser')

// connect to db
const db = require('./src/config/db/connect');
const query = util.promisify(db.query).bind(db)

const cfg = require('./src/config/index')
const route = require('./src/routes/index')

// set view engine
app.set('views', path.join(__dirname, 'src', 'views'));
app.set('view engine', 'ejs');

// use static folder
app.use(express.static(path.join(__dirname, 'src', 'public')))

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
        return res.status(200).json({ ok: true, db: 'connected' })
    })
})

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