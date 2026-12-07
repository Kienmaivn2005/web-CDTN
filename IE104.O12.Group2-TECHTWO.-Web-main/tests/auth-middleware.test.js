const test = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const previousNodeEnv = process.env.NODE_ENV
process.env.NODE_ENV = 'test'
const previousSecret = process.env.JWT_SECRET
process.env.JWT_SECRET = 'test-secret-for-auth-middleware'
const db = require('../backend/config/db/connect')
const authMiddleware = require('../backend/middleware/authMiddleware')
const adminMiddleware = require('../backend/middleware/adminMiddleware')

const originalQuery = db.query

function createResponse(done) {
    return {
        statusCode: 200,
        status(code) {
            this.statusCode = code
            return this
        },
        redirect(location) {
            this.location = location
            done()
            return this
        },
        clearCookie(name, options) {
            this.clearedCookie = { name, options }
            return this
        },
    }
}

function invoke(handler, req) {
    return new Promise(resolve => {
        const res = createResponse(() => resolve({ req, res }))
        handler(req, res, error => resolve({ req, res, error }))
    })
}

test.after(() => {
    db.query = originalQuery
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previousNodeEnv
})

test('requires a valid active customer for protected routes', async () => {
    db.query = (sql, params, callback) => {
        assert.match(sql, /user_active = 1/)
        assert.doesNotMatch(sql, /user_password/)
        assert.deepEqual(params, [42])
        callback(null, [{ user_id: 42, customer_id: 9 }])
    }

    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET)
    const result = await invoke(authMiddleware.isLoggedIn, {
        cookies: { userSave: token },
    })

    assert.equal(result.error, undefined)
    assert.equal(result.req.user.customer_id, 9)
})

test('rejects invalid customer tokens and clears the stale cookie', async () => {
    const result = await invoke(authMiddleware.isLoggedIn, {
        cookies: { userSave: 'invalid-token' },
    })

    assert.equal(result.res.statusCode, 401)
    assert.equal(result.res.location, '/auth/login')
    assert.equal(result.res.clearedCookie.name, 'userSave')
})

test('forwards database failures rather than treating them as anonymous users', async () => {
    const databaseError = new Error('database unavailable')
    db.query = (sql, params, callback) => callback(databaseError)
    const token = jwt.sign({ id: 42 }, process.env.JWT_SECRET)

    const result = await invoke(authMiddleware.getLoggedIn, {
        cookies: { userSave: token },
    })

    assert.equal(result.error, databaseError)
})

test('requires an existing admin account for protected routes', async () => {
    db.query = (sql, params, callback) => {
        assert.match(sql, /FROM admin WHERE admin_id = \? AND admin_active = 1/)
        assert.doesNotMatch(sql, /admin_password/)
        assert.deepEqual(params, [7])
        callback(null, [{ admin_id: 7 }])
    }
    const token = jwt.sign({ id: 7 }, process.env.JWT_SECRET)

    const result = await invoke(adminMiddleware.isLoggedIn, {
        cookies: { adminSave: token },
    })

    assert.equal(result.error, undefined)
    assert.equal(result.req.admin.admin_id, 7)
})
