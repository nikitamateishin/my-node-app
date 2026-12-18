'use strict';

const { wrap, AppError } = require('../middleware/errors');
const cache = require('../services/cache');

function json(ctx, body, status = 200) {
  ctx.status = status;
  ctx.body = body;
}

const list = wrap(async ctx => {
  const key = cache.keyOf(ctx);
  const cached = cache.get(key);
  if (cached) {
    ctx.set('X-Cache', 'HIT');
    return json(ctx, cached);
  }
  const { limit = 10, offset = 0, sort, order, group_name } = ctx.query;
  const result = await ctx.dao.findAll({ limit, offset, sort, order, group_name });
  cache.set(key, result);
  ctx.set('X-Cache', 'MISS');
  json(ctx, result);
});

const getById = wrap(async ctx => {
  const doc = await ctx.dao.findById(ctx.params.id);
  json(ctx, doc);
});

const create = wrap(async ctx => {
  const doc = await ctx.dao.create(ctx.request.body || {});
  cache.invalidate();
  console.log(`[INFO] Кэш инвалидирован (${cache.size()} записей)`);
  json(ctx, doc, 201);
});

const update = wrap(async ctx => {
  if (!ctx.request.body || !Object.keys(ctx.request.body).length) {
    throw new AppError('Пустое тело запроса');
  }
  const doc = await ctx.dao.update(ctx.params.id, ctx.request.body);
  cache.invalidate();
  json(ctx, doc);
});

const remove = wrap(async ctx => {
  const result = await ctx.dao.delete(ctx.params.id);
  cache.invalidate();
  json(ctx, result);
});

const stats = wrap(async ctx => {
  const key = cache.keyOf(ctx);
  const cached = cache.get(key);
  if (cached) return json(ctx, cached);
  const result = await ctx.dao.getStats();
  cache.set(key, result);
  json(ctx, result);
});

const search = wrap(async ctx => {
  const result = await ctx.dao.search(ctx.query.q);
  json(ctx, result);
});

const batch = wrap(async ctx => {
  const result = await ctx.dao.batchCreate(ctx.request.body);
  cache.invalidate();
  json(ctx, result, 201);
});

module.exports = { list, getById, create, update, remove, stats, search, batch };
