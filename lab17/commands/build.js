'use strict';

const { buildProject } = require('../services/buildService');

function registerBuildCommand(program) {
  program
    .command('build')
    .description('собрать проект')
    .option('-c, --config <path>', 'путь к конфигурации')
    .option('--dry-run', 'показать действия без выполнения')
    .action(async (options) => {
      await buildProject(options);
    });
}

module.exports = { registerBuildCommand };
