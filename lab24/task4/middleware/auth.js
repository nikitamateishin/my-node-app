'use strict';

const jwt = require('jsonwebtoken');
const { config } = require('../../config');
const { fail } = require('../../lib/http');

async function authMiddleware(ctx, next) {
  const header = ctx.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    fail(ctx, 401, 'Unauthorized');
    return;
  }
  try {
    ctx.user = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    fail(ctx, 401, error.name === 'TokenExpiredError' ? 'Token expired, please refresh' : 'Unauthorized');
    return;
  }
  await next();
}

function requireRole(role) {
  return async (ctx, next) => {
    if (!ctx.user) {
      fail(ctx, 401, 'Unauthorized');
      return;
    }
    if (ctx.user.role !== role) {
      fail(ctx, 403, `Forbidden: ${role} role required`);
      return;
    }
    await next();
  };
}

function canModify(ctx) {
  return ctx.user?.role === 'admin' || String(ctx.user?.userId) === String(ctx.params.id);
}

module.exports = { authMiddleware, requireRole, canModify };
