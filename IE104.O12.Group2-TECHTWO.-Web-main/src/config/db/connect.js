const mysql = require('mysql2');
const dotenv = require("dotenv").config();

const dbHost = (process.env.DATABASE_HOST || process.env.DB_HOST || '').trim();
const dbPort = process.env.DATABASE_PORT || process.env.DB_PORT;
const dbUser = (process.env.DATABASE_USER || process.env.DB_USER || '').trim();
const dbPassword = process.env.DATABASE_PASSWORD ?? process.env.DB_PASSWORD;
const rawDbName = (process.env.DATABASE || process.env.DB_NAME || '').trim();
const dbName = (dbHost.includes('tidbcloud.com') && (!rawDbName || rawDbName === 'sys')) ? 'ie104_group2' : rawDbName;
const isLocalHost = !dbHost || dbHost === 'localhost' || dbHost === '127.0.0.1';
const useSsl = process.env.DATABASE_SSL === 'true' || (!isLocalHost && process.env.DATABASE_SSL !== 'false');

const dbConfig = {
    host: dbHost,
    port: dbPort ? Number(dbPort) : 3306,
    user: dbUser,
    password: dbPassword,
    database: dbName,
    connectionLimit: 10,
    connectTimeout: 4000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
};

if (useSsl) {
    dbConfig.ssl = { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' };
}

const db = mysql.createPool(dbConfig);

db.on('connection', (connection) => {
    connection.query("SET SESSION sql_mode=(SELECT REPLACE(@@sql_mode,'ONLY_FULL_GROUP_BY',''))");
});

if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
    db.getConnection(function (err, connection) {
        if (err) {
            throw err;
        } else {
            console.log('You are already connected to the database');
            connection.release();
        }
    });
}

module.exports = db;