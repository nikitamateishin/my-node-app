'use strict';

// Задание 2 (средний уровень): CRUD-операции с коллекцией students.
// insertOne / insertMany, find с фильтром, сортировкой, пагинацией,
// проекции, updateOne / updateMany, deleteOne / deleteMany.

const { connect, close } = require('./lib/mongo');
const { section, sub, ok, pair } = require('./lib/log');
const { shortId, printDocs } = require('./lib/format');

const GROUP = 'ББМО-01-23';

async function withDb(title, fn) {
  const { client, db } = await connect();
  try {
    if (title) section(title);
    const collection = db.collection('students');
    await collection.deleteMany({});
    await collection.createIndex({ group_name: 1 });
    return await fn(collection);
  } finally {
    await close(client);
  }
}

function seed() {
  return [
    { name: 'Иван Иванов', group_name: GROUP, course: 2, grade: 4.5, created_at: new Date() },
    { name: 'Мария Петрова', group_name: GROUP, course: 1, grade: 3.8, created_at: new Date() },
    { name: 'Пётр Сидоров', group_name: GROUP, course: 2, grade: 4.2, created_at: new Date() },
    { name: 'Анна Кузнецова', group_name: 'ББМО-02-23', course: 3, grade: 4.9, created_at: new Date() },
    { name: 'Олег Смирнов', group_name: 'ББМО-02-23', course: 1, grade: 2.9, created_at: new Date() }
  ];
}

async function insert() {
  await withDb('Коллекция students (группа ББМО-01-23) — INSERT', async collection => {
    sub('insertOne');
    const one = await collection.insertOne(seed()[0]);
    ok(`Вставлен 1 документ: insertedId=${shortId(one.insertedId)}, acknowledged=${one.acknowledged}`);

    sub('insertMany');
    const many = await collection.insertMany(seed().slice(1));
    pair('insertedCount', many.insertedCount);
    pair('insertedIds', Object.values(many.insertedIds).map(shortId).join(', '));
    pair('Итого документов', await collection.countDocuments());
  });
}

async function select() {
  await withDb('SELECT / find', async collection => {
    await collection.insertMany(seed());

    sub('find({}) — все документы (курсор → toArray)');
    const all = await collection.find({}).toArray();
    pair('Всего документов', all.length);
    printDocs(all);

    sub(`find({ group_name: "${GROUP}" }) — фильтр`);
    const byGroup = await collection.find({ group_name: GROUP }).toArray();
    pair('Найдено', byGroup.length);
    printDocs(byGroup);

    sub('find().sort({ grade: -1 }).limit(3).skip(1) — сортировка и пагинация');
    const page = await collection.find({}).sort({ grade: -1 }).skip(1).limit(3).toArray();
    pair('Лимит 3, пропуск 1', page.length);
    printDocs(page);

    sub('findOne({ _id }) — один документ');
    const first = await collection.findOne({ name: 'Иван Иванов' });
    console.log(`  ${shortId(first._id)} → ${first.name}, grade=${first.grade}`);

    sub('Проекция { name: 1, grade: 1, _id: 0 }');
    const projected = await collection.find({}, { projection: { name: 1, grade: 1, _id: 0 } }).toArray();
    pair('Проекция', 'только name и grade, без _id');
    printDocs(projected);
    ok('Проекция уменьшает сетевой трафик по сравнению с полной выборкой');
  });
}

async function update() {
  await withDb('UPDATE', async collection => {
    const inserted = await collection.insertMany(seed());
    const id = inserted.insertedIds[0];

    sub('updateOne + $set');
    const one = await collection.updateOne({ _id: id }, { $set: { grade: 4.8 } });
    pair('matchedCount', one.matchedCount);
    pair('modifiedCount', one.modifiedCount);
    ok(`grade обновлён: ${(await collection.findOne({ _id: id })).grade}`);

    sub(`updateMany + $inc (group=${GROUP})`);
    const many = await collection.updateMany({ group_name: GROUP }, { $inc: { course: 1 } });
    pair('matchedCount', many.matchedCount);
    pair('modifiedCount', many.modifiedCount);

    sub('$unset и $push');
    await collection.updateOne({ _id: id }, { $unset: { created_at: '' }, $push: { tags: 'отличник' } });
    const updated = await collection.findOne({ _id: id });
    console.log(`  created_at=${updated.created_at}, tags=${JSON.stringify(updated.tags)}`);
  });
}

async function remove() {
  await withDb('DELETE', async collection => {
    const inserted = await collection.insertMany(seed());
    const id = inserted.insertedIds[0];

    sub('deleteOne');
    const one = await collection.deleteOne({ _id: id });
    pair('deletedCount', one.deletedCount);

    sub('deleteMany ({ grade: { $lt: 3 } })');
    const many = await collection.deleteMany({ grade: { $lt: 3 } });
    pair('deletedCount', many.deletedCount);
    pair('Осталось документов', await collection.countDocuments());
  });
}

const sections = { insert, select, update, delete: remove };

async function main() {
  const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
  if (!requested.length || requested.includes('all')) {
    for (const fn of Object.values(sections)) {
      await fn();
      console.log();
    }
    return;
  }
  for (const name of requested) {
    if (!sections[name]) throw new Error(`Неизвестный раздел: ${name}`);
    await sections[name]();
    if (requested.length > 1) console.log();
  }
}

if (require.main === module) {
  main().catch(async error => {
    console.error(`✖ Ошибка: ${error.message}`);
    await close();
    process.exitCode = 1;
  });
}
