'use strict';

const { convertFile } = require('../services/convertService');

function registerConvertCommand(program) {
  program
    .command('convert')
    .description('конвертировать файл')
    .option('-i, --input <path>', 'входной файл')
    .option('-o, --output <path>', 'выходной файл')
    .option('-f, --format <format>', 'формат результата (json, csv)', 'json')
    .action((options) => {
      convertFile(options);
    });
}

module.exports = { registerConvertCommand };
