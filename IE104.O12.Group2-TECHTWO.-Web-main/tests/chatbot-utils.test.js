const test = require('node:test')
const assert = require('node:assert/strict')
const {
    findCategoryId,
    getLatestBudget,
    getLatestCategoryId,
    parseBudgetVnd,
} = require('../backend/services/chatbot-utils')

test('parses common Vietnamese budget formats', () => {
    assert.equal(parseBudgetVnd('Tôi có ngân sách 15 triệu đồng'), 15000000)
    assert.equal(parseBudgetVnd('Tôi có ngân sách 15 triệu, cần mua laptop'), 15000000)
    assert.equal(parseBudgetVnd('Tầm 15,5tr'), 15500000)
    assert.equal(parseBudgetVnd('Khoảng 15.000.000đ'), 15000000)
    assert.equal(parseBudgetVnd('Ngân sách 500k'), 500000)
})

test('returns null when the user has not supplied a budget', () => {
    assert.equal(parseBudgetVnd('Tư vấn laptop học lập trình'), null)
})

test('uses the latest budget and category when the customer refines the request', () => {
    const messages = [
        'Tư vấn laptop dưới 15 triệu',
        'Đổi sang điện thoại, ngân sách 10 triệu',
    ]
    const categories = [
        { category_id: 4, category_name: 'Điện thoại' },
        { category_id: 5, category_name: 'Laptop, Máy tính' },
    ]

    assert.equal(getLatestBudget(messages), 10000000)
    assert.equal(getLatestCategoryId(messages, categories), 4)
})

test('applies explicit relative budget increases and decreases to the current budget', () => {
    assert.equal(getLatestBudget(['Ngân sách 15 triệu', 'Tăng thêm 2 triệu']), 17000000)
    assert.equal(getLatestBudget(['Ngân sách 15 triệu', 'Giảm thêm 3 triệu']), 12000000)
    assert.equal(getLatestBudget(['Ngân sách 15 triệu', 'Tăng ngân sách lên 18 triệu']), 18000000)
})

test('detects laptop and tablet categories without confusing them', () => {
    const categories = [
        { category_id: 5, category_name: 'Laptop, Máy tính' },
        { category_id: 6, category_name: 'Tablet, Máy tính bảng' },
    ]

    assert.equal(findCategoryId('Mình cần laptop học IT', categories), 5)
    assert.equal(findCategoryId('Mình cần máy tính bảng', categories), 6)
})
