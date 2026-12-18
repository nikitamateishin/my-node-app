'use strict';

require('dotenv').config({ quiet: true });

module.exports = {
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'student',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'group_478',
    connectionLimit: 10
  },
  port: Number(process.env.PORT || 3022),
  cacheTtlSeconds: 60,
  bodyLimit: '100kb'
};
