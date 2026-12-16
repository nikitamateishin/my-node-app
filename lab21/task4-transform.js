'use strict';

const { Readable, Writable, Transform, pipeline } = require('stream');

const GROUP = '478';
const STUDENT = 'Матеишин Никита Анатольевич';

function run(...streams) {
  return new Promise((resolve, reject) => {
    pipeline(...streams, (err) => (err ? reject(err) : resolve()));
  });
}

class UpperCaseTransform extends Transform {
  _transform(chunk, encoding, callback) {
    const text = chunk.toString();
    const result = `[${GROUP}] ${text.toUpperCase()}`;
    console.log(`Вход: "${text}"`);
    console.log(`Выход: "${result}"`);
    callback(null, result);
  }
}

class JsonParserTransform extends Transform {
  constructor() {
    super({ readableObjectMode: true });
  }

  _transform(chunk, encoding, callback) {
    try {
      callback(null, JSON.parse(chunk.toString()));
    } catch (err) {
      callback(new Error(`Невалидный JSON: ${chunk}`));
    }
  }
}

class FilterTransform extends Transform {
  constructor(predicate) {
    super({ objectMode: true });
    this.predicate = predicate;
  }

  _transform(obj, encoding, callback) {
    if (this.predicate(obj)) {
      callback(null, obj);
    } else {
      console.log(`[FILTER] Отброшен объект id=${obj.id} (группа ${obj.group})`);
      callback();
    }
  }
}

class CollectWritable extends Writable {
  constructor(label) {
    super({ objectMode: true });
    this.label = label;
    this.items = [];
  }

  _write(obj, encoding, callback) {
    this.items.push(obj);
    callback();
  }
}

(async () => {
  console.log('=== Демонстрация Transform-потока ===');
  await run(
    Readable.from(['группа ббмо-01-23', 'студент иванов']),
    new UpperCaseTransform(),
    new Writable({ write(chunk, enc, cb) { cb(); } }),
  );

  console.log('\n=== Демонстрация JsonParserTransform ===');
  const jsonLines = [
    '{"id":1,"name":"Иван","group":"478"}',
    '{"id":2,"name":"Мария","group":"479"}',
    '{"id":3,"name":"Петр","group":"478"}',
  ];
  const parsed = new CollectWritable('parsed');
  await run(Readable.from(jsonLines), new JsonParserTransform(), parsed);
  parsed.items.forEach((obj) => console.log('[OBJECT]', obj));

  console.log('\n=== Демонстрация FilterTransform ===');
  console.log('После фильтрации (только группа 478):');
  const filtered = new CollectWritable('filtered');
  await run(
    Readable.from(parsed.items, { objectMode: true }),
    new FilterTransform((o) => o.group === GROUP),
    filtered,
  );
  filtered.items.forEach((obj) => console.log('[OBJECT]', obj));

  console.log('\n=== Демонстрация Object Mode ===');
  const sourceObjects = [
    { id: 1, name: 'Иван', group: '478' },
    { id: 2, name: 'Мария', group: '479' },
    { id: 3, name: 'Петр', group: '478' },
  ];
  const objects = new CollectWritable('objects');
  await run(
    Readable.from(sourceObjects, { objectMode: true }),
    new FilterTransform((o) => o.group === GROUP),
    objects,
  );
  console.log(`[OBJECT] Принято объектов Writable: ${objects.items.length}`);
  objects.items.forEach((obj) => console.log('[OBJECT]', obj));

  console.log('\n=== Демонстрация async iterator ===');
  const asyncReadable = Readable.from(['Данные 1', 'Данные 2', 'Данные 3']);
  let n = 0;
  for await (const chunk of asyncReadable) {
    console.log(`[ASYNC] Получен чанк ${++n}: "${chunk}"`);
  }
  console.log('[ASYNC] Поток завершён');

  console.log('\n=== Цепочка Transform ===');
  console.log('Читаем → UpperCase → Filter → Записываем');
  const lines = [];
  for (let i = 1; i <= 10; i++) {
    lines.push(`Студент ${i} группа ${i % 3 === 0 ? '479' : GROUP} ${STUDENT}`);
  }
  let processed = 0;
  let filteredCount = 0;
  const counter = new Writable({
    write(chunk, enc, cb) {
      filteredCount++;
      cb();
    },
  });
  await run(
    Readable.from(lines),
    new Transform({
      transform(chunk, enc, cb) {
        processed++;
        cb(null, chunk);
      },
    }),
    new Transform({
      transform(chunk, enc, cb) {
        cb(null, `[${GROUP}] ${chunk.toString().toUpperCase()}`);
      },
    }),
    new Transform({
      transform(chunk, enc, cb) {
        if (chunk.toString().includes(`ГРУППА ${GROUP}`)) cb(null, chunk);
        else cb();
      },
    }),
    counter,
  );
  console.log(`✔ Обработано ${processed} строк, отфильтровано ${filteredCount}`);
})().catch((err) => {
  console.error('[ERROR]', err);
  process.exitCode = 1;
});
