'use strict';

const { generateReport } = require('../services/reportService');

function registerGenerateCommand(program) {
  program
    .command('generate')
    .description('сгенерировать отчёт')
    .option('-t, --type <type>', 'тип отчёта (по умолчанию: "html")', 'html')
    .option('-o, --output <path>', 'путь для сохранения')
    .option('-f, --force', 'перезаписать существующий файл')
    .option('--dry-run', 'показать что будет сделано без выполнения')
    .action((options) => {
      generateReport(options);
    });
}

module.exports = { registerGenerateCommand };
