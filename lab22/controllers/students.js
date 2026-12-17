'use strict';

const service = require('../services/students');

function optionsFrom(ctx) {
  const q = ctx.query;
  return {
    limit: q.limit,
    offset: q.offset,
    group_name: q.group_name,
    course: q.course,
    grade_min: q.grade_min,
    grade_max: q.grade_max,
    sortBy: q.sortBy,
    order: q.order
  };
}

async function list(ctx) {
  ctx.body = await service.list(ctx.db, optionsFrom(ctx));
}

async function getById(ctx) {
  const student = await service.get(ctx.db, ctx.params.id);
  if (!student) {
    ctx.status = 404;
    ctx.body = { error: { code: 'NOT_FOUND', message: 'Студент не найден', status: 404 } };
    return;
  }
  ctx.body = { data: student };
}

async function create(ctx) {
  ctx.status = 201;
  ctx.body = { data: await service.create(ctx.db, ctx.request.body) };
}

async function update(ctx) {
  ctx.body = { ...(await service.update(ctx.db, ctx.params.id, ctx.request.body)), id: Number(ctx.params.id) };
}

async function remove(ctx) {
  ctx.body = await service.remove(ctx.db, ctx.params.id);
}

async function stats(ctx) {
  ctx.body = await service.stats(ctx.db);
}

async function batch(ctx) {
  ctx.status = 201;
  ctx.body = await service.batch(ctx.db, ctx.request.body);
}

module.exports = { list, getById, create, update, remove, stats, batch };
