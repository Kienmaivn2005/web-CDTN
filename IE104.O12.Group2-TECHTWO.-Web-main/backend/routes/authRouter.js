const express = require('express')
const router = express.Router()

// import controller
const authController = require('../controllers/customer/authController.js')

// import middleware
const middleware = require('../middleware/authMiddleware')
const asyncHandler = require('../middleware/asyncHandler')

const attempts = new Map()
function limitAttempts(windowMs, maxAttempts) {
    return (req, res, next) => {
        const now = Date.now()
        const key = `${req.ip}:${req.path}`
        const record = attempts.get(key)
        if (record && now - record.startedAt < windowMs && record.count >= maxAttempts) {
            return res.status(429).json({
                status: 'error',
                error: 'Đã vượt quá số lần thử. Vui lòng đợi rồi thử lại.',
            })
        }
        if (!record || now - record.startedAt >= windowMs) {
            attempts.set(key, { startedAt: now, count: 1 })
        } else {
            record.count += 1
        }
        if (attempts.size > 2000) {
            for (const [address, entry] of attempts) {
                if (now - entry.startedAt >= windowMs) attempts.delete(address)
            }
        }
        return next()
    }
}

router.post('/findUser', limitAttempts(60 * 60 * 1000, 4), asyncHandler(authController.findUser))
router.get('/register', middleware.checkAuth, asyncHandler(authController.register))
router.post('/register', middleware.checkAuth, asyncHandler(authController.submitRegister))
router.get('/login', middleware.checkAuth, asyncHandler(authController.login))
router.post('/login', limitAttempts(15 * 60 * 1000, 10), middleware.checkAuth, asyncHandler(authController.submitLogin))
router.get('/logout', middleware.checkUnAuth, asyncHandler(authController.logout))
router.get('/forgot', asyncHandler(authController.forgotPassword))
router.post('/forgot', limitAttempts(60 * 60 * 1000, 4), asyncHandler(authController.forgotPasswordPost))
router.post('/resend-reset-otp', limitAttempts(60 * 60 * 1000, 4), asyncHandler(authController.resendPasswordResetCode))
router.post('/verify-reset-otp', limitAttempts(10 * 60 * 1000, 10), asyncHandler(authController.verifyPasswordResetOtp))
router.post('/reset', asyncHandler(authController.resetPassword))
// router.get('/resetAuth', authController.resetPasswordAuth)

router.post('/changePass', middleware.isLoggedIn, asyncHandler(authController.changePassPost));

module.exports = router