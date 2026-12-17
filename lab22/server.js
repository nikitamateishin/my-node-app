'use strict';

// Задание 5: REST API на Koa.js с MySQL, транзакциями, кэшем и мониторингом.

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const config = require('./config');
const { migrate } = require('./db');
const errors = require('./middleware/errors');
const { requestLogger } = require('./middleware/logger');
const { createDatabase, databaseMiddleware } = require('./middleware/database');
const router = require('./routes');

async function start(options = {}) {
  const port = options.port ?? config.port;
  const app = new Koa();

  app.use(errors);
  app.use(bodyParser({ enableTypes: ['json'], jsonLimit: config.bodyLimit }));
  app.use(requestLogger());

  const pool = await createDatabase();
  if (options.runMigrations !== false) {
    const applied = await migrate(pool);
    console.log(`[INFO] Миграции применены: ${applied}`);
  }
  app.use(databaseMiddleware(pool));
  app.use(router.routes());
  app.use(router.allowedMethods());

  console.log(`[INFO] Koa-сервер запущен на порту ${port}`);
  const server = app.listen(port);

  return {
    app,
    server,
    pool,
    async close() {
      await new Promise(resolve => server.close(resolve));
      await pool.end();
    }
  };
}

if (require.main === module) {
  start().catch(error => {
    console.error('Не удалось запустить сервер:', error.code ?? error.message);
    process.exitCode = 1;
  });
}

module.exports = { start };
