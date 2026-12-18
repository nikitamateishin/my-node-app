'use strict';

const metrics = require('../services/metrics');

async function get(ctx) {
  ctx.body = metrics.snapshot();
}

module.exports = { get };
