const crypto = require('node:crypto')
const auth = require('../../models/customer/auth.model')
const jwt = require('jsonwebtoken')
const index = require('../../models/customer/index.model')

const authController = {}

const isSecureCookie = () => Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production')
const passwordByteLength = (password) => Buffer.byteLength(password, 'utf8')
const resetCookieOptions = {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 10 * 60 * 1000,
}

function sessionCookieOptions() {
    const configuredDays = Number(process.env.JWT_COOKIE_EXPIRES)
    const days = Number.isFinite(configuredDays) && configuredDays >= 1 && configuredDays <= 365
        ? configuredDays
        : 7
    return {
        httpOnly: true,
        secure: isSecureCookie(),
        sameSite: 'lax',
        path: '/',
        expires: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
    }
}

function hashValue(value) {
    return crypto.createHmac('sha256', process.env.JWT_SECRET).update(value).digest('hex')
}

function matchesHash(left, right) {
    if (typeof left !== 'string' || typeof right !== 'string') return false
    const leftBuffer = Buffer.from(left, 'hex')
    const rightBuffer = Buffer.from(right, 'hex')
    return leftBuffer.length === rightBuffer.length &&
        leftBuffer.length > 0 &&
        crypto.timingSafeEqual(leftBuffer, rightBuffer)
}

function passwordFingerprint(passwordHash) {
    return crypto.createHmac('sha256', process.env.JWT_SECRET).update(passwordHash).digest('hex')
}

function getSignedCookie(req, name, purpose) {
    try {
        const payload = jwt.verify(req.cookies && req.cookies[name], process.env.JWT_SECRET, {
            algorithms: ['HS256'],
        })
        return payload && payload.purpose === purpose ? payload : null
    } catch (error) {
        return null
    }
}

async function sendPasswordResetCode(req, res) {
    const emailApiKey = (process.env.RESEND_API_KEY || '').trim()
    const sender = (process.env.PASSWORD_RESET_EMAIL_FROM || '').trim()
    if (!emailApiKey || !sender) {
        return res.status(503).json({
            status: 'error',
            error: 'Chức năng đặt lại mật khẩu chưa được cấu hình dịch vụ gửi email.',
        })
    }

    const phone = String(req.body.user_phone || '').trim()
    if (!/^0\d{9}$/.test(phone)) {
        return res.status(400).json({ status: 'error', error: 'Số điện thoại không hợp lệ.' })
    }

    try {
        const user = await auth.getPasswordResetUser(phone)
        if (user && user.user_email) {
            const code = String(crypto.randomInt(100000, 1000000))
            const response = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${emailApiKey}`,
                    'Content-Type': 'application/json',
                },
                signal: AbortSignal.timeout(10000),
                body: JSON.stringify({
                    from: sender,
                    to: [user.user_email],
                    subject: 'Mã xác minh đặt lại mật khẩu TECHTWO',
                    text: `Mã xác minh của bạn là ${code}. Mã có hiệu lực trong 10 phút. Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.`,
                }),
            })
            if (!response.ok) {
                console.error('Password reset email delivery failed:', response.status)
                return res.status(502).json({
                    status: 'error',
                    error: 'Không thể gửi mã xác minh. Vui lòng thử lại sau.',
                })
            }

            const challenge = jwt.sign({
                id: user.user_id,
                otpHash: hashValue(code),
                purpose: 'password_reset_otp',
            }, process.env.JWT_SECRET, { expiresIn: '10m' })
            res.cookie('passwordResetOtp', challenge, resetCookieOptions)
        }

        return res.status(200).json({
            status: 'success',
            message: 'Nếu số điện thoại hợp lệ và đã đăng ký email, mã xác minh sẽ được gửi đến email đó.',
        })
    } catch (error) {
        console.error('Password reset request failed:', error)
        return res.status(500).json({ status: 'error', error: 'Không thể xử lý yêu cầu lúc này.' })
    }
}

authController.register = (req, res) => res.render('./pages/auth/register')

authController.submitRegister = (req, res) => {
    auth.registerPost(req, (error, duplicatePhone, success) => {
        if (error) {
            console.error('Registration failed:', error)
            return res.status(500).json({ status: 'error', error: 'Không thể tạo tài khoản lúc này.' })
        }
        if (duplicatePhone) {
            return res.status(409).json({ status: 'error', error: 'Số điện thoại đã được sử dụng' })
        }
        if (success) {
            return res.status(201).json({ status: 'success', success: 'Register successfully' })
        }
        return res.status(400).json({ status: 'error', error: 'Thông tin đăng ký không hợp lệ.' })
    })
}

authController.login = (req, res) => res.render('./pages/auth/login')

authController.submitLogin = (req, res) => {
    auth.loginPost(req, (error, nonePhoneNumber, notMatchPassword, success, id) => {
        if (error) {
            console.error('Login failed:', error)
            return res.status(500).json({ status: 'error', error: 'Không thể đăng nhập lúc này.' })
        }
        if (nonePhoneNumber) {
            return res.status(401).json({ status: 'error', error: 'Số điện thoại hoặc mật khẩu không chính xác.' })
        }
        if (notMatchPassword) {
            return res.status(401).json({ status: 'error2', error: 'Số điện thoại hoặc mật khẩu không chính xác.' })
        }
        if (!success) {
            return res.status(401).json({ status: 'error', error: 'Đăng nhập không thành công.' })
        }

        const token = jwt.sign({ id }, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRES || '7d',
        })
        res.cookie('userSave', token, sessionCookieOptions())
        return res.status(200).json({ status: 'success', success: 'Bạn đã đăng nhập thành công' })
    })
}

authController.logout = (req, res) => {
    res.clearCookie('userSave', { path: '/' })
    return res.status(200).redirect('/')
}

authController.forgotPassword = async (req, res) => {
    const [headerUser, header] = await Promise.all([
        index.header_user(req),
        index.header(req),
    ])
    return res.render('./pages/auth/forgot', {
        header,
        user: headerUser,
        title: 'Quên mật khẩu',
    })
}

authController.findUser = sendPasswordResetCode
authController.forgotPasswordPost = sendPasswordResetCode
authController.resendPasswordResetCode = sendPasswordResetCode

authController.verifyPasswordResetOtp = async (req, res) => {
    const challenge = getSignedCookie(req, 'passwordResetOtp', 'password_reset_otp')
    const code = String(req.body.otp || '').trim()
    if (!challenge || !/^\d{6}$/.test(code) || !matchesHash(hashValue(code), challenge.otpHash)) {
        return res.status(400).json({ status: 'error', error: 'Mã xác minh không hợp lệ hoặc đã hết hạn.' })
    }

    try {
        const user = await auth.getUserPassword(Number(challenge.id))
        if (!user) {
            return res.status(400).json({ status: 'error', error: 'Mã xác minh không hợp lệ hoặc đã hết hạn.' })
        }
        const proof = jwt.sign({
            id: user.user_id,
            fingerprint: passwordFingerprint(user.user_password),
            purpose: 'password_reset_verified',
        }, process.env.JWT_SECRET, { expiresIn: '10m' })
        res.clearCookie('passwordResetOtp', { path: '/' })
        res.cookie('passwordResetProof', proof, resetCookieOptions)
        return res.status(200).json({ status: 'success' })
    } catch (error) {
        console.error('Password reset verification failed:', error)
        return res.status(500).json({ status: 'error', error: 'Không thể xác minh mã lúc này.' })
    }
}

authController.resetPassword = async (req, res) => {
    const proof = getSignedCookie(req, 'passwordResetProof', 'password_reset_verified')
    const password = String(req.body.user_password || '')
    if (!proof) {
        return res.status(401).json({ status: 'error', error: 'Vui lòng xác minh mã trước khi đặt lại mật khẩu.' })
    }
    if (password.length < 8 || password.length > 128 || passwordByteLength(password) > 72) {
        return res.status(400).json({ status: 'error', error: 'Mật khẩu phải có từ 8 đến 128 ký tự và tối đa 72 byte.' })
    }

    try {
        const user = await auth.getUserPassword(Number(proof.id))
        if (!user || !matchesHash(passwordFingerprint(user.user_password), proof.fingerprint)) {
            res.clearCookie('passwordResetProof', { path: '/' })
            return res.status(401).json({ status: 'error', error: 'Yêu cầu đặt lại mật khẩu đã hết hạn.' })
        }

        await new Promise((resolve, reject) => {
            auth.resetPassword(user.user_id, password, user.user_password, (error, result) => {
                if (error) return reject(error)
                if (!result || result.affectedRows !== 1) return reject(new Error('Password update did not affect an account'))
                resolve()
            })
        })
        res.clearCookie('passwordResetProof', { path: '/' })
        res.clearCookie('passwordResetOtp', { path: '/' })
        return res.status(200).json({ status: 'success' })
    } catch (error) {
        console.error('Password reset failed:', error)
        return res.status(500).json({ status: 'error', error: 'Không thể đặt lại mật khẩu lúc này.' })
    }
}

authController.changePassPost = async (req, res) => {
    const oldPassword = String(req.body.user_old_password || '')
    const newPassword = String(req.body.user_new_password || '')
    if (newPassword.length < 8 || newPassword.length > 128 || passwordByteLength(newPassword) > 72) {
        return res.status(400).json({
            status: 'error',
            message: 'Mật khẩu mới phải có từ 8 đến 128 ký tự và tối đa 72 byte.',
        })
    }

    try {
        const user = await auth.getUserPassword(req.user.user_id)
        if (!user) return res.status(401).json({ status: 'error' })
        const matches = await new Promise((resolve, reject) => {
            auth.checkOldPassword(oldPassword, user.user_password, (error, result) => {
                if (error) return reject(error)
                resolve(result)
            })
        })
        if (!matches) {
            return res.status(400).json({
                status: 'notMatchOldPassword',
                message: 'Mật khẩu cũ không chính xác!',
            })
        }
        await new Promise((resolve, reject) => {
            auth.resetPassword(user.user_id, newPassword, user.user_password, (error, result) => {
                if (error) return reject(error)
                if (!result || result.affectedRows !== 1) return reject(new Error('Password update did not affect an account'))
                resolve()
            })
        })
        res.clearCookie('userSave', { path: '/' })
        return res.status(200).json({ status: 'success' })
    } catch (error) {
        console.error('Change password failed:', error)
        return res.status(500).json({ status: 'error', message: 'Không thể thay đổi mật khẩu lúc này.' })
    }
}

module.exports = authController
