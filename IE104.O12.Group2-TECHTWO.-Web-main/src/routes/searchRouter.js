const express = require('express')
const router = express.Router();

// import controller
const searchController = require('../controllers/customer/searchController.js')

// import middleware
const authMiddleware = require('../middleware/authMiddleware.js')
const asyncHandler = require('../middleware/asyncHandler')

router.get('/results', authMiddleware.getLoggedIn, asyncHandler(searchController.results))
router.get('/:product_variant_id', authMiddleware.getLoggedIn, asyncHandler(searchController.detail))

module.exports = router