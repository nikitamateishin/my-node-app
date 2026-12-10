'use strict';

const fs = require('node:fs');
const path = require('node:path');

const PROJECT_TYPES = {
  web: 'Web-приложение',
  cli: 'CLI-утилита',
  library: 'Библиотека',
  microservice: 'Микросервис',
};

const EXTRA_OPTIONS = ['typescript', 'eslint', 'prettier', 'jest'];

const EXTRA_LABELS = {
  typescript: 'TypeScript',
  eslint: 'ESLint',
  prettier: 'Prettier',
  jest: 'Jest',
};

function readStdinLine() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data.split(/\r?\n/)[0].trim()));
    process.stdin.resume();
  });
}

async function collectProjectOptions(cliOptions) {
  const interactive = cliOptions.interactive !== false && Boolean(process.stdin.isTTY);

  if (interactive) {
    const { createPromptModule } = require('inquirer');
    const prompt = createPromptModule();
    const answers = await prompt([
      {
        type: 'input',
        name: 'name',
        message: 'Введите название проекта:',
        default: 'my-project',
      },
      {
        type: 'list',
        name: 'type',
        message: 'Выберите тип проекта:',
        choices: Object.entries(PROJECT_TYPES).map(([value, name]) => ({ name, value })),
      },
      {
        type: 'checkbox',
        name: 'selected',
        message: 'Выберите дополнительные опции:',
        choices: EXTRA_OPTIONS.map((value) => ({ name: EXTRA_LABELS[value], value })),
      },
      {
        type: 'confirm',
        name: 'git',
        message: 'Использовать Git?',
        default: true,
      },
      {
        type: 'password',
        name: 'token',
        message: 'Введите токен доступа:',
        mask: '*',
      },
    ]);

    return {
      name: answers.name || cliOptions.name,
      type: answers.type || cliOptions.type,
      selected: answers.selected,
      git: answers.git,
      token: answers.token,
    };
  }

  const options = { ...cliOptions, selected: [] };

  // Данные через конвейер: первая строка stdin используется как имя проекта.
  if (!options.name && !process.stdin.isTTY) {
    const pipedName = await readStdinLine();
    if (pipedName) {
      options.name = pipedName;
    }
  }

  if (!options.name && !options.type) {
    throw new Error('Ошибка: в неинтерактивном режиме необходимо указать --name и --type');
  }
  if (!options.name) {
    throw new Error('Ошибка: недостаточно данных. Укажите --name');
  }
  if (!options.type) {
    throw new Error('Ошибка: недостаточно данных. Укажите --type');
  }

  for (const option of EXTRA_OPTIONS) {
    if (cliOptions[option]) {
      options.selected.push(option);
    }
  }
  options.git = Boolean(cliOptions.git);

  return options;
}

function initProject(options) {
  if (!PROJECT_TYPES[options.type]) {
    throw new Error(
      `Ошибка: недопустимый тип проекта "${options.type}". Допустимые значения: ${Object.keys(PROJECT_TYPES).join(', ')}`,
    );
  }

  const target = path.resolve(__dirname, '..', 'generated', options.name);
  fs.mkdirSync(path.join(target, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(target, 'package.json'),
    JSON.stringify({ name: options.name, version: '1.0.0', type: options.type }, null, 2),
  );
  fs.writeFileSync(
    path.join(target, 'README.md'),
    `# ${options.name}\n\nТип: ${PROJECT_TYPES[options.type]}\nОпции: ${(options.selected || []).join(', ') || 'нет'}\nGit: ${options.git ? 'да' : 'нет'}\n`,
  );

  return {
    name: options.name,
    typeLabel: PROJECT_TYPES[options.type],
    selected: options.selected || [],
    git: Boolean(options.git),
    target,
  };
}

function formatSuccess(result) {
  return [
    `✓ Проект "${result.name}" успешно инициализирован!`,
    `  Тип: ${result.typeLabel}`,
    `  Опции: ${result.selected.map((item) => EXTRA_LABELS[item] || item).join(', ') || 'нет'}`,
    `  Git: ${result.git ? 'да' : 'нет'}`,
  ].join('\n');
}

module.exports = {
  PROJECT_TYPES,
  EXTRA_OPTIONS,
  EXTRA_LABELS,
  collectProjectOptions,
  initProject,
  formatSuccess,
};
