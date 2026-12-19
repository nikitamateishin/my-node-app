'use strict';

const { GROUP } = require('../config');

function ok(ctx, data, status = 200, extra = {}) {
  ctx.status = status;
  ctx.set('X-Group', GROUP);
  ctx.body = { data, ...extra };
}

function fail(ctx, status, error, details) {
  ctx.status = status;
  ctx.set('X-Group', GROUP);
  ctx.body = { error, status, ...(details ? { details } : {}) };
}

module.exports = { ok, fail };
