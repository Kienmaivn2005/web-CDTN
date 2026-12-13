const express = require('express')
const router = express.Router()

// import controller
const siteController = require('../controllers/customer/siteController.js')

// import middleware
const authMiddleware = require('../middleware/authMiddleware.js')
const asyncHandler = require('../middleware/asyncHandler')

router.get('/compare', authMiddleware.getLoggedIn, asyncHandler(siteController.compare))
router.get('/category', authMiddleware.getLoggedIn, asyncHandler(siteController.category))
router.get('/about-us', authMiddleware.getLoggedIn, asyncHandler(siteController.aboutUs))
router.get('/policies', authMiddleware.getLoggedIn, asyncHandler(siteController.policies))
router.get('/privacy-policy', authMiddleware.getLoggedIn, asyncHandler(siteController.privacyPolicy))
router.get('/error', authMiddleware.getLoggedIn, asyncHandler(siteController.error))
router.get('/feature_development', asyncHandler(siteController.development))
router.get('/', authMiddleware.getLoggedIn, asyncHandler(siteController.index))

module.exports = router
