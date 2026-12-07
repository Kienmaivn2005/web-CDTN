const test = require('node:test')
const assert = require('node:assert/strict')

process.env.NODE_ENV = 'test'
const order = require('../backend/models/customer/order.model')

test('rejects cart quantities outside the supported range before database access', async () => {
    await assert.rejects(
        order.addCart(1, 2, 100),
        (error) => error.status === 400
    )
})

test('rejects invalid checkout details before starting a transaction', async () => {
    await assert.rejects(
        order.insertOrder(
            1,
            {
                order_name: 'Customer',
                order_phone: '0123456789',
                order_delivery_address: 'Ea Kao, Dak Lak',
                paying_method_id: 1,
            },
            [{ product_variant_id: 2, order_detail_quantity: 0 }]
        ),
        (error) => error.status === 400
    )
})
