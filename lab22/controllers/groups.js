'use strict';

const service = require('../services/groups');

async function list(ctx) {
  ctx.body = { data: await service.list(ctx.db) };
}

async function create(ctx) {
  ctx.status = 201;
  ctx.body = { data: await service.create(ctx.db, ctx.request.body) };
}

async function students(ctx) {
  ctx.body = { data: await service.students(ctx.db, ctx.params.id) };
}

module.exports = { list, create, students };
