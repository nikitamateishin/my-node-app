'use strict';

const { Readable } = require('stream');

const GROUP = '478';
const STUDENT = 'Матеишин Никита Анатольевич';

console.log('=== Демонстрация Readable-потока ===');

const chunks = [
  `Группа: ${GROUP}`,
  `Студент: ${STUDENT}`,
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js',
];

let index = 0;
let received = 0;

const readable = new Readable({
  encoding: 'utf8',
  // Маленький highWaterMark, чтобы данные приходили по частям
  highWaterMark: 16,
  read(size) {
    // Имитируем асинхронную генерацию данных по частям
    setTimeout(() => {
      if (index < chunks.length) {
        const chunk = chunks[index++];
        console.log(`[READ] Сгенерирован чанк ${index}: "${chunk}"`);
        this.push(chunk);
      } else {
        this.push(null); // конец потока
      }
    }, 100);
  },
});

readable.on('data', (chunk) => {
  received++;
  console.log(`[CHUNK ${received}] ${chunk}`);
});

readable.on('end', () => {
  console.log('[END] Поток завершён');
  console.log(`Всего получено чанков: ${received}`);
  console.log(`Общий размер данных: ${Buffer.byteLength(chunks.join(''), 'utf8')} байт`);
});

readable.on('error', (err) => {
  console.error('[ERROR] Ошибка потока:', err.message);
});
