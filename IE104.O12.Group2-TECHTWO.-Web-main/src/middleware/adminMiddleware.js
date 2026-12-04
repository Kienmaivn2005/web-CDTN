const db = require('../config/db/connect');
const jwt = require('jsonwebtoken');

function clearAdminCookie(res) {
    res.clearCookie('adminSave', { path: '/' });
}

function findAdmin(token, callback) {
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (error) {
        return callback(null, null);
    }

    const adminId = Number(decoded && decoded.id)
    if (!Number.isSafeInteger(adminId) || adminId < 1) {
        return callback(null, null);
    }

    db.query(
        `SELECT admin_id, admin_name, admin_full_name, admin_avt_img, admin_birth,
                admin_sex, admin_email, admin_phone, admin_address, admin_role, admin_active
         FROM admin WHERE admin_id = ? AND admin_active = 1`,
        [adminId],
        (error, results) => {
            if (error) return callback(error);
            callback(null, results && results[0] ? results[0] : null);
        }
    );
}

exports.isLoggedIn = (req, res, next) => {
    const token = req.cookies && req.cookies.adminSave;
    if (!token) return res.status(401).redirect('/admin/login');

    findAdmin(token, (error, admin) => {
        if (error) return next(error);
        if (!admin) {
            clearAdminCookie(res);
            return res.status(401).redirect('/admin/login');
        }
        req.admin = admin;
        return next();
    });
};

exports.checkAuth = (req, res, next) => {
    const token = req.cookies && req.cookies.adminSave;
    if (!token) return next();

    findAdmin(token, (error, admin) => {
        if (error) return next(error);
        if (admin) return res.redirect('/admin/');
        clearAdminCookie(res);
        return next();
    });
}

exports.checkUnAuth = (req, res, next) => {
    if (!req.cookies || !req.cookies.adminSave) {
        return res.status(401).redirect('/admin/');
    }
    return next();
};
