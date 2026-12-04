const express = require("express");
const router = express.Router();

// import controller
const orderController = require('../controllers/customer/orderController.js')
const authMiddleware = require('../middleware/authMiddleware.js')
const asyncHandler = require('../middleware/asyncHandler')

router.get('/cart', authMiddleware.isLoggedIn, asyncHandler(orderController.cart))
router.post('/cart/delete', authMiddleware.isLoggedIn, asyncHandler(orderController.deleteCart))
router.post('/addCart', authMiddleware.getLoggedIn, asyncHandler(orderController.addCart))
router.post('/updateCart', authMiddleware.getLoggedIn, asyncHandler(orderController.updateCart))

router.get('/information', authMiddleware.isLoggedIn, asyncHandler(orderController.information))
router.post('/information', authMiddleware.isLoggedIn, asyncHandler(orderController.informationPost))

router.get('/payment', authMiddleware.isLoggedIn, asyncHandler(orderController.payment))
router.get('/payment-status', authMiddleware.isLoggedIn, asyncHandler(orderController.paymentStatus))
router.all('/sepay-webhook', asyncHandler(orderController.sepayWebhook))
router.post('/cancel_order', authMiddleware.isLoggedIn, asyncHandler(orderController.cancelOrder))

module.exports = router;
