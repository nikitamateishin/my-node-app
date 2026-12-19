'use strict';

const { fail } = require('../../../lib/http');
const { ServiceError } = require('../services/userService');

module.exports = async function errorMiddleware(ctx, next) {
  try {
    await next();
  } catch (error) {
    const status = error instanceof ServiceError ? error.status : 500;
    fail(ctx, status, error instanceof ServiceError ? error.message : 'Internal Server Error');
  }
};
