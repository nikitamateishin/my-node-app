'use strict';

const pino = require('pino');
const metrics = require('../services/metrics');

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

module.exports = async function loggerMiddleware(ctx, next) {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  metrics.inc(ctx.method, ctx.path, ctx.status);
  logger.info({ method: ctx.method, path: ctx.path, status: ctx.status, ms }, 'request');
};

module.exports.logger = logger;
