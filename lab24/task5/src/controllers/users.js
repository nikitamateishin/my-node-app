'use strict';

const { ok, fail } = require('../../../lib/http');
const { userSchema, detailsOf } = require('../../../lib/validate');

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Список пользователей
 *     responses:
 *       200: { description: OK }
 *   post:
 *     summary: Создание пользователя
 *     responses:
 *       201: { description: Created }
 *       400: { description: Validation failed }
 */
async function list(ctx) {
  ok(ctx, await ctx.services.users.list());
}

/**
 * @swagger
 * /api/users:
 *   post:
 *     summary: Create user
 */
async function create(ctx) {
  const { error, value } = userSchema.validate(ctx.request.body || {}, { abortEarly: false, stripUnknown: true });
  if (error) {
    fail(ctx, 400, 'Validation failed', detailsOf(error));
    return;
  }
  const user = await ctx.services.users.create(value);
  if (ctx.emit) ctx.emit('user-created', { email: user.email });
  ok(ctx, user, 201);
}

async function update(ctx) {
  const { error, value } = userSchema.validate(ctx.request.body || {}, { abortEarly: false, stripUnknown: true });
  if (error) {
    fail(ctx, 400, 'Validation failed', detailsOf(error));
    return;
  }
  ok(ctx, await ctx.services.users.update(ctx.params.id, value));
}

async function remove(ctx) {
  ok(ctx, await ctx.services.users.remove(ctx.params.id));
}

async function restore(ctx) {
  ok(ctx, await ctx.services.users.restore(ctx.params.id));
}

async function stats(ctx) {
  ok(ctx, await ctx.services.users.stats());
}

module.exports = { list, create, update, remove, restore, stats };
