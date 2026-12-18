'use strict';

// Задание 1: базовый REST API на Koa.js + MongoDB.

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const db = require('./db');
const routes = require('./routes/users');
const errorMiddleware = require('./middleware/error');
const { config } = require('../lib/mongo');
const { ok } = require('../lib/http');

async function main() {
  await db.init();

  const app = new Koa();
  app.use(errorMiddleware);
  app.use(bodyParser());
  app.use(async (ctx, next) => {
    ctx.db = db.getDb();
    ctx.set('X-Group', config.GROUP);
    await next();
  });
  app.use(routes.routes()).use(routes.allowedMethods());
  app.use((ctx) => ok(ctx, { message: 'Not found' }, 404));

  const server = app.listen(config.PORT, () => {
    console.log(`[INFO] Koa-сервер на порту ${config.PORT}`);
    console.log(`[INFO] Группа: ${config.GROUP}`);
    console.log('[INFO] GET/POST /api/users, GET/PUT/DELETE /api/users/:id');
  });

  async function shutdown() {
    console.log('[INFO] Завершение работы…');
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
