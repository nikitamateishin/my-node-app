#!/usr/bin/env node
'use strict';

const { Command } = require('commander');
const { version } = require('../package.json');
const { registerBasicCommands } = require('../commands/basic');
const { registerGenerateCommand } = require('../commands/generate');
const { registerConvertCommand } = require('../commands/convert');
const { registerInitCommand } = require('../commands/init');
const { registerProcessCommand } = require('../commands/process');
const { setVerbose } = require('../utils/log');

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

program.parseAsync(process.argv).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
