'use strict';

const { fail } = require('../../lib/http');
const { HttpError } = require('../controllers/users');

async function errorMiddleware(ctx, next) {
  try {
    await next();
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 500) console.error(`[ERROR] ${ctx.method} ${ctx.path}: ${error.message}`);
    fail(ctx, status, error instanceof HttpError ? error.message : 'Internal Server Error', error.details);
  }
}

module.exports = errorMiddleware;
