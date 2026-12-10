'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { success, warning, failure, out, log } = require('../utils/output');
const { withSpinner } = require('../utils/spinner');
const { runProgressBar } = require('../utils/progress');

async function processFiles(files, options = {}) {
  const processed = [];
  const skipped = [];

  const handle = (file) => {
    const target = path.resolve(process.cwd(), file);
    if (!fs.existsSync(target)) {
      skipped.push(file);
      log(failure(`✖ Файл ${file} не найден`));
      return;
    }
    const size = fs.statSync(target).size;
    processed.push({ file, size });
    if (!options.quiet) {
      log(success(`✔ Файл ${file} обработан (${size} байт)`));
    }
  };

  const run = () => {
    if (options.progress) {
      runProgressBar(files, handle);
    } else {
      files.forEach(handle);
    }
    return { processed, skipped };
  };

  let result;
  if (options.quiet) {
    // "Silence is Golden": успешная работа без данных ничего не выводит.
    result = run();
  } else {
    result = await withSpinner('Обработка файлов...', async (spinner) => {
      spinner.text = 'Обработка файлов...';
      return run();
    });
    if (result.skipped.length) {
      log(warning(`⚠ Пропущено ${result.skipped.length} файл(ов)`));
    } else {
      log(success('✔ Файлы найдены и обработаны'));
    }
    log(success('✔ Обработка завершена'));
  }

  const payload = {
    processed: result.processed,
    skipped: result.skipped,
    total: files.length,
    output: 'output.json',
  };
  fs.writeFileSync(path.resolve(__dirname, '..', 'output.json'), JSON.stringify(payload, null, 2));

  // Данные -> stdout, логи и ошибки -> stderr.
  if (!options.quiet) {
    out('Результат сохранён: output.json');
    out(JSON.stringify(payload, null, 2));
  }

  return result;
}

module.exports = { processFiles };
