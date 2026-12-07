const express = require('express')
const router = express.Router()

// import controller
const accountController = require('../controllers/customer/accountController')
const authMiddleware = require('../middleware/authMiddleware.js')
const asyncHandler = require('../middleware/asyncHandler')

router.get('/information', authMiddleware.isLoggedIn, asyncHandler(accountController.information))
router.get('/edit-information', authMiddleware.isLoggedIn, asyncHandler(accountController.getEditInformation))
router.post('/edit-information', authMiddleware.isLoggedIn, asyncHandler(accountController.editInformation))
router.get('/purchase', authMiddleware.isLoggedIn, asyncHandler(accountController.purchaseHistory))
router.get('/purchase/:order_id', authMiddleware.isLoggedIn, asyncHandler(accountController.purchaseDetail))
router.get('/feedback', authMiddleware.isLoggedIn, asyncHandler(accountController.feedback))
router.post('/feedback', authMiddleware.isLoggedIn, asyncHandler(accountController.sendFeedback))
router.get('/warranty-claim', authMiddleware.isLoggedIn, asyncHandler(accountController.warrantyClaim))
router.get('/mobile-account', authMiddleware.isLoggedIn, asyncHandler(accountController.mobileAccount))
router.get('/changePassword', authMiddleware.isLoggedIn, asyncHandler(accountController.changePassword))

module.exports = router