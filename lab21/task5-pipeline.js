'use strict';

const fs = require('fs');
const path = require('path');
const { Readable, Writable, Transform } = require('stream');
const { pipeline } = require('stream/promises');

const DIR = __dirname;
const GROUP = '478';
const TOTAL = 10000;
const BATCH = 100;

const csvFile = path.join(DIR, 'students.csv');
const errorsFile = path.join(DIR, 'errors.log');

fs.writeFileSync(csvFile, 'id,name,group,course,grade,averageGrade\n', 'utf8');
fs.writeFileSync(errorsFile, '', 'utf8');

const names = ['Иван', 'Мария', 'Петр', 'Анна', 'Дмитрий', 'Елена', 'Сергей', 'Ольга'];
const surnames = ['Иванов', 'Петрова', 'Сидоров', 'Кузнецова', 'Смирнов', 'Попова'];

let seed = Number(GROUP);
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

const counters = { generated: 0, validated: 0, enriched: 0, filtered: 0, written: 0, errors: 0 };
let batches = 0;
let lastProgress = 0;
let drainLogged = false;
let backpressureLogged = false;

const startedAt = Date.now();

function logError(message) {
  const line = `[${new Date().toISOString()}] [${GROUP}] ${message}`;
  fs.appendFileSync(errorsFile, line + '\n', 'utf8');
  counters.errors++;
}

function makeStudent(id) {
  const name = `${names[Math.floor(rnd() * names.length)]} ${surnames[Math.floor(rnd() * surnames.length)]}`;
  const student = {
    id,
    name,
    group: GROUP,
    course: 1 + Math.floor(rnd() * 4),
    grade: Math.round((2 + rnd() * 3) * 10) / 10,
  };
  // Искусственные ошибки валидации (примерно 1 на 750 записей)
  if (id % 777 === 0) delete student.name;
  if (id % 888 === 0) student.grade = 'bad';
  return student;
}

function createSource(total, silent = false) {
  let generated = 0;
  return new Readable({
    objectMode: true,
    highWaterMark: BATCH,
    read() {
      // Всегда отдаём хотя бы один объект за вызов, иначе поток встанет
      do {
        if (generated >= total) {
          this.push(null);
          return;
        }
        // Генерация порциями по 100 объектов
        if (generated % BATCH === 0) {
          batches++;
          if (!silent && generated > 0 && generated % 2000 === 0) printProgress(generated);
        }
        const student = makeStudent(generated + 1);
        generated++;
        counters.generated++;
        this.push(student);
      } while (this.readableLength < BATCH);
    },
  });
}

function printProgress(n) {
  const pct = Math.floor((n / TOTAL) * 100);
  const filled = Math.floor((n / TOTAL) * 20);
  const bar = '█'.repeat(filled) + '░'.repeat(20 - filled);
  const sec = (Date.now() - startedAt) / 1000;
  const speed = Math.round(n / sec);
  console.log(`[PROGRESS] ${bar} ${pct}% | ${n}/${TOTAL} | ${speed} записей/сек`);
  lastProgress = n;
}

const validate = new Transform({
  objectMode: true,
  highWaterMark: BATCH,
  transform(obj, enc, cb) {
    if (!obj.name || typeof obj.grade !== 'number') {
      logError(`Ошибка валидации: id=${obj.id}, ${!obj.name ? 'отсутствует name' : 'некорректный grade'}`);
      cb(); // отбрасываем невалидную запись
    } else {
      counters.validated++;
      cb(null, obj);
    }
  },
});

const enrich = new Transform({
  objectMode: true,
  highWaterMark: BATCH,
  transform(obj, enc, cb) {
    obj.averageGrade = Math.round(((obj.grade + rnd() * 1.5 - 0.75) * 10)) / 10;
    counters.enriched++;
    cb(null, obj);
  },
});

const gradeFilter = new Transform({
  objectMode: true,
  highWaterMark: BATCH,
  transform(obj, enc, cb) {
    if (obj.grade > 3) {
      counters.filtered++;
      cb(null, obj);
    } else {
      cb();
    }
  },
});

const format = new Transform({
  readableObjectMode: false,
  writableObjectMode: true,
  highWaterMark: BATCH,
  transform(obj, enc, cb) {
    cb(null, `${obj.id},${obj.name},${obj.group},${obj.course},${obj.grade},${obj.averageGrade}\n`);
  },
});

const sink = new Writable({
  highWaterMark: 16,
  decodeStrings: false,
  write(chunk, enc, cb) {
    counters.written++;
    fs.appendFileSync(csvFile, chunk, 'utf8');
    if (!backpressureLogged && this.writableLength >= this.writableHighWaterMark) {
      backpressureLogged = true;
      console.log(`[BACKPRESSURE] Writable переполнен на ${counters.written}-й записи`);
      console.log('[BACKPRESSURE] Пауза 50 мс');
      return setTimeout(cb, 50);
    }
    cb();
  },
});

sink.on('drain', () => {
  if (!drainLogged) {
    drainLogged = true;
    console.log('[DRAIN] Продолжаем запись');
  }
});

[validate, enrich, gradeFilter, format, sink].forEach((stream) => {
  stream.on('error', (err) => logError(`Ошибка потока: ${err.message}`));
});

async function mainPipeline() {
  await pipeline(createSource(TOTAL), validate, enrich, gradeFilter, format, sink);
  printProgress(TOTAL);
}

async function timeoutDemo() {
  console.log('\n=== Отмена по таймауту ===');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1000);
  let cancelled = false;

  const slow = new Transform({
    objectMode: true,
    transform(obj, enc, cb) {
      setTimeout(() => cb(null, obj), 20);
    },
  });
  const nullSink = new Writable({
    objectMode: true,
    write(obj, enc, cb) { cb(); },
  });
  const source = createSource(500, true);

  console.log('Запуск с таймаутом 1 сек...');
  try {
    await pipeline(source, slow, nullSink, { signal: controller.signal });
  } catch (err) {
    cancelled = true;
    console.log(err.name === 'AbortError' || controller.signal.aborted
      ? '✖ Таймаут! Обработка отменена'
      : `✖ Ошибка: ${err.message}`);
  } finally {
    clearTimeout(timer);
  }
  console.log(`✔ Все потоки корректно закрыты: source=${source.destroyed}, slow=${slow.destroyed}, sink=${nullSink.destroyed}`);
  console.log(`✔ Ресурсы освобождены (отмена: ${cancelled})`);
}

async function asyncIteratorDemo() {
  console.log('\n=== Сравнение с async iterator ===');
  const t0 = Date.now();
  let count = 0;
  const source = createSource(TOTAL, true);
  for await (const student of source) {
    if (student.name && typeof student.grade === 'number' && student.grade > 3) count++;
  }
  const sec = (Date.now() - t0) / 1000;
  console.log(`[ASYNC] Обработано: ${count} записей за ${sec.toFixed(2)} сек`);
  console.log(`Скорость: ${Math.round(count / sec)} записей/сек`);
}

(async () => {
  console.log(`=== Конвейер обработки данных (группа ${GROUP}) ===`);
  console.log(`Источник: ${TOTAL} студентов`);
  console.log('Фильтр: оценка > 3');

  await mainPipeline();

  const elapsed = (Date.now() - startedAt) / 1000;
  console.log('\n=== Результаты ===');
  console.log(`Всего сгенерировано: ${counters.generated}`);
  console.log(`Прошло валидацию: ${counters.validated}`);
  console.log(`Обогащено: \t${counters.enriched}`);
  console.log(`Отфильтровано: \t${counters.filtered}`);
  console.log(`Записано в CSV: \t${counters.written}`);
  console.log(`Ошибок: \t${counters.errors}`);
  console.log(`Время выполнения: ${elapsed.toFixed(2)} сек`);
  console.log(`Средняя скорость: ${Math.round(counters.written / elapsed)} записей/сек`);
  console.log(`Файл: students.csv (${(fs.statSync(csvFile).size / 1024 / 1024).toFixed(2)} МБ), порций: ${batches}`);

  console.log('\n=== Демонстрация backpressure ===');
  console.log(`[BACKPRESSURE] Запись приостанавливалась: ${backpressureLogged ? 'да' : 'нет'}`);
  console.log(`[DRAIN] Буфер освобождался: ${drainLogged ? 'да' : 'нет'}`);

  await timeoutDemo();
  await asyncIteratorDemo();

  console.log('\nСодержимое students.csv (первые 6 строк):');
  console.log(fs.readFileSync(csvFile, 'utf8').split('\n').slice(0, 6).join('\n'));
  console.log('\nСодержимое errors.log (первые 3 строки):');
  console.log(fs.readFileSync(errorsFile, 'utf8').split('\n').slice(0, 3).join('\n'));
})().catch((err) => {
  console.error('[ERROR]', err);
  process.exitCode = 1;
});
