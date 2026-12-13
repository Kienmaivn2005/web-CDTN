const db = require('../../config/db/connect')
const bcrypt = require('bcryptjs')
const util = require('node:util')
const query = util.promisify(db.query).bind(db)

const auth = function () { }

auth.registerPost = async (req, callback) => {
    const user_login_name = String(req.body.user_login_name || '').trim()
    const user_phone = String(req.body.user_phone || '').trim()
    const user_password = String(req.body.user_password || '')
    if (!user_login_name || user_login_name.length > 100 ||
        !/^0\d{9}$/.test(user_phone) || user_password.length < 8 || user_password.length > 128 ||
        Buffer.byteLength(user_password, 'utf8') > 72) {
        return callback(null, 0, 0)
    }

    try {
        const existing = await query('SELECT user_id FROM users WHERE user_phone = ?', [user_phone])
        if (existing.length) return callback(null, 1, 0)

        const hashedPassword = await bcrypt.hash(user_password, 10)
        const insertRes = await query(
            `INSERT INTO users
                (user_login_name, user_phone, user_name, user_password, user_register_date, user_active)
             VALUES (?, ?, ?, ?, CURRENT_DATE, 1)`,
            [user_phone, user_phone, user_login_name, hashedPassword]
        )
        const newUserId = Number(insertRes && insertRes.insertId)
        if (newUserId) {
            const existingCust = await query('SELECT customer_id FROM customers WHERE user_id = ? LIMIT 1', [newUserId])
            if (!existingCust.length) {
                const nextRows = await query('SELECT COALESCE(MAX(customer_id), 0) + 1 AS nextCid FROM customers')
                const nextCid = Number(nextRows[0] && nextRows[0].nextCid) || 1
                await query('INSERT INTO customers (customer_id, user_id) VALUES (?, ?)', [nextCid, newUserId])
            }
        }
        return callback(null, 0, 1)
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return callback(null, 1, 0)
        return callback(error, 0, 0)
    }
}

auth.loginPost = async (req, callback) => {
    const user_phone = String(req.body.phoneNumber || '').trim()
    const user_password = String(req.body.password || '')
    if (user_password.length > 128 || Buffer.byteLength(user_password, 'utf8') > 72) {
        return callback(null, 0, 1, 0, 0)
    }
    try {
        const result = await query(
            'SELECT user_id, user_password, user_active FROM users WHERE user_phone = ?',
            [user_phone]
        )
        if (!result.length || Number(result[0].user_active) !== 1) {
            return callback(null, 1, 0, 0, 0)
        }
        if (!await bcrypt.compare(user_password, result[0].user_password)) {
            return callback(null, 0, 1, 0, 0)
        }
        return callback(null, 0, 0, 1, result[0].user_id)
    } catch (error) {
        return callback(error, 0, 0, 0, 0)
    }
}

auth.findNumberPhone = async (req, callback) => {
    try {
        const result = await query(
            'SELECT user_id FROM users WHERE user_phone = ? AND user_active = 1',
            [String(req.body.user_phone || '').trim()]
        )
        if (!result.length) return callback(null, 1, 0, 0)
        return callback(null, 0, 1, result[0].user_id)
    } catch (error) {
        return callback(error, 0, 0, 0)
    }
}

auth.getPasswordResetUser = async (phone) => {
    const rows = await query(
        'SELECT user_id, user_name, user_email FROM users WHERE user_phone = ? AND user_active = 1',
        [phone]
    )
    return rows[0] || null
}

auth.getUserPassword = async (user_id) => {
    const rows = await query(
        'SELECT user_id, user_password FROM users WHERE user_id = ? AND user_active = 1',
        [user_id]
    )
    return rows[0] || null
}

auth.checkPhone = (phone, callback) => {
    db.query('SELECT * FROM users WHERE user_phone = ?', [phone], (err, result) => {
        callback(err, result)
    })
}

auth.checkOldPassword = async (user_old_password, user_password, callback) => {
    try {
        const matches = await bcrypt.compare(user_old_password, user_password)
        callback(null, matches)
    } catch (error) {
        callback(error, false)
    }
}

auth.resetPassword = async (user_id, password, expectedHash, callback) => {
    try {
        const hashedPass = await bcrypt.hash(password, 10)
        db.query(
            'UPDATE users SET user_password = ? WHERE user_id = ? AND user_active = 1 AND user_password = ?',
            [hashedPass, user_id, expectedHash],
            callback
        )
    } catch (error) {
        callback(error)
    }
}

module.exports = auth