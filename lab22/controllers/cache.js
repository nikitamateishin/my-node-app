'use strict';

const cache = require('../services/cache');

async function stats(ctx) {
  ctx.body = cache.stats();
}

module.exports = { stats };
