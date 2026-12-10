'use strict';

const { deployProject } = require('../services/deployService');

function registerDeployCommand(program) {
  program
    .command('deploy')
    .description('развёртывание проекта')
    .option('-e, --env <env>', 'окружение (development, production)', 'development')
    .option('-f, --force', 'подтвердить развёртывание без запроса')
    .action(async (options) => {
      await deployProject(options);
    });
}

module.exports = { registerDeployCommand };
