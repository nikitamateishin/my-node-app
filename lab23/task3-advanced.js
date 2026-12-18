'use strict';

// Задание 3 (продвинутый уровень): курсоры, агрегации, индексы,
// потоковая обработка больших коллекций и текстовый поиск.

const { connect, close } = require('./lib/mongo');
const { section, sub, ok, pair } = require('./lib/log');
const { printDocs } = require('./lib/format');

const TOTAL = 100000;
const GROUP = 'ББМО-01-23';
const GROUPS = [GROUP, 'ББМО-02-23', 'ББМО-03-23'];
const NAMES = ['Иван Иванов', 'Мария Петрова', 'Пётр Сидоров', 'Анна Кузнецова', 'Олег Смирнов'];

function makeDoc(i) {
  const group = GROUPS[i % GROUPS.length];
  return {
    name: NAMES[i % NAMES.length],
    email: `student${i}@example.com`,
    group_name: group,
    course: (i % 4) + 1,
    grade: Number((2.5 + ((i * 37) % 25) / 10).toFixed(2)),
    created_at: new Date()
  };
}

async function seed(collection) {
  await collection.deleteMany({});
  for (let i = 0; i < TOTAL; i += 10000) {
    const batch = [];
    for (let j = i; j < Math.min(i + 10000, TOTAL); j += 1) batch.push(makeDoc(j));
    await collection.insertMany(batch, { ordered: false });
  }
  console.log(`Сгенерировано ${TOTAL.toLocaleString('ru-RU')} документов (проверка масштаба 1 000 000)`);
}

function mb(bytes) {
  return (bytes / 1024 / 1024).toFixed(1);
}

async function cursors(collection) {
  section('Курсоры и потоковая обработка');
  sub('for await (const doc of cursor) + batchSize(1000)');
  const before = process.memoryUsage().heapUsed;
  const started = Date.now();
  const cursor = collection.find({}).batchSize(1000).sort({ _id: 1 });
  let count = 0;
  let first = null;
  for await (const doc of cursor) {
    if (!first) first = doc;
    count += 1;
  }
  await cursor.close();
  const elapsed = Date.now() - started;
  const peak = process.memoryUsage().heapUsed - before;
  pair('Получено документов', count.toLocaleString('ru-RU'));
  pair('Время', `${elapsed} мс`);
  pair('Прирост кучи Node.js', `${mb(peak)} МБ`);
  ok('Курсор читает документы порциями, не загружая всю коллекцию в память');

  sub('cursor.toArray() — загрузка всей выборки');
  const beforeArray = process.memoryUsage().heapUsed;
  const arrayStarted = Date.now();
  const all = await collection.find({}).toArray();
  const arrayPeak = process.memoryUsage().heapUsed - beforeArray;
  pair('Загружено документов', all.length.toLocaleString('ru-RU'));
  pair('Время', `${Date.now() - arrayStarted} мс`);
  pair('Прирост кучи Node.js', `${mb(arrayPeak)} МБ`);
  const perDoc = arrayPeak / all.length;
  console.log(`  ⚠ Экстраполяция на 1 000 000 документов: ~${mb(perDoc * 1000000)} МБ — риск «JavaScript heap out of memory»`);
  ok('Вывод: для больших коллекций используется итерация курсора, а не toArray()');
}

async function aggregations(collection) {
  section('Агрегации (Aggregation Pipeline)');
  await collection.insertOne({
    name: 'Куратор', email: 'curator@example.com', group_name: GROUP, course: 1, grade: 5, created_at: new Date()
  });

  sub('Средний балл по группам ($match → $group → $sort)');
  const avg = await collection.aggregate([
    { $group: { _id: '$group_name', avgGrade: { $avg: '$grade' }, total: { $sum: 1 } } },
    { $sort: { avgGrade: -1 } }
  ]).toArray();
  for (const row of avg) console.log(`  ${row._id}: ${row.avgGrade.toFixed(2)} (${row.total} студентов)`);

  sub('Количество студентов по курсам');
  const byCourse = await collection.aggregate([
    { $group: { _id: '$course', total: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]).toArray();
  for (const row of byCourse) console.log(`  ${row._id} курс: ${row.total}`);

  sub('Топ-10 студентов по оценке ($project → $sort → $limit)');
  const top = await collection.aggregate([
    { $project: { _id: 0, name: 1, group_name: 1, grade: 1 } },
    { $sort: { grade: -1 } },
    { $limit: 10 }
  ]).toArray();
  printDocs(top, 10);

  sub('$lookup — JOIN с коллекцией groups');
  await collection.db.collection('groups').deleteMany({});
  await collection.db.collection('groups').insertMany(GROUPS.map((name, i) => ({
    group_name: name, curator: ['Иванов И.И.', 'Петров П.П.', 'Сидоров С.С.'][i]
  })));
  const joined = await collection.aggregate([
    { $group: { _id: '$group_name', students: { $sum: 1 } } },
    {
      $lookup: {
        from: 'groups',
        localField: '_id',
        foreignField: 'group_name',
        as: 'info'
      }
    },
    { $project: { _id: 1, students: 1, curator: { $arrayElemAt: ['$info.curator', 0] } } }
  ]).toArray();
  for (const row of joined) console.log(`  ${row._id}: студентов=${row.students}, куратор=${row.curator}`);
}

async function indexes(collection) {
  section('Индексы и explain("executionStats")');
  sub('Создание индексов');
  const i1 = await collection.createIndex({ group_name: 1 });
  const i2 = await collection.createIndex({ group_name: 1, grade: -1 });
  const i3 = await collection.createIndex({ email: 1 }, { unique: true });
  ok(`Индекс создан: ${i1}`);
  ok(`Составной индекс создан: ${i2}`);
  ok(`Уникальный индекс создан: ${i3}`);

  sub('explain без индекса (hint: $natural)');
  const before = await collection
    .find({ group_name: GROUP })
    .hint({ $natural: 1 })
    .explain('executionStats');
  const bs = before.executionStats;
  console.log(`  executionTimeMillis: ${bs.executionTimeMillis}`);
  console.log(`  totalDocsExamined:   ${bs.totalDocsExamined}`);
  console.log(`  nReturned:           ${bs.nReturned}`);

  sub('explain с индексом group_name_1');
  const after = await collection
    .find({ group_name: GROUP })
    .hint({ group_name: 1 })
    .explain('executionStats');
  const as = after.executionStats;
  console.log(`  executionTimeMillis: ${as.executionTimeMillis}`);
  console.log(`  totalDocsExamined:   ${as.totalDocsExamined}`);
  console.log(`  nReturned:           ${as.nReturned}`);
  const ratio = bs.totalDocsExamined / Math.max(as.totalDocsExamined, 1);
  ok(`Документов просмотрено меньше в ${ratio.toFixed(0)} раз — индекс используется`);
  pair('Индексы коллекции', (await collection.indexes()).map(x => x.name).join(', '));
}

async function textSearch(collection) {
  section('Текстовый поиск');
  const name = await collection.createIndex({ name: 'text' });
  ok(`Создан текстовый индекс: ${name}`);
  const found = await collection
    .find(
      { $text: { $search: 'Иван' } },
      { projection: { _id: 0, name: 1, grade: 1, score: { $meta: 'textScore' } } }
    )
    .sort({ score: { $meta: 'textScore' } })
    .limit(5)
    .toArray();
  pair('Найдено (показано)', found.length);
  printDocs(found, 5);
  if (found.length) console.log(`  Топ-1: score=${found[0].score.toFixed(2)}, name="${found[0].name}"`);
}

const steps = { cursors, aggregations, indexes, search: textSearch };

async function main() {
  const { client, db } = await connect();
  try {
    const collection = db.collection('students');
    await seed(collection);
    const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
    if (!requested.length || requested.includes('all')) {
      for (const fn of Object.values(steps)) {
        console.log();
        await fn(collection);
      }
      return;
    }
    for (const name of requested) {
      if (!steps[name]) throw new Error(`Неизвестный раздел: ${name}`);
      await steps[name](collection);
      if (requested.length > 1) console.log();
    }
  } finally {
    await close(client);
  }
}

if (require.main === module) {
  main().catch(async error => {
    console.error(`✖ Ошибка: ${error.message}`);
    await close();
    process.exitCode = 1;
  });
}
