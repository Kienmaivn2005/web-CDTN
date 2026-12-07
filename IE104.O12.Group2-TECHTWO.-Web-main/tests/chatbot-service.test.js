const test = require('node:test')
const assert = require('node:assert/strict')
const { getAdvice, isProductRequest } = require('../backend/services/chatbotService')

test('routes shopping requests separately from general questions and understands follow-ups', () => {
    assert.equal(isProductRequest([
        { role: 'user', content: 'I need a laptop for programming.' },
    ]), true)
    assert.equal(isProductRequest([
        { role: 'user', content: 'Mình cần một chiếc điện thoại.' },
    ]), true)
    assert.equal(isProductRequest([
        { role: 'user', content: 'Tư vấn laptop cho sinh viên.' },
        { role: 'assistant', content: 'Có một số lựa chọn.' },
        { role: 'user', content: 'Máy nào có RAM tốt hơn?' },
    ]), true)
    assert.equal(isProductRequest([
        { role: 'user', content: 'Tôi muốn tìm hiểu về vũ trụ.' },
    ]), false)
    assert.equal(isProductRequest([
        { role: 'user', content: 'Địa chỉ TECHTWO ở đâu?' },
    ]), false)
})

test('answers store questions locally and is transparent when general AI is not configured', async () => {
    const previousKey = process.env.GEMINI_API_KEY
    const previousFetch = global.fetch
    delete process.env.GEMINI_API_KEY
    global.fetch = async () => {
        throw new Error('Local answers should not call Gemini.')
    }

    try {
        const storeAnswer = await getAdvice(
            [{ role: 'user', content: 'Địa chỉ TECHTWO ở đâu?' }]
        )
        assert.match(storeAnswer.reply, /Phường Ea Kao/)
        assert.deepEqual(storeAnswer.recommendations, [])

        const generalAnswer = await getAdvice(
            [{ role: 'user', content: 'Vì sao bầu trời có màu xanh?' }]
        )
        assert.match(generalAnswer.reply, /GEMINI_API_KEY/)
        assert.deepEqual(generalAnswer.sources, [])
    } finally {
        global.fetch = previousFetch
        if (previousKey === undefined)
            delete process.env.GEMINI_API_KEY
        else
            process.env.GEMINI_API_KEY = previousKey
    }
})

test('uses Google Search for general questions and returns only secure grounded sources', async () => {
    const previousKey = process.env.GEMINI_API_KEY
    const previousModel = process.env.GEMINI_MODEL
    const previousFetch = global.fetch
    process.env.GEMINI_API_KEY = 'test-key'
    process.env.GEMINI_MODEL = 'test-model'

    global.fetch = async (url, options) => {
        assert.match(url, /test-model:generateContent$/)
        const body = JSON.parse(options.body)
        assert.deepEqual(body.tools, [{ google_search: {} }])
        assert.equal(body.generationConfig.maxOutputTokens, 900)
        return new Response(JSON.stringify({
            candidates: [{
                content: { parts: [{ text: 'Đây là câu trả lời có kiểm chứng.' }] },
                groundingMetadata: {
                    groundingChunks: [
                        { web: { uri: 'https://example.com/fact', title: 'Nguồn tin' } },
                        { web: { uri: 'javascript:alert(1)', title: 'Không an toàn' } },
                        { web: { uri: 'https://example.com/fact', title: 'Trùng lặp' } },
                    ],
                },
            }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }

    try {
        const result = await getAdvice([
            { role: 'user', content: 'Vì sao bầu trời có màu xanh?' },
        ])

        assert.equal(result.reply, 'Đây là câu trả lời có kiểm chứng.')
        assert.deepEqual(result.recommendations, [])
        assert.deepEqual(result.sources, [{
            title: 'Nguồn tin',
            url: 'https://example.com/fact',
        }])
    } finally {
        global.fetch = previousFetch
        if (previousKey === undefined)
            delete process.env.GEMINI_API_KEY
        else
            process.env.GEMINI_API_KEY = previousKey
        if (previousModel === undefined)
            delete process.env.GEMINI_MODEL
        else
            process.env.GEMINI_MODEL = previousModel
    }
})

test('provides local recommendations when Gemini is not configured', async () => {
    const previousKey = process.env.GEMINI_API_KEY
    const previousFetch = global.fetch
    delete process.env.GEMINI_API_KEY
    global.fetch = async () => {
        throw new Error('Local advice should not call Gemini.')
    }

    const candidates = [
        {
            variantId: 1,
            name: 'Laptop A',
            priceVnd: 13000000,
            fitsBudget: true,
            rating: 4.5,
            details: [
                { name: 'CPU', value: 'Intel Core i5' },
                { name: 'RAM', value: '16 GB' },
                { name: 'Ổ cứng', value: '512 GB SSD' },
                { name: 'Card màn hình', value: 'NVIDIA RTX 3050' },
            ],
        },
        {
            variantId: 2,
            name: 'Laptop B',
            priceVnd: 10000000,
            fitsBudget: true,
            rating: 4.5,
            details: [
                { name: 'CPU', value: 'Intel Core i3' },
                { name: 'RAM', value: '8 GB' },
                { name: 'Ổ cứng', value: '256 GB SSD' },
                { name: 'Card màn hình', value: 'Card tích hợp Intel UHD' },
            ],
        },
    ]

    try {
        const result = await getAdvice(
            [{ role: 'user', content: 'I need a laptop for programming and occasional gaming.' }],
            { budgetVnd: 15000000, categoryName: 'Laptop, Máy tính', candidates }
        )

        assert.deepEqual(result.recommendations.map(item => item.product.variantId), [1, 2])
        assert.match(result.reply, /CPU, RAM/)
        assert.match(result.recommendations[1].cons.join(' '), /Đồ họa tích hợp/)
    } finally {
        global.fetch = previousFetch
        if (previousKey === undefined)
            delete process.env.GEMINI_API_KEY
        else
            process.env.GEMINI_API_KEY = previousKey
    }
})

test('falls back to catalog advice when Gemini is unavailable', async () => {
    const previousKey = process.env.GEMINI_API_KEY
    const previousFetch = global.fetch
    process.env.GEMINI_API_KEY = 'test-key'
    global.fetch = async () => {
        throw new TypeError('Network unavailable')
    }

    try {
        const result = await getAdvice(
            [{ role: 'user', content: 'Tư vấn laptop' }],
            {
                budgetVnd: null,
                categoryName: 'Laptop',
                candidates: [{
                    variantId: 1,
                    name: 'Laptop A',
                    priceVnd: 10000000,
                    fitsBudget: true,
                    details: [{ name: 'RAM', value: '8 GB' }],
                }],
            }
        )

        assert.match(result.reply, /Gemini chưa phản hồi/)
        assert.equal(result.recommendations.length, 1)
    } finally {
        global.fetch = previousFetch
        if (previousKey === undefined)
            delete process.env.GEMINI_API_KEY
        else
            process.env.GEMINI_API_KEY = previousKey
    }
})

test('uses the latest usage needs when the customer changes their mind', async () => {
    const previousKey = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY

    try {
        const result = await getAdvice(
            [
                { role: 'user', content: 'I need a laptop for programming and gaming.' },
                { role: 'assistant', content: 'Here are some choices.' },
                { role: 'user', content: 'Không cần chơi game nữa, chỉ học lập trình web.' },
            ],
            {
                budgetVnd: null,
                categoryName: 'Laptop',
                candidates: [{
                    variantId: 1,
                    name: 'Laptop A',
                    priceVnd: 10000000,
                    fitsBudget: true,
                    details: [
                        { name: 'RAM', value: '8 GB' },
                        { name: 'Card màn hình', value: 'Card tích hợp Intel UHD' },
                    ],
                }],
            }
        )

        assert.match(result.reply, /học tập, lập trình/)
        assert.doesNotMatch(result.reply, /phần đồ họa/)
        assert.equal(result.recommendations[0].cons.some(item => item.includes('Đồ họa tích hợp')), false)
    } finally {
        if (previousKey === undefined)
            delete process.env.GEMINI_API_KEY
        else
            process.env.GEMINI_API_KEY = previousKey
    }
})

test('uses Gemini server-side and only returns products present in the catalog', async () => {
    const previousKey = process.env.GEMINI_API_KEY
    const previousModel = process.env.GEMINI_MODEL
    const previousFetch = global.fetch
    process.env.GEMINI_API_KEY = 'test-key'
    process.env.GEMINI_MODEL = 'test-model'

    const candidates = [1, 2, 3].map(variantId => ({
        variantId,
        fitsBudget: true,
        priceVnd: variantId * 1000000,
    }))
    const modelOutput = {
        reply: 'Ba lựa chọn phù hợp.',
        recommendations: [1, 2, 3, 999].map(variantId => ({
            variantId,
            reason: 'Phù hợp nhu cầu.',
            pros: ['Trong ngân sách.'],
            cons: ['Cân nhắc nhu cầu thực tế.'],
        })),
    }

    global.fetch = async (url, options) => {
        assert.match(url, /test-model:generateContent$/)
        assert.equal(options.headers['x-goog-api-key'], 'test-key')
        return new Response(JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(modelOutput) }] } }],
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }

    try {
        const result = await getAdvice(
            [{ role: 'user', content: 'Tư vấn sản phẩm trong ngân sách.' }],
            { budgetVnd: 4000000, categoryName: null, candidates }
        )

        assert.deepEqual(result.recommendations.map(item => item.product.variantId), [1, 2, 3])
        assert.equal(result.recommendations[0].product.priceVnd, 1000000)
    } finally {
        global.fetch = previousFetch
        if (previousKey === undefined)
            delete process.env.GEMINI_API_KEY
        else
            process.env.GEMINI_API_KEY = previousKey
        if (previousModel === undefined)
            delete process.env.GEMINI_MODEL
        else
            process.env.GEMINI_MODEL = previousModel
    }
})
