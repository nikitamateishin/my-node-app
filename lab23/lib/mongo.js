'use strict';

// Подключение к MongoDB. Если реальный сервер недоступен, используется
// локальный in-memory сервер с реплика-сетом rs0 (поддерживает транзакции
// и Change Streams). URI из .env при этом остаётся эталонным шаблоном.

const { MongoClient } = require('mongodb');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const config = require('../config');
const { info, pair } = require('./log');

let memoryReplSet = null;

async function resolveUri() {
  const probe = new MongoClient(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 800,
    connectTimeoutMS: 800
  });
  try {
    await probe.connect();
    await probe.db('admin').command({ ping: 1 });
    await probe.close();
    return { uri: config.MONGODB_URI, mode: ' MongoDB по URI из .env' };
  } catch {
    try {
      await probe.close();
    } catch {
      /* сервер недоступен — это ожидаемо */
    }
  }

  if (!memoryReplSet) {
    info('Локальный MongoDB не найден — запускаю тестовый экземпляр (in-memory, replSet rs0)');
    memoryReplSet = await MongoMemoryReplSet.create({ replSet: { count: 1, name: 'rs0' } });
  }
  const uri = memoryReplSet.getUri();
  return { uri, mode: ' in-memory MongoDB (реплика-сет rs0)' };
}

async function connect() {
  const { uri, mode } = await resolveUri();
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    heartbeatFrequencyMS: 1000
  });
  await client.connect();
  const db = client.db(config.DB_NAME);
  await db.command({ ping: 1 });
  return { client, db, uri, mode };
}

function maskUri(uri) {
  return uri.replace(/\/\/[^@/]+@/, '//student:****@');
}

async function close(client) {
  if (client) await client.close();
  if (memoryReplSet) {
    await memoryReplSet.stop();
    memoryReplSet = null;
  }
}

function describeClient(client, mode) {
  pair('URI подключения', maskUri(client.s.url));
  pair('Режим', mode.trim());
}

module.exports = { connect, close, maskUri, describeClient, config };
