'use strict';

const { student, getInfo } = require('../services/studentService');

function registerBasicCommands(program) {
  program
    .command('greet [name]')
    .description('поприветствовать пользователя')
    .action((name) => {
      if (!name) {
        throw new Error('Ошибка: не указано имя. Использование: my-cli greet <имя>');
      }
      console.log(
        `Привет, ${name}! Добро пожаловать в CLI-приложение группы ${student.group}.`,
      );
    });

  program
    .command('info')
    .description('вывести информацию о группе')
    .action(() => {
      console.log(getInfo());
    });
}

module.exports = { registerBasicCommands };
