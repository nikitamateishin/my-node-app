'use strict';

const ora = require('ora');
const { success, failure } = require('./output');

async function withSpinner(text, task) {
  const spinner = ora(text).start();
  try {
    const result = await task(spinner);
    spinner.succeed(success(`✔ ${text} — готово`));
    return result;
  } catch (error) {
    spinner.fail(failure(`✖ ${text} — ошибка`));
    throw error;
  }
}

module.exports = { withSpinner };
