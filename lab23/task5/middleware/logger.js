'use strict';

const metrics = require('../services/metrics');

function timestamp() {
  return new Date().toISOString();
}

async function logger(ctx, next) {
  const started = Date.now();
  try {
    await next();
  } finally {
    const ms = Date.now() - started;
    metrics.record(ctx, ms);
    if (ctx.status >= 400) metrics.recordError();
    console.log(`[${timestamp()}] [478] ${ctx.method} ${ctx.originalUrl} → ${ctx.status} (${ms}мс)`);
  }
}

module.exports = logger;
