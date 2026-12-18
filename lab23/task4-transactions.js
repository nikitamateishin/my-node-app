'use strict';

// Задание 4 (сложный уровень): реплика-сет, транзакции,
// Change Streams и Read Preference.

const { connect, close } = require('./lib/mongo');
const { section, sub, ok, fail, pair } = require('./lib/log');
const { shortId } = require('./lib/format');

const GROUP = '478';

async function setup(collection) {
  await collection.deleteMany({});
  await collection.createIndex({ email: 1 }, { unique: true });
}

async function replicaSet(client) {
  section('Реплика-сет');
  const hello = await client.db('admin').command({ hello: 1 });
  const status = await client.db('admin').command({ replSetGetStatus: 1 }).catch(() => null);
  pair('Имя реплика-сета', hello.setName || '(нет)');
  pair('Primary', hello.primary || '(нет)');
  pair('Узлы', (hello.hosts || []).join(', '));
  if (status) {
    pair('Участников', status.members.length);
    pair('состояние', status.members.map(m => `${m.name}:${m.stateStr}`).join(', '));
  }
  if (hello.setName) ok('Транзакции и Change Streams доступны (требуется реплика-сет)');
  else fail('Транзакции недоступны без реплика-сета');
}

async function commit(collection) {
  section('Транзакция (успех)');
  const session = collection.db.client.startSession();
  try {
    console.log('[SESSION] Начало сессии');
    session.startTransaction({ readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    console.log('[BEGIN] Транзакция начата');

    const a = await collection.insertOne(
      { name: 'Иван', group_name: GROUP, course: 2, grade: 4.8, email: 'ivan@478.ru' },
      { session }
    );
    console.log(`[INSERT] Студент 1: Иван, _id=${shortId(a.insertedId)}`);
    const b = await collection.insertOne(
      { name: 'Мария', group_name: GROUP, course: 1, grade: 4.3, email: 'maria@478.ru' },
      { session }
    );
    console.log(`[INSERT] Студент 2: Мария, _id=${shortId(b.insertedId)}`);
    const u = await collection.updateOne({ _id: a.insertedId }, { $set: { grade: 5.0 } }, { session });
    console.log(`[UPDATE] Студент 1: grade=5.0, modifiedCount=${u.modifiedCount}`);

    await session.commitTransaction();
    console.log('[COMMIT] Транзакция зафиксирована');
    pair('Документов в БД', await collection.countDocuments({}));
    ok('Все изменения сохранены');
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    await session.endSession();
    console.log('[SESSION] Сессия закрыта');
  }
}

async function rollback(collection) {
  section('Транзакция (откат при ошибке)');
  const session = collection.db.client.startSession();
  const before = await collection.countDocuments({});
  try {
    session.startTransaction();
    console.log('[BEGIN] Транзакция начата');
    await collection.insertOne(
      { name: 'Пётр', group_name: GROUP, course: 3, grade: 4.1, email: 'petr@478.ru' },
      { session }
    );
    console.log('[INSERT] Студент 3: Пётр');
    try {
      await collection.insertOne(
        { name: 'Пётр (дубликат)', group_name: GROUP, course: 3, grade: 4.1, email: 'petr@478.ru' },
        { session }
      );
    } catch (error) {
      console.log(`[ERROR] ${error.codeName || error.code}: дубликат уникального поля email`);
      throw error;
    }
  } catch {
    await session.abortTransaction();
    console.log('[ABORT] Транзакция отменена');
    const after = await collection.countDocuments({});
    pair('Было документов', before);
    pair('Стало документов', after);
    if (before === after) ok('Проверка: данные не сохранены (откат работает)');
    else fail('Данные изменились после отката');
  } finally {
    await session.endSession();
    console.log('[SESSION] Сессия закрыта');
  }
}

async function changeStreams(collection) {
  section('Change Streams');
  console.log('[WATCH] Открытие потока изменений коллекции students');
  const stream = collection.watch({ fullDocument: 'updateLookup' });
  const events = [];
  stream.on('change', change => events.push(change));
  stream.on('error', error => console.log(`[WATCH] Ошибка: ${error.message}`));

  await new Promise(resolve => setTimeout(resolve, 800));

  const inserted = await collection.insertOne({ name: 'Анна', group_name: GROUP, course: 2, grade: 5.0 });
  await collection.updateOne({ _id: inserted.insertedId }, { $set: { grade: 4.7 } });
  await collection.deleteOne({ _id: inserted.insertedId });
  await new Promise(resolve => setTimeout(resolve, 1500));
  await stream.close();
  console.log('[WATCH] Stream закрыт');

  for (const change of events) {
    const doc = change.fullDocument || change.documentKey;
    const label = doc && doc.name ? doc.name : '(удалён)';
    console.log(`[CHANGE] ${change.operationType}: ${label}, _id=${shortId(change.documentKey._id)}`);
  }
  pair('Получено событий', events.length);
  if (events.length >= 3) ok('События insert, update и delete доставлены в реальном времени');
}

async function readPreference(collection) {
  section('Read Preference');
  const modes = ['primary', 'primaryPreferred', 'secondary', 'secondaryPreferred', 'nearest'];
  for (const mode of modes) {
    const started = Date.now();
    try {
      await collection.find({}, { readPreference: mode }).limit(1).toArray();
      console.log(`  ${mode.padEnd(20)} ${Date.now() - started} мс`);
    } catch (error) {
      console.log(`  ${mode.padEnd(20)} недоступно: ${error.codeName || error.message.split('\n')[0]}`);
    }
  }
  ok('primary — консистентное чтение; secondary/nearest — распределение нагрузки');
}

const sections = { repl: replicaSet, commit, rollback, watch: changeStreams, read: readPreference };

async function main() {
  const { client, db } = await connect();
  try {
    const collection = db.collection('students');
    await setup(collection);
    const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
    if (runAll(requested)) {
      await replicaSet(client);
      for (const name of ['commit', 'rollback', 'watch', 'read']) {
        console.log();
        await sections[name](collection);
      }
      return;
    }
    for (const name of requested) {
      if (!sections[name]) throw new Error(`Неизвестный раздел: ${name}`);
      await sections[name](name === 'repl' ? client : collection);
      if (requested.length > 1) console.log();
    }
  } finally {
    await close(client);
  }
}

function runAll(requested) {
  return !requested.length || requested.includes('all');
}

if (require.main === module) {
  main().catch(async error => {
    console.error(`✖ Ошибка: ${error.message}`);
    await close();
    process.exitCode = 1;
  });
}
