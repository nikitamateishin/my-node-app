'use strict';

const { getDb } = require('../db');

module.exports = async function database(ctx, next) {
  ctx.db = getDb();
  await next();
};
