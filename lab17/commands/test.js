'use strict';

const { runTests } = require('../services/testService');

function registerTestCommand(program) {
  program
    .command('test')
    .description('запустить тесты проекта')
    .action(async () => {
      await runTests();
    });
}

module.exports = { registerTestCommand };
