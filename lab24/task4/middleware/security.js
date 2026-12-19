'use strict';

const fs = require('fs');
const path = require('path');
const { fail } = require('../../lib/http');
const { line } = require('../../lib/log');

const ALLOWED_ORIGINS = ['http://localhost:3000', 'http://localhost:3001'];
const LOG_FILE = path.join(__dirname, '..', 'auth.log');
const hits = new Map();

function logAttempt(message) {
  line('AUTH-LOG', message);
  fs.appendFileSync(LOG_FILE, message + '\n');
}

async function securityHeaders(ctx, next) {
  ctx.set('X-Content-Type-Options', 'nosniff');
  ctx.set('X-Frame-Options', 'DENY');
  ctx.set('Referrer-Policy', 'no-referrer');
  ctx.set('Content-Security-Policy', "default-src 'self'");
  const origin = ctx.get('Origin');
  if (origin && ALLOWED_ORIGINS.includes(origin)) ctx.set('Access-Control-Allow-Origin', origin);
  await next();
}

async function rateLimit(ctx, next) {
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
}

function noSqlInjection(ctx, next) {
  const payload = ctx.request.body || {};
  const bad = Object.entries(payload).find(([, value]) => value !== null && typeof value === 'object' && !Array.isArray(value));
  if (bad) {
    fail(ctx, 400, 'NoSQL injection detected', [{ field: bad[0], message: 'ожидается скалярное значение' }]);
    return;
  }
  return next();
}

module.exports = { securityHeaders, rateLimit, noSqlInjection, logAttempt };
