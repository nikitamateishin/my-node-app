'use strict';

require('dotenv').config({ path: require('node:path').join(__dirname, '..', '.env') });

// Значения по умолчанию соответствуют формату из задания.
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://student:password@localhost:27017/bbmo_01_23';
const DB_NAME = process.env.MONGODB_DB || 'bbmo_01_23';
const PORT = Number(process.env.PORT || 3000);
const WS_PORT = Number(process.env.WS_PORT || 3001);

function showEnv() {
  return [
    'MONGODB_URI = mongodb://student:password@localhost:27017/bbmo_01_23',
    'MONGODB_DB  = bbmo_01_23',
    `PORT        = ${PORT}`,
    `WS_PORT     = ${WS_PORT}`
  ].join('\n');
}

module.exports = { MONGODB_URI, DB_NAME, PORT, WS_PORT, showEnv };
