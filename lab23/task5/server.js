'use strict';

// Задание 5 (экспертный уровень): DAO + REST API на Koa.js, транзакции,
// Change Streams + WebSocket, мониторинг, кэш и валидация.

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const { WebSocketServer } = require('ws');

const { connect, close, config } = require('../lib/mongo');
const StudentDAO = require('./dao/StudentDAO');
const { collectionValidator } = require('./models/student');
const logger = require('./middleware/logger');
const database = require('./middleware/database');
const routes = require('./routes');
const { startChangeStream } = require('./streams/changeStream');
const { AppError, wrap } = require('./middleware/errors');

async function main() {
  const { client, db } = await connect();
  console.log(`[INFO] MongoDB подключена: ${config.DB_NAME}`);

  try {
    try {
      await db.createCollection('students', { validator: collectionValidator });
      console.log('[INFO] Коллекция students создана с валидатором JSON Schema');
    } catch (error) {
      if (error.codeName !== 'NamespaceExists') throw error;
    }

    const dao = new StudentDAO(db);
    await dao.ensureIndexes();

    const app = new Koa();
    app.use(logger);
    app.use(bodyParser());
    app.use(database(db, dao));
    app.use(routes.routes()).use(routes.allowedMethods());
    app.use(wrap(async () => {
      throw new AppError('Маршрут не найден', 404);
    }));

    const server = app.listen(config.PORT, () => {
      console.log(`[INFO] Koa-сервер на порту ${config.PORT}`);
    });

    const wss = new WebSocketServer({ port: config.WS_PORT });
    wss.on('connection', ws => {
      console.log('[WS] Клиент подключён');
      ws.send(JSON.stringify({ event: 'connected', message: 'Change Streams готов' }));
      ws.on('close', () => console.log('[WS] Клиент отключён'));
    });
    console.log(`[INFO] WebSocket на порту ${config.WS_PORT}`);

    const stream = startChangeStream(db, wss);

    async function shutdown() {
      console.log('[INFO] Завершение работы…');
      await stream.close();
      await new Promise(resolve => wss.close(resolve));
      await new Promise(resolve => server.close(resolve));
      await close(client);
      process.exit(0);
    }
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    await close(client);
    throw error;
  }
}

main().catch(error => {
  console.error(`✖ Ошибка запуска: ${error.message}`);
  process.exitCode = 1;
});
