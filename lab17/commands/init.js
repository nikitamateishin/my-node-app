'use strict';

const {
  collectProjectOptions,
  initProject,
  formatSuccess,
} = require('../services/projectService');

function registerInitCommand(program) {
  program
    .command('init')
    .description('инициализировать проект в интерактивном или автоматическом режиме')
    .option('-n, --name <name>', 'название проекта')
    .option('-t, --type <type>', 'тип проекта (web, cli, library, microservice)')
    .option('--typescript', 'добавить TypeScript')
    .option('--eslint', 'добавить ESLint')
    .option('--prettier', 'добавить Prettier')
    .option('--jest', 'добавить Jest')
    .option('--git', 'инициализировать Git')
    .option('--token <token>', 'токен доступа')
    .option('--no-interactive', 'отключить диалог (для CI/CD)')
    .action(async (options) => {
      const collected = await collectProjectOptions(options);
      const result = initProject(collected);
      console.log(formatSuccess(result));
    });
}

module.exports = { registerInitCommand };
