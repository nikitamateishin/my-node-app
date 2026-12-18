'use strict';

// Внедряем DAO и сервисы в контекст Koa.

const StudentDAO = require('../dao/StudentDAO');
const cache = require('../services/cache');

function database(db, dao) {
  return async (ctx, next) => {
    ctx.db = db;
    ctx.dao = dao || new StudentDAO(db);
    ctx.cache = cache;
    await next();
  };
}

module.exports = database;
