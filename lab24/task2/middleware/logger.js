'use strict';

const { line } = require('../../lib/log');

module.exports = async function logger(ctx, next) {
  const start = Date.now();
  await next();
  line('HTTP', `${ctx.method} ${ctx.url} ${ctx.status} ${Date.now() - start}ms`);
};
