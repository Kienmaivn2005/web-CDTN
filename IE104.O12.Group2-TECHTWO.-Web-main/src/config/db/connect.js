const mysql = require('mysql');
const express = require('express');
const router = express.Router();
const bodyParser = require('body-parser');
const dotenv = require("dotenv").config();

const dbConfig = {
    host: process.env.DATABASE_HOST,
    port: process.env.DATABASE_PORT ? Number(process.env.DATABASE_PORT) : 3306,
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE,
    connectionLimit: 10
};

if (process.env.DATABASE_SSL === 'true') {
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