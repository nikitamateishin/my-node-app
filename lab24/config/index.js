'use strict';

require('dotenv').config({ path: require('node:path').join(__dirname, '..', '.env') });

const GROUP = '478';
const STUDENT = 'Матеишин Никита Анатольевич';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://student:password@localhost:27017/bbmo_01_23';
const DB_NAME = process.env.MONGODB_DB || 'bbmo_01_23';
const PORT = Number(process.env.PORT || 3000);
const WS_PORT = Number(process.env.WS_PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || 'lab24-local-secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'lab24-local-refresh-secret';

module.exports = { GROUP, STUDENT, MONGODB_URI, DB_NAME, PORT, WS_PORT, JWT_SECRET, JWT_REFRESH_SECRET };
