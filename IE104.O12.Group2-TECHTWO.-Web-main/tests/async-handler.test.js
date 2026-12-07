const test = require('node:test')
const assert = require('node:assert/strict')
const asyncHandler = require('../backend/middleware/asyncHandler')

test('forwards rejected async handlers to Express error middleware', async () => {
    const expected = new Error('request failed')
    let forwarded

    await asyncHandler(async () => {
        throw expected
    })({}, {}, (error) => {
        forwarded = error
    })

    assert.equal(forwarded, expected)
})

test('forwards synchronous handler errors to Express error middleware', async () => {
    const expected = new Error('request failed')
    let forwarded

    await asyncHandler(() => {
        throw expected
    })({}, {}, (error) => {
        forwarded = error
    })

    assert.equal(forwarded, expected)
})
