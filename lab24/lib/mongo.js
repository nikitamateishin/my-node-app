'use strict';

// Подключение к MongoDB. Если локальный сервер недоступен, поднимается
// встроенный in-memory mongod (тот же механизм, что использовался в ЛР23).

const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const config = require('../config');

const cachedBinary = path.join(__dirname, '..', 'node_modules', '.cache', 'mongodb-memory-server', 'mongod-x64-win32-7.0.24.exe');
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(cachedBinary)) {
  process.env.MONGOMS_SYSTEM_BINARY = cachedBinary;
}

let memoryServer = null;

async function startMemory() {
  if (!memoryServer) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    console.log('[INFO] Локальный MongoDB не найден — запускаю in-memory mongod');
    memoryServer = await MongoMemoryServer.create();
  }
  return memoryServer.getUri();
}

async function connect() {
  const probe = new MongoClient(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 700,
    connectTimeoutMS: 700,
  });
  let uri = config.MONGODB_URI;
  let mode = 'MongoDB по URI из конфигурации';
  try {
    await probe.connect();
    await probe.db('admin').command({ ping: 1 });
  } catch {
    uri = await startMemory();
    mode = 'in-memory MongoDB';
  } finally {
    try { await probe.close(); } catch { /* ignored */ }
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(config.DB_NAME);
  await db.command({ ping: 1 });
  console.log(`[INFO] MongoDB подключена: ${config.DB_NAME} (${mode})`);
  return { client, db, uri, mode };
}

async function close(client) {
  if (client) await client.close();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connect, close, config };
