const mysql = require('mysql2');
const express = require('express');
const router = express.Router();
const bodyParser = require('body-parser');
const dotenv = require("dotenv").config();

const dbHost = (process.env.DATABASE_HOST || '').trim();
const isLocalHost = !dbHost || dbHost === 'localhost' || dbHost === '127.0.0.1';
const useSsl = process.env.DATABASE_SSL === 'true' || (!isLocalHost && process.env.DATABASE_SSL !== 'false');

const dbConfig = {
    host: dbHost,
    port: process.env.DATABASE_PORT ? Number(process.env.DATABASE_PORT) : 3306,
    user: (process.env.DATABASE_USER || '').trim(),
    password: process.env.DATABASE_PASSWORD,
    database: (process.env.DATABASE || '').trim(),
    connectionLimit: 10,
    connectTimeout: 10000
};

if (useSsl) {
    dbConfig.ssl = { rejectUnauthorized: false };
}

const db = mysql.createPool(dbConfig);

if (!process.env.VERCEL) {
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