'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { withSpinner } = require('../utils/spinner');
const { success, log } = require('../utils/output');

function runTests() {
  return withSpinner('Запуск тестов...', async () => {
    const root = path.resolve(__dirname, '..');
    const mocha = path.join(root, 'node_modules', 'mocha', 'bin', 'mocha.js');
    const result = spawnSync(
      process.execPath,
      [mocha, 'tests/unit/*.test.js', '--reporter', 'json'],
      { cwd: root, encoding: 'utf8' },
    );

    const output = `${result.stdout || ''}${result.stderr || ''}`;
    // Модульные тесты тоже пишут в stdout, поэтому берём последний сбалансированный JSON-объект.
    const lastBrace = output.lastIndexOf('}');
    let depth = 0;
    let stats = null;
    for (let i = lastBrace; i >= 0; i -= 1) {
      if (output[i] === '}') depth += 1;
      if (output[i] === '{') {
        depth -= 1;
        if (depth === 0) {
          stats = JSON.parse(output.slice(i, lastBrace + 1));
          break;
        }
      }
    }
    if (!stats) {
      throw new Error('Не удалось получить результаты тестов');
    }
    log(success(`✔ Пройдено: ${stats.stats.passes}/${stats.stats.passes + stats.stats.failures} тестов`));
    log(success(`✔ Тесты завершены за ${stats.stats.duration} мс`));
    return stats;
  });
}

module.exports = { runTests };
