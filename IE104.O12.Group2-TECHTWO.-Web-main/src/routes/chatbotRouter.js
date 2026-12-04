const express = require('express')
const router = express.Router()
const chatbotController = require('../controllers/customer/chatbotController')
const asyncHandler = require('../middleware/asyncHandler')

const requestWindowMs = 60 * 1000
const maxRequestsPerWindow = 10
const requestsByIp = new Map()

router.post('/chat', (req, res, next) => {
    const now = Date.now()
    const ip = req.ip
    const bucket = requestsByIp.get(ip)

    if (bucket && now - bucket.start < requestWindowMs) {
        if (bucket.count >= maxRequestsPerWindow) {
            return res.status(429).json({
                error: 'Bạn gửi tin nhắn quá nhanh. Vui lòng đợi một phút rồi thử lại.',
            })
        }
        bucket.count += 1
    } else {
        requestsByIp.set(ip, { start: now, count: 1 })
    }

    if (requestsByIp.size > 2000) {
        for (const [address, entry] of requestsByIp) {
            if (now - entry.start >= requestWindowMs)
                requestsByIp.delete(address)
        }
    }

    next()
}, asyncHandler(chatbotController.chat))

module.exports = router
