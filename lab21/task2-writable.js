'use strict';

const { Writable } = require('stream');

const GROUP = '478';
const STUDENT = 'Матеишин Никита Анатольевич';

console.log('=== Демонстрация Writable-потока ===');

let written = 0;
let paused = false;

const writable = new Writable({
  decodeStrings: false,
  // Маленький буфер, чтобы показать backpressure
  highWaterMark: 16,

  write(chunk, encoding, callback) {
    written++;
    console.log(`[WRITE] ${chunk}`);

    // Имитируем задержку обработки
    setTimeout(() => {
      console.log(`[WRITE DONE] Обработан чанк ${written}`);
      callback();
    }, 150);
  },
});

writable.on('drain', () => {
  console.log('[DRAIN] Буфер освобождён, продолжаем запись');
  paused = false;
  writeNext();
});

writable.on('finish', () => {
  console.log('[FINISH] Все данные записаны');
  console.log(`Всего записано: ${written} чанка`);
});

writable.on('error', (err) => {
  console.error('[ERROR] Ошибка записи:', err.message);
});

const data = [
  `Группа: ${GROUP}`,
  `Студент: ${STUDENT}`,
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js',
];

let index = 0;

function writeNext() {
  while (index < data.length) {
    const ok = writable.write(data[index++]);
    console.log(`write() вернул: ${ok}${ok ? '' : ' <- буфер переполнен!'}`);
    if (!ok) {
      paused = true;
      console.log('[BACKPRESSURE] Ждём событие drain...');
      return; // ждём drain, чтобы продолжить
    }
  }
  writable.end();
}

console.log(`highWaterMark = ${writable.writableHighWaterMark}`);
writeNext();
