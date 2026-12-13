const express = require('express');
const router = express.Router();
const apiController = require('../controllers/apiController');
const chatbotController = require('../controllers/customer/chatbotController');
const asyncHandler = require('../middleware/asyncHandler');

// Auth & RBAC
router.post('/auth/register', asyncHandler(apiController.register));
router.post('/auth/login', asyncHandler(apiController.login));
router.get('/auth/me', apiController.requireApiAuth, asyncHandler(apiController.me));

// Categories, Products, Compare, Search & Reviews
router.get('/categories', asyncHandler(apiController.getCategories));
router.get('/products/compare', asyncHandler(apiController.compareProducts));
router.get('/products', asyncHandler(apiController.getProducts));
router.get('/products/:id', asyncHandler(apiController.getProductById));
router.post('/products/:id/reviews', apiController.requireApiAuth, asyncHandler(apiController.createReview));

// Customer Orders & Transactional Checkout
router.get('/orders', apiController.requireApiAuth, asyncHandler(apiController.getOrders));
router.get('/orders/:id', apiController.requireApiAuth, asyncHandler(apiController.getOrderById));
router.post('/orders', apiController.requireApiAuth, asyncHandler(apiController.createOrder));
router.post('/orders/:id/cancel', apiController.requireApiAuth, asyncHandler(apiController.cancelOrder));

// Admin APIs (RBAC role === 'admin')
router.post('/admin/categories', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminCreateCategory));
router.patch('/admin/categories/:id', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminUpdateCategory));
router.delete('/admin/categories/:id', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminDeleteCategory));

router.post('/admin/products', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminCreateProduct));
router.patch('/admin/products/:id', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminUpdateProduct));
router.delete('/admin/products/:id', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminDeleteProduct));

router.get('/admin/orders', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminGetOrders));
router.patch('/admin/orders/:id/status', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminUpdateOrderStatus));
router.get('/admin/stats', apiController.requireApiAuth, apiController.requireAdminRole, asyncHandler(apiController.adminStats));

// AI Chat alias (with rate limit)
const aiChatBuckets = new Map();
router.post('/ai-chat', (req, res, next) => {
    const now = Date.now();
    const ip = req.ip;
    const bucket = aiChatBuckets.get(ip);
    if (bucket && now - bucket.start < 60 * 1000) {
        if (bucket.count >= 10) {
            return res.status(429).json({ error: 'Bạn gửi tin nhắn quá nhanh. Vui lòng đợi một phút rồi thử lại.' });
        }
        bucket.count += 1;
    } else {
        aiChatBuckets.set(ip, { start: now, count: 1 });
    }
    return next();
}, asyncHandler(chatbotController.chat));

module.exports = router;
