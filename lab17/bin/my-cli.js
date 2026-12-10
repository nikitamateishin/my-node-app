#!/usr/bin/env node
'use strict';

const { Command } = require('commander');
const { version } = require('../package.json');
const { registerBasicCommands } = require('../commands/basic');
const { registerGenerateCommand } = require('../commands/generate');
const { registerConvertCommand } = require('../commands/convert');
const { registerInitCommand } = require('../commands/init');
const { registerProcessCommand } = require('../commands/process');
const { registerBuildCommand } = require('../commands/build');
const { registerTestCommand } = require('../commands/test');
const { registerDeployCommand } = require('../commands/deploy');
const { setVerbose } = require('../utils/log');
const { handleError, setupProcessHandlers } = require('../utils/errors');

// Обработка неотловленных ошибок и promis-отказов.
setupProcessHandlers();

// Тонкий слой commander: только регистрация команд и опций.
const program = new Command();

program
  .name('my-cli')
  .description('CLI-приложение для лабораторной работы №17')
  .version(version)
  .option('-v, --verbose', 'подробный вывод');

program.hook('preAction', (command) => {
  setVerbose(command.optsWithGlobals().verbose);
});

registerBasicCommands(program);
registerGenerateCommand(program);
registerConvertCommand(program);
registerInitCommand(program);
registerProcessCommand(program);
registerBuildCommand(program);
registerTestCommand(program);
registerDeployCommand(program);

program.parseAsync(process.argv).catch(handleError);
