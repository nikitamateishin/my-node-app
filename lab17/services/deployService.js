'use strict';

const { createPromptModule } = require('inquirer');
const { CliError } = require('../utils/errors');
const { withSpinner } = require('../utils/spinner');
const { success, warning, log } = require('../utils/output');

async function deployProject(options = {}) {
  const env = options.env || 'development';

  if (env === 'production' && !options.force) {
    if (process.stdin.isTTY) {
      const answer = await createPromptModule()([
        {
          type: 'confirm',
          name: 'confirm',
          message: '⚠ Вы собираетесь развернуть проект в production! Продолжить?',
          default: false,
        },
      ]);
      if (!answer.confirm) {
        throw new CliError('развёртывание отменено пользователем');
      }
    } else {
      throw new CliError(
        'для развёртывания в production требуется подтверждение',
        { hint: 'Используйте --force или запустите в интерактивном терминале' },
      );
    }
  }

  if (env === 'production') {
    log(warning('⚠ Вы собираетесь развернуть проект в production!'));
  }

  return withSpinner('Развёртывание...', async () => {
    const url = `https://my-app.example.com`;
    log(success('✔ Развёрнуто успешно'));
    console.log(`URL: ${url}`);
    return { env, url };
  });
}

module.exports = { deployProject };
