'use strict';

// Задание 5: production-ready REST API (Swagger, тесты, CI/CD, мониторинг).

const db = require('./db');
const createApp = require('./app');
const { runMigrations } = require('./migrations');
const { startWs } = require('./ws');
const config = require('../../config');
const { logger } = require('./middleware/logger');
const metrics = require('./services/metrics');

async function main() {
  await db.init();
  await runMigrations();

  let emit = () => {};
  const app = createApp({ emit: (...args) => emit(...args) });

  const server = app.listen(config.PORT, () => {
    console.log(`[INFO] Приложение запущено на порту ${config.PORT}`);
    console.log(`[INFO] Swagger: http://localhost:${config.PORT}/api-docs`);
    console.log(`[INFO] Metrics: http://localhost:${config.PORT}/metrics`);
    console.log(`[INFO] Health: http://localhost:${config.PORT}/health`);
  });

  const wss = startWs(config.WS_PORT, (handler) => { emit = handler; });

  async function shutdown() {
    logger.info('shutdown started');
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => wss.close(resolve));
    await db.shutdown();
    console.log(`[INFO] Сервер остановлен. Обработано запросов: ${metrics.total()}`);
    process.exit(0);
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error(`✖ Ошибка запуска: ${error.message}`);
  process.exitCode = 1;
});
