'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { verbose } = require('../utils/log');

function convertFile(options) {
  const { input, output, format = 'json' } = options;
  if (!input) {
    throw new Error('Ошибка: не указан входной файл (--input).');
  }
  if (!['json', 'csv'].includes(format)) {
    throw new Error(`Ошибка: недопустимый формат "${format}". Допустимые значения: json, csv`);
  }

  const source = path.resolve(input);
  const target = path.resolve(output || `${input}.${format}`);

  verbose(`Конвертация ${input} -> ${target} (${format})`);

  if (!fs.existsSync(source)) {
    throw new Error(`Ошибка: файл "${input}" не найден.`);
  }

  const lines = fs.readFileSync(source, 'utf8').split(/\r?\n/).filter(Boolean);
  const content =
    format === 'json'
      ? JSON.stringify({ source: input, lines }, null, 2)
      : `line,content\n${lines.map((line, i) => `${i + 1},"${line.replace(/"/g, '""')}"`).join('\n')}\n`;

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
  console.log(`Файл сконвертирован: ${output || path.basename(target)}`);
  return target;
}

module.exports = { convertFile };
