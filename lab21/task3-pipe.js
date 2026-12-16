'use strict';

const fs = require('fs');
const path = require('path');
const { pipeline, Readable, Transform } = require('stream');

const DIR = __dirname;
const inputFile = path.join(DIR, 'input.txt');
const missingFile = path.join(DIR, 'missing.txt');

const sourceText = [
  'Группа: 478',
  'Студент: Матеишин Никита Анатольевич',
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js',
  'Node.js streams are powerful and efficient.',
].join('\n') + '\n';

fs.writeFileSync(inputFile, sourceText, 'utf8');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function pipeCopy(src, dest) {
  return new Promise((resolve, reject) => {
    const read = fs.createReadStream(src);
    const write = fs.createWriteStream(dest);
    read.on('error', reject);
    write.on('error', reject);
    write.on('finish', resolve);
    read.pipe(write);
  });
}

function pipelineCopy(src, dest) {
  return new Promise((resolve, reject) => {
    const read = fs.createReadStream(src);
    const write = fs.createWriteStream(dest);
    pipeline(read, write, (err) => (err ? reject(err) : resolve()));
  });
}

function uppercase() {
  return new Transform({
    transform(chunk, enc, cb) {
      cb(null, chunk.toString().toUpperCase());
    },
  });
}

function reverse() {
  return new Transform({
    transform(chunk, enc, cb) {
      cb(null, chunk.toString().split('').reverse().join(''));
    },
  });
}

(async () => {
  console.log('=== Демонстрация pipe() ===');
  console.log('Чтение: input.txt');
  const outPipe = path.join(DIR, 'output-pipe.txt');
  console.log('Запись: output-pipe.txt');
  await pipeCopy(inputFile, outPipe);
  console.log('✔ Копирование завершено');
  console.log(`Размер: ${fs.statSync(outPipe).size} байт`);

  console.log('\n=== Демонстрация pipe() с ошибкой ===');
  console.log('Чтение: missing.txt');
  const outPipeErr = path.join(DIR, 'output-pipe-error.txt');
  const readMissing = fs.createReadStream(missingFile);
  const destMissing = fs.createWriteStream(outPipeErr);
  readMissing.on('error', (err) => {
    console.log(`✖ Ошибка: ${err.code} — ${err.syscall} ${err.path}`);
  });
  readMissing.pipe(destMissing);
  await wait(200);
  console.log(`⚠ Внимание: целевой поток destroy = ${destMissing.destroyed}`);
  console.log('⚠ pipe() не закрыл целевой поток!');
  console.log('⚠ Возможна утечка памяти (нужен ручной destroy)');
  destMissing.destroy();

  console.log('\n=== Демонстрация pipeline() ===');
  console.log('Чтение: input.txt');
  const outPipeline = path.join(DIR, 'output-pipeline.txt');
  console.log('Запись: output-pipeline.txt');
  await pipelineCopy(inputFile, outPipeline);
  console.log('✔ Копирование завершено');
  console.log('✔ Содержимое совпадает с input.txt:',
    fs.readFileSync(inputFile, 'utf8') === fs.readFileSync(outPipeline, 'utf8'));

  console.log('\n=== Демонстрация pipeline() с ошибкой ===');
  console.log('Чтение: missing.txt');
  const outPipeErr2 = path.join(DIR, 'output-pipeline-error.txt');
  const readMissing2 = fs.createReadStream(missingFile);
  const destMissing2 = fs.createWriteStream(outPipeErr2);
  await new Promise((resolve) => {
    pipeline(readMissing2, destMissing2, (err) => {
      console.log(`✖ Ошибка: ${err.code} — ${err.syscall} ${err.path}`);
      console.log(`✔ Все потоки автоматически закрыты: read=${readMissing2.destroyed}, write=${destMissing2.destroyed}`);
      console.log('✔ Утечек нет');
      resolve();
    });
  });

  console.log('\n=== Цепочка потоков ===');
  const outChain = path.join(DIR, 'output-chain.txt');
  console.log('input.txt → uppercase → reverse → output-chain.txt');
  await new Promise((resolve, reject) => {
    pipeline(
      fs.createReadStream(inputFile),
      uppercase(),
      reverse(),
      fs.createWriteStream(outChain),
      (err) => (err ? reject(err) : resolve()),
    );
  });
  console.log('✔ Обработка завершена');
  console.log('\n--- Содержимое output-chain.txt ---');
  console.log(fs.readFileSync(outChain, 'utf8'));
})().catch((err) => {
  console.error('[ERROR]', err);
  process.exitCode = 1;
});
