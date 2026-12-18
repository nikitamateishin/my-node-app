'use strict';

// Задание 3: пагинация, фильтрация, сортировка, поиск, статистика и CSV.

const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const db = require('./db');
const UserModel = require('./models/userModel');
const { config } = require('../lib/mongo');
const { ok, fail } = require('../lib/http');
const { querySchema, detailsOf } = require('../lib/validate');
const { line } = require('../lib/log');

async function main() {
  await db.init();
  await UserModel.ensureIndexes();

  const app = new Koa();
  app.use(bodyParser());
  app.use(async (ctx, next) => {
    ctx.set('X-Group', config.GROUP);
    try {
      await next();
    } catch (error) {
      line('ERROR', error.message);
      fail(ctx, 500, 'Internal Server Error');
    }
  });

  const router = new Router();

  router.get('/api/users', async (ctx) => {
    const { error, value } = querySchema.validate(ctx.query, { abortEarly: false, stripUnknown: true });
    if (error) {
      fail(ctx, 400, 'Validation failed', detailsOf(error));
      return;
    }
    const result = await UserModel.findWithQuery(value);
    ok(ctx, result.data, 200, { pagination: result.pagination });
  });

  router.get('/api/users/search', async (ctx) => {
    const q = String(ctx.query.q || '');
    if (q.length < 2) {
      fail(ctx, 400, 'Validation failed', [{ field: 'q', message: 'минимум 2 символа' }]);
      return;
    }
    ok(ctx, await UserModel.search(q, 10));
  });

  router.get('/api/users/stats', async (ctx) => {
    ok(ctx, await UserModel.stats());
  });

  router.get('/api/users/export', async (ctx) => {
    const users = await UserModel.allForExport();
    const rows = [
      'name,email,group_name,age,course',
      ...users.map((u) => [u.name, u.email, u.group_name, u.age, u.course].join(',')),
    ];
    ctx.status = 200;
    ctx.type = 'text/csv; charset=utf-8';
    ctx.set('X-Group', config.GROUP);
    ctx.body = rows.join('\n') + '\n';
  });

  app.use(router.routes()).use(router.allowedMethods());

  const server = app.listen(config.PORT, () => {
    console.log(`[INFO] API с пагинацией на порту ${config.PORT}`);
    console.log('[INFO] GET /api/users, /search, /stats, /export');
  });

  async function shutdown() {
    await new Promise((resolve) => server.close(resolve));
    await db.shutdown();
    process.exit(0);
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error(`✖ Ошибка запуска: ${error.message}`);
  process.exitCode = 1;
});
