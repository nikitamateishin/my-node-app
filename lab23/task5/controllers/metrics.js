'use strict';

const { wrap } = require('../middleware/errors');
const metrics = require('../services/metrics');
const cache = require('../services/cache');

const get = wrap(async ctx => {
  ctx.body = {
    ...metrics.snapshot(),
    cacheEntries: cache.size(),
    cacheTTL: cache.TTL_MS / 1000
  };
});

module.exports = { get };
