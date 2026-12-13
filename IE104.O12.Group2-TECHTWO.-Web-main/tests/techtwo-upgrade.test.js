const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_techtwo';

const rootDir = path.resolve(__dirname, '..');
const apiController = require('../backend/controllers/apiController');
const apiRouter = require('../backend/routes/apiRouter');
const { SEED_USERS, SEED_PRODUCTS } = require('../backend/scripts/seed');

test('all updated EJS templates compile without syntax errors', () => {
    const viewsToCheck = [
        'frontend/views/pages/site/index.ejs',
        'frontend/views/pages/search/detail.ejs',
        'frontend/views/pages/search/results.ejs',
        'frontend/views/partials/header.ejs',
        'frontend/views/components/slider.ejs',
        'frontend/views/components/chatbot-widget.ejs',
        'frontend/views/components/comment.ejs',
        'frontend/views/pages/site/policies.ejs',
        'frontend/views/pages/site/compare.ejs',
    ];

    for (const rel of viewsToCheck) {
        const fullPath = path.join(rootDir, rel);
        const src = fs.readFileSync(fullPath, 'utf8');
        assert.doesNotThrow(() => {
            ejs.compile(src, { filename: fullPath });
        }, `EJS compile failed for ${rel}`);
    }
});

test('frontend views contain no outdated typos, Christmas banner, or dead # links in header/footer', () => {
    const detailSrc = fs.readFileSync(path.join(rootDir, 'frontend/views/pages/search/detail.ejs'), 'utf8');
    assert.equal(detailSrc.includes('tháng dầu'), false);
    assert.equal(detailSrc.includes('30/02/2024'), false);
    assert.equal(detailSrc.includes('Iphone 15'), false);
    assert.equal(detailSrc.includes('Mua đi bạn ơi'), false);
    assert.equal(detailSrc.includes('1900 123 789'), true);
    assert.equal(detailSrc.includes('31/12/2026'), true);
    assert.equal(detailSrc.includes('500.000đ'), true);

    const sliderSrc = fs.readFileSync(path.join(rootDir, 'frontend/views/components/slider.ejs'), 'utf8');
    assert.equal(sliderSrc.includes('Christmas'), false);
    assert.equal(sliderSrc.includes('SPECIAL OFFER'), false);
    assert.equal(sliderSrc.includes('Siêu Sale Điện Máy Cuối Năm'), true);

    const headerSrc = fs.readFileSync(path.join(rootDir, 'frontend/views/partials/header.ejs'), 'utf8');
    assert.equal(headerSrc.includes('href="#"'), false);
    assert.equal(headerSrc.includes('id="mobileMenuToggle"'), true);

    const footerSrc = fs.readFileSync(path.join(rootDir, 'frontend/views/partials/footer.ejs'), 'utf8');
    assert.equal(footerSrc.includes('href="#"'), false);
});

test('apiRouter registers all required REST and Admin endpoints', () => {
    const routes = apiRouter.stack
        .filter(layer => layer.route)
        .map(layer => ({
            path: layer.route.path,
            methods: Object.keys(layer.route.methods),
        }));

    const expected = [
        { path: '/auth/register', method: 'post' },
        { path: '/auth/login', method: 'post' },
        { path: '/auth/me', method: 'get' },
        { path: '/categories', method: 'get' },
        { path: '/products/compare', method: 'get' },
        { path: '/products', method: 'get' },
        { path: '/products/:id', method: 'get' },
        { path: '/products/:id/reviews', method: 'post' },
        { path: '/orders', method: 'get' },
        { path: '/orders/:id', method: 'get' },
        { path: '/orders', method: 'post' },
        { path: '/orders/:id/cancel', method: 'post' },
        { path: '/admin/orders', method: 'get' },
        { path: '/admin/orders/:id/status', method: 'patch' },
        { path: '/admin/stats', method: 'get' },
        { path: '/ai-chat', method: 'post' },
    ];

    for (const exp of expected) {
        const found = routes.some(r => r.path === exp.path && r.methods.includes(exp.method));
        assert.equal(found, true, `Missing route ${exp.method.toUpperCase()} /api${exp.path}`);
    }
});

test('requireAdminRole enforces RBAC for admin-only endpoints', () => {
    let statusCode = 0;
    let body = null;
    const res = {
        status(code) {
            statusCode = code;
            return this;
        },
        json(payload) {
            body = payload;
            return this;
        },
    };

    let nextCalled = false;
    apiController.requireAdminRole({ apiUser: { role: 'customer' } }, res, () => {
        nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
    assert.equal(body.status, 'error');

    let adminNext = false;
    apiController.requireAdminRole({ apiUser: { role: 'admin' } }, res, () => {
        adminNext = true;
    });
    assert.equal(adminNext, true);
});

test('seed dataset provides >= 30 products across 7 categories plus admin and customer accounts', () => {
    assert.ok(SEED_PRODUCTS.length >= 30, `Expected >= 30 products, got ${SEED_PRODUCTS.length}`);
    const categoryCounts = new Map();
    for (const p of SEED_PRODUCTS) {
        categoryCounts.set(p.category_id, (categoryCounts.get(p.category_id) || 0) + 1);
    }
    for (const catId of [11, 16, 1, 5, 19, 7, 10]) {
        assert.ok((categoryCounts.get(catId) || 0) >= 4, `Category ${catId} has too few seeded products`);
    }

    const admin = SEED_USERS.find(u => u.email === 'admin@techtwo.vn');
    const customer = SEED_USERS.find(u => u.role === 'customer');
    assert.ok(admin && admin.role === 'admin');
    assert.ok(customer);
});

test('auth.model registerPost ensures customer record creation without relying on DB triggers', () => {
    const authModelSrc = fs.readFileSync(path.join(rootDir, 'backend/models/customer/auth.model.js'), 'utf8');
    assert.equal(authModelSrc.includes('INSERT INTO customers'), true);
});
