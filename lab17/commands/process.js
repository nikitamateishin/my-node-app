'use strict';

const { processFiles } = require('../services/fileService');
const { demoColors } = require('../utils/output');

function registerProcessCommand(program) {
  program
    .command('process')
    .description('обработать файлы с форматированным выводом')
    .option('-f, --files <files...>', 'список файлов для обработки')
    .option('--progress', 'показывать прогресс-бар')
    .option('--quiet', 'не выводить данные в stdout (Silence is Golden)')
    .action(async (options) => {
      const files = options.files || [];
      if (!files.length) {
        throw new Error('Ошибка: не указаны файлы. Использование: my-cli process --files <files...>');
      }
      const result = await processFiles(files, options);
      if (result.skipped.length) {
        process.exitCode = 1;
      }
    });

  program
    .command('colors')
    .description('демонстрация цветного вывода (chalk)')
    .action(() => {
      demoColors();
    });
}

module.exports = { registerProcessCommand };
