const express = require('express')
const router = express.Router();

// import controller
const authAdminController = require('../controllers/admin/authAdminController.js')
const dashboardAdminController = require('../controllers/admin/dashboardAdminController.js')
const cateAdminController = require('../controllers/admin/cateAdminController.js')
const orderAdminController = require('../controllers/admin/orderAdminController.js')

// import middleware
const adminMiddleware = require('../middleware/adminMiddleware.js')
const asyncHandler = require('../middleware/asyncHandler')

const loginAttempts = new Map()
const limitAdminLoginAttempts = (req, res, next) => {
    const now = Date.now()
    const key = req.ip
    const record = loginAttempts.get(key)
    if (record && now - record.startedAt < 15 * 60 * 1000 && record.count >= 10) {
        return res.status(429).json({
            status: 'error',
            error: 'Đã vượt quá số lần đăng nhập. Vui lòng thử lại sau.',
        })
    }
    if (!record || now - record.startedAt >= 15 * 60 * 1000) {
        loginAttempts.set(key, { startedAt: now, count: 1 })
    } else {
        record.count += 1
    }
    return next()
}

// admin auth
router.get('/login', adminMiddleware.checkAuth, asyncHandler(authAdminController.getLogin))
router.post('/login', limitAdminLoginAttempts, adminMiddleware.checkAuth, asyncHandler(authAdminController.postLogin))
router.get('/logout', adminMiddleware.checkUnAuth, asyncHandler(authAdminController.getLogout))

// admin dashboard
router.get('/dashboard', adminMiddleware.isLoggedIn, asyncHandler(dashboardAdminController.getDashboard))
router.get('/dashboard/getChart', adminMiddleware.isLoggedIn, asyncHandler(dashboardAdminController.getChart))
router.get('/', adminMiddleware.isLoggedIn, asyncHandler(dashboardAdminController.getDashboard))

// admin cate management
router.get('/categories_admin/add', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.addCategories))
router.post('/categories_admin/add', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.postAddCategory))
router.post('/categories_admin/delete/:id', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.deleteCategory))
router.get('/categories_admin', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.getCategories))

// admin product management
router.get('/products_admin/add', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.addProducts))
router.post('/products_admin/add', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.postAddProduct))
router.post('/products_admin/delete/:id', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.deleteProduct))
router.get('/products_admin', adminMiddleware.isLoggedIn, asyncHandler(cateAdminController.getProducts))

// admin order management
router.get('/orders_admin', adminMiddleware.isLoggedIn, asyncHandler(orderAdminController.getOrders))
router.post('/orders_admin/update-status', adminMiddleware.isLoggedIn, asyncHandler(orderAdminController.updateOrderStatus))

module.exports = router