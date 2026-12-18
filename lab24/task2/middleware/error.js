'use strict';

const { fail } = require('../../lib/http');
const { AppError } = require('../services/userService');
const { line } = require('../../lib/log');

module.exports = async function errorMiddleware(ctx, next) {
  try {
    await next();
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    if (status === 500) line('ERROR', error.message);
    fail(ctx, status, error instanceof AppError ? error.message : 'Internal Server Error');
  }
};
