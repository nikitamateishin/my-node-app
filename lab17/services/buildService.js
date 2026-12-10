'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { CliError } = require('../utils/errors');
const { withSpinner } = require('../utils/spinner');
const { success, log } = require('../utils/output');

function buildProject(options = {}) {
  const configPath = path.resolve(process.cwd(), options.config || 'config.json');

  if (!fs.existsSync(configPath)) {
    throw new CliError('файл конфигурации не найден', {
      hint: 'Укажите путь через --config',
      details: `${path.basename(configPath)} отсутствует в корне проекта`,
    });
  }

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const name = config.name || 'my-app';
  const content = `// Сборка проекта ${name}\n// Сгенерировано CLI my-cli (лабораторная работа №17)\nmodule.exports = { name: '${name}' };\n`;

  if (options.dryRun) {
    log(`[DRY-RUN] Будет создан файл: dist/${name}.js`);
    return { target: `dist/${name}.js`, dryRun: true };
  }

  const start = Date.now();
  return withSpinner('Сборка проекта...', async () => {
    const target = path.resolve(__dirname, '..', 'dist', `${name}.js`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
    const seconds = ((Date.now() - start) / 1000).toFixed(1);
    log(success(`✔ Сборка завершена за ${seconds}s`));
    log(`Результат: dist/${name}.js`);
    return { target, seconds, dryRun: false };
  });
}

module.exports = { buildProject };
