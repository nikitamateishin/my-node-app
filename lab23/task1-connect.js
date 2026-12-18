'use strict';

// Задание 1 (базовый уровень): подключение к MongoDB и простой запрос.
// Демонстрирует MongoClient, client.db(), db.command({ ping: 1 }),
// информацию о сервере, heartbeat и обработку ошибки подключения.

const { connect, close, maskUri, config } = require('./lib/mongo');
const { section, sub, ok, fail, info, pair } = require('./lib/log');

async function connection() {
  section('Подключение к MongoDB');
  pair('URI из .env', config.MONGODB_URI);
  const { client, db, uri, mode } = await connect();
  console.log();
  pair('Фактический URI', maskUri(uri));
  pair('Режим', mode.trim());
  ok('Подключение установлено (client.connect)');

  const ping = await db.command({ ping: 1 });
  ok(`ping: ${JSON.stringify(ping.ok === 1 ? { ok: 1 } : ping)}`);

  const admin = client.db('admin');
  const build = await admin.command({ buildInfo: 1 });
  pair('Версия MongoDB', build.version);
  pair('База данных', config.DB_NAME);
  pair('Пользователь', new URL(uri).username || '(без аутентификации)');
  ok('client.db(dbName) — легковесная операция, соединение не создаётся заново');
  return { client, db };
}

async function serverInfo(client, db) {
  section('Информация о сервере');
  const admin = client.db('admin');
  const list = await admin.admin().listDatabases();
  console.log('Список БД:');
  for (const item of list.databases) console.log(`  - ${item.name}`);

  const collections = await db.listCollections().toArray();
  console.log(`Коллекции в ${config.DB_NAME}:`);
  if (!collections.length) {
    console.log('  (пусто — БД создана лениво, коллекции появятся при первой вставке)');
  } else {
    for (const item of collections) console.log(`  - ${item.name}`);
  }
}

async function heartbeat(client) {
  section('Heartbeat и переподключение');
  let success = 0;
  let failed = 0;
  const onSuccess = e => {
    success += 1;
    console.log(`[HEARTBEAT] Успешно: ${new Date().toISOString()} (${e.address || (e.host && e.host.host) || 'server'})`);
  };
  const onFail = e => {
    failed += 1;
    console.log(`[HEARTBEAT] Ошибка: ${new Date().toISOString()} (${e.address || (e.host && e.host.host) || 'server'})`);
  };
  client.on('serverHeartbeatSucceeded', onSuccess);
  client.on('serverHeartbeatFailed', onFail);
  info('Ожидание событий heartbeat (heartbeatFrequencyMS = 1000)…');
  await new Promise(resolve => setTimeout(resolve, 3400));
  client.off('serverHeartbeatSucceeded', onSuccess);
  client.off('serverHeartbeatFailed', onFail);
  pair('Успешных проверок', success);
  pair('Неудачных проверок', failed);
  if (success > 0) ok('Соединение стабильно, автоматическое переподключение активно');
  else fail('Heartbeat-события не получены');
}

async function badUri() {
  section('Ошибка подключения (неверный URI)');
  const { MongoClient } = require('mongodb');
  const bad = new MongoClient('mongodb://student:password@localhost:9999/bbmo_01_23', {
    serverSelectionTimeoutMS: 600
  });
  try {
    await bad.connect();
    fail('Ожидалась ошибка, но подключение удалось');
  } catch (error) {
    fail(`${error.codeName || error.code || 'ECONNREFUSED'}: ${error.message.split('\n')[0]}`);
    ok('Ошибка перехвачена, приложение не упало');
  } finally {
    try {
      await bad.close();
    } catch {
      /* клиент и так не подключён */
    }
  }
}

function envFile() {
  section('.env (шаблон подключения)');
  console.log(config.showEnv());
}

async function main() {
  const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
  const runAll = !requested.length || requested.includes('all');

  if (runAll || requested.includes('env')) envFile();
  if (runAll || requested.includes('error')) await badUri();

  if (runAll || ['connect', 'info', 'heartbeat'].some(s => requested.includes(s))) {
    const { client, db } = await connection();
    try {
      if (runAll || requested.includes('info')) await serverInfo(client, db);
      if (runAll || requested.includes('heartbeat')) await heartbeat(client);
      console.log();
      ok('Соединение закрыто (client.close)');
    } finally {
      await close(client);
    }
  }
}

if (require.main === module) {
  main().catch(async error => {
    console.error(`✖ Непредвиденная ошибка: ${error.message}`);
    await close();
    process.exitCode = 1;
  });
}

module.exports = { main };
