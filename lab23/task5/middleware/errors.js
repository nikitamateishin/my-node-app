'use strict';

const metrics = require('../services/metrics');

class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function wrap(handler) {
  return async ctx => {
    try {
      await handler(ctx);
    } catch (error) {
      if (!error.status) metrics.recordError();
      ctx.status = error.status || 500;
      ctx.body = {
        error: error.message,
        code: error.codeName || error.code || 'APP_ERROR'
      };
      if (ctx.status === 500) console.error(`[ERROR] ${error.stack}`);
    }
  };
}

module.exports = { AppError, wrap };
