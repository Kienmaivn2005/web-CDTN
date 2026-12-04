const express = require('express')
const router = express.Router()

// import controller
const notificationController = require('../controllers/customer/notificationController')

// import middleware
const authMiddleware = require('../middleware/authMiddleware.js')
const asyncHandler = require('../middleware/asyncHandler')

router.get('/order', authMiddleware.isLoggedIn, asyncHandler(notificationController.order))
router.get('/promotion', authMiddleware.isLoggedIn, asyncHandler(notificationController.promotion))

router.post('/read-noti', authMiddleware.isLoggedIn, asyncHandler(notificationController.readNotification))
router.post('/read-all', authMiddleware.isLoggedIn, asyncHandler(notificationController.readAllNotifications))

module.exports = router