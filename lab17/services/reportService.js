'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { student } = require('./studentService');
const { verbose, dry } = require('../utils/log');

const ALLOWED_TYPES = ['html', 'pdf', 'json', 'csv'];

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

function render(type) {
  const data = {
    student: student.fullName,
    group: student.group,
    lab: student.lab,
    generatedAt: new Date().toISOString(),
  };

  switch (type) {
    case 'json':
      return JSON.stringify(data, null, 2);
    case 'csv':
      return `field,value\nstudent,${data.student}\ngroup,${data.group}\nlab,${data.lab}\n`;
    case 'pdf':
      // Минимальный PDF-документ с текстом отчёта.
      return [
        '%PDF-1.4',
        '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
        '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
        '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>endobj',
        '4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj',
        '5 0 obj<</Length 65>>stream',
        'BT /F1 18 Tf 72 780 Td (Lab 17 - ' + student.group + ' - ' + student.fullName + ') Tj ET',
        'endstream endobj',
        'trailer<</Root 1 0 R>>',
        '%%EOF',
      ].join('\n');
    default:
      return `<!DOCTYPE html>\n<html lang="ru">\n<head><meta charset="utf-8"><title>Лабораторная работа ${data.lab}</title></head>\n<body>\n<h1>Лабораторная работа ${data.lab}</h1>\n<p>Группа: ${data.group}</p>\n<p>Студент: ${data.student}</p>\n</body>\n</html>\n`;
  }
}

function generateReport(options) {
  const type = options.type || 'html';

  if (!ALLOWED_TYPES.includes(type)) {
    throw new ValidationError(
      `Ошибка: недопустимый тип отчёта "${type}".\nДопустимые значения: ${ALLOWED_TYPES.join(', ')}`,
    );
  }

  const output = options.output || `./output.${type}`;
  const target = path.resolve(output);

  verbose('Запуск генерации отчёта...');
  verbose(`Тип отчёта: ${type}`);
  verbose(`Путь сохранения: ${output}`);

  if (options.dryRun) {
    dry(`Будет сгенерирован отчёт типа: ${type}`);
    dry(`Файл будет сохранён в: ${output}`);
    dry('Действия не выполнены (режим проверки)');
    return null;
  }

  if (fs.existsSync(target) && !options.force) {
    throw new Error(
      `Ошибка: файл "${output}" уже существует. Используйте --force для перезаписи.`,
    );
  }

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, render(type), 'utf8');
  console.log(`Отчёт успешно сгенерирован: ${output}`);
  return target;
}

module.exports = { generateReport, ALLOWED_TYPES, ValidationError };
