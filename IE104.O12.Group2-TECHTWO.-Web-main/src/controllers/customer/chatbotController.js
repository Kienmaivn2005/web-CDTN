const chatbotModel = require('../../models/customer/chatbot.model')
const chatbotService = require('../../services/chatbotService')

function getMessages(body) {
    if (!body || !Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12)
        return null

    const messages = []
    for (const message of body.messages) {
        if (!message ||
            !['user', 'assistant'].includes(message.role) ||
            typeof message.content !== 'string' ||
            message.content.trim().length === 0 ||
            message.content.length > 1200) {
            return null
        }

        messages.push({
            role: message.role,
            content: message.content.trim(),
        })
    }

    if (messages[0].role !== 'user' || messages[messages.length - 1].role !== 'user')
        return null

    return messages
}

function toClientRecommendation(recommendation) {
    const product = recommendation.product
    return {
        variantId: product.variantId,
        name: product.name,
        category: product.category,
        variant: product.variant,
        priceVnd: product.priceVnd,
        originalPriceVnd: product.originalPriceVnd,
        discountPercent: product.discountPercent,
        rating: product.rating,
        stockCount: product.available,
        imageUrl: `/imgs/product_image/P${product.productId}/${product.image}`,
        productUrl: `/search/${product.variantId}`,
        specs: product.details,
        reason: recommendation.reason,
        pros: recommendation.pros,
        cons: recommendation.cons,
    }
}

const chatbotController = {}

chatbotController.chat = async (req, res) => {
    const messages = getMessages(req.body)
    if (!messages) {
        return res.status(400).json({
            error: 'Tin nhắn không hợp lệ. Hãy gửi tối đa 12 lượt hội thoại, mỗi tin nhắn tối đa 1.200 ký tự.',
        })
    }

    try {
        const catalog = await chatbotModel.findProducts(messages)

        if (!catalog.candidates.length) {
            return res.json({
                reply: 'Hiện website chưa có sản phẩm còn hàng phù hợp trong danh mục này. Bạn muốn đổi loại sản phẩm hoặc điều chỉnh nhu cầu không?',
                recommendations: [],
            })
        }

        if (catalog.budgetVnd && !catalog.candidates.some(product => product.fitsBudget)) {
            return res.json({
                reply: `Mình chưa tìm thấy sản phẩm phù hợp trong ngân sách ${catalog.budgetVnd.toLocaleString('vi-VN')}đ${catalog.categoryName ? ` thuộc danh mục ${catalog.categoryName}` : ''}. Bạn muốn tăng ngân sách hay nới điều kiện tìm kiếm?`,
                recommendations: [],
            })
        }

        const advice = await chatbotService.getAdvice(messages, catalog)
        return res.json({
            reply: advice.reply,
            recommendations: advice.recommendations.map(toClientRecommendation),
        })
    } catch (error) {
        console.error('Chatbot request failed:', error.message)
        const statusCode = error.statusCode || (error.name === 'AbortError' ? 504 : 500)
        const errorMessage = statusCode === 504
            ? 'Chatbot phản hồi quá lâu. Vui lòng thử lại.'
            : statusCode === 502
                ? 'Dịch vụ AI đang gặp sự cố. Vui lòng thử lại sau.'
                : 'Không thể tư vấn lúc này. Vui lòng thử lại sau.'

        return res.status(statusCode).json({ error: errorMessage })
    }
}

module.exports = chatbotController
