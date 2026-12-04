const db = require('../../config/db/connect')
const bcrypt = require('bcryptjs')
const util = require('node:util')
const query = util.promisify(db.query).bind(db)


const authAdmin = function () { }

authAdmin.loginPost = async (req, callback) => {
    const login = String(req.body.adminLogin || '').trim()
    const password = String(req.body.password || '')
    try {
        const result = await query(
            'SELECT admin_id, admin_password FROM admin WHERE admin_login_name = ? AND admin_active = 1',
            [login]
        )
        if (!result.length) return callback(null, 1, 0, 0, 0)
        if (!await bcrypt.compare(password, result[0].admin_password)) {
            return callback(null, 0, 1, 0, 0)
        }
        return callback(null, 0, 0, 1, result[0].admin_id)
    } catch (error) {
        return callback(error, 0, 0, 0, 0)
    }
}

module.exports = authAdmin