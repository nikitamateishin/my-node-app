'use strict';

// Задание 2: архитектура MVC (models / services / controllers) + middleware.

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const db = require('./db');
const routes = require('./routes/users');
const errorMiddleware = require('./middleware/error');
const logger = require('./middleware/logger');
const database = require('./middleware/database');
const { config } = require('../lib/mongo');
const { ok } = require('../lib/http');

async function main() {
  await db.init();

  const app = new Koa();
  app.use(errorMiddleware);
  app.use(logger);
  app.use(bodyParser());
  app.use(database);
  app.use(async (ctx, next) => {
    ctx.set('X-Group', config.GROUP);
    await next();
  });
  app.use(routes.routes()).use(routes.allowedMethods());
  app.use((ctx) => ok(ctx, { message: 'Not found' }, 404));

  const server = app.listen(config.PORT, () => {
    console.log(`[INFO] MVC REST API на порту ${config.PORT}`);
    console.log('[INFO] Middleware: error -> logger -> bodyParser -> database -> validation');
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
