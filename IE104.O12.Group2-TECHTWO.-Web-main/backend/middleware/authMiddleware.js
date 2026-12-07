const db = require('../config/db/connect');
const jwt = require('jsonwebtoken');

function clearUserCookie(res) {
    res.clearCookie('userSave', { path: '/' });
}

function findUser(token, callback) {
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (error) {
        return callback(null, null);
    }

    const userId = Number(decoded && decoded.id)
    if (!Number.isSafeInteger(userId) || userId < 1) {
        return callback(null, null);
    }

    db.query(
        `SELECT user_id, user_name, user_avt_img, user_birth, user_sex, user_email,
                user_phone, user_address, user_active, customer_id, staff_id,
                staff_role, staff_description
         FROM view_user WHERE user_id = ? AND user_active = 1`,
        [userId],
        (error, results) => {
            if (error) return callback(error);
            callback(null, results && results[0] ? results[0] : null);
        }
    );
}

exports.isLoggedIn = (req, res, next) => {
    const token = req.cookies && req.cookies.userSave;
    if (!token) return res.status(401).redirect('/auth/login');

    findUser(token, (error, user) => {
        if (error) return next(error);
        if (!user) {
            clearUserCookie(res);
            return res.status(401).redirect('/auth/login');
        }
        req.user = user;
        return next();
    });
};

exports.checkAuth = (req, res, next) => {
    const token = req.cookies && req.cookies.userSave;
    if (!token) return next();

    findUser(token, (error, user) => {
        if (error) return next(error);
        if (user) return res.redirect('/');
        clearUserCookie(res);
        return next();
    });
};

exports.checkUnAuth = (req, res, next) => {
    if (!req.cookies || !req.cookies.userSave) {
        return res.status(401).redirect('/');
    }
    return next();
};

exports.getLoggedIn = (req, res, next) => {
    const token = req.cookies && req.cookies.userSave;
    if (!token) return next();

    findUser(token, (error, user) => {
        if (error) return next(error);
        if (!user) {
            clearUserCookie(res);
            return next();
        }
        if (user.user_birth) user.user_birth_format = user.user_birth;
        req.user = user;
        return next();
    });
};