'use strict';

const { fail } = require('../../../lib/http');

const hits = new Map();

module.exports = async function security(ctx, next) {
  ctx.set('X-Content-Type-Options', 'nosniff');
  ctx.set('X-Frame-Options', 'DENY');
  ctx.set('Content-Security-Policy', "default-src 'self'");
  ctx.set('Access-Control-Allow-Origin', 'http://localhost:3000');

  const key = ctx.ip;
  const now = Date.now();
  const entry = hits.get(key) || { start: now, count: 0 };
  if (now - entry.start > 60_000) {
    entry.start = now;
    entry.count = 0;
  }
  entry.count += 1;
  hits.set(key, entry);
  if (entry.count > 100) {
    fail(ctx, 429, 'Too Many Requests');
    return;
  }
  await next();
};
