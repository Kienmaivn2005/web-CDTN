const jwt = require('jsonwebtoken')

const authAdmin = require('../../models/admin/authAdmin.model')
class adminController {
    // [GET] admin/login
    getLogin(req, res) {
        res.status(200).render('admin/pages/login_admin')
    }

    // [POST] admin/login
    postLogin(req, res) {
        authAdmin.loginPost(req, function (err, noneAdmin, NotMatchPassword, success, id) {
            if (err) {
                console.error('Admin login failed:', err)
                return res.status(500).json({ status: 'error', error: 'Không thể đăng nhập lúc này.' })
            }
            if (noneAdmin) {
                return res.status(401).json({
                    status: 'error',
                    error: 'Tên đăng nhập hoặc mật khẩu không chính xác.'
                })
            }

            if (NotMatchPassword) {
                return res.status(401).json({
                    status: 'error2',
                    error: 'Tên đăng nhập hoặc mật khẩu không chính xác.'
                })
            }

            if (success && process.env.JWT_SECRET) {
                const token = jwt.sign({
                    id
                }, process.env.JWT_SECRET, {
                    expiresIn: process.env.JWT_EXPIRES || '7d'
                });

                const days = Number(process.env.JWT_COOKIE_EXPIRES) || 7
                const cookieOptions = {
                    expires: new Date(
                        Date.now() + days * 24 * 60 * 60 * 1000
                    ),
                    httpOnly: true,
                    secure: Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production'),
                    sameSite: 'lax',
                    path: '/'
                }
                res.cookie('adminSave', token, cookieOptions)
                return res.status(200).json({
                    status: 'success',
                    success: 'Bạn đã đăng nhập thành công'
                })
            }
            return res.status(500).json({ status: 'error', error: 'Phiên đăng nhập chưa được cấu hình.' })
        })
    }

    getLogout = (req, res) => {
        res.clearCookie('adminSave', { path: '/' })
        return res.status(200).redirect('/admin/login')
    }

}

module.exports = new adminController()