#!/usr/bin/env node
'use strict';

// Задание 1: базовое CLI-приложение без внешних библиотек.
// Жизненный цикл: инициализация -> логика -> завершение с кодом возврата.

const { student, getInfo } = require('./services/studentService');

const HELP = [
  'Использование: my-cli <команда> [аргументы]',
  '',
  'Доступные команды:',
  '  greet <имя>    - поприветствовать пользователя',
  '  info           - вывести информацию о группе',
  '  --help         - показать эту справку',
].join('\n');

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function main(argv) {
  // Инициализация: разбор позиционных аргументов.
  const [command, ...args] = argv;

  if (!command || command === '--help' || command === '-h') {
    console.log(HELP);
    return;
  }

  // Логика и завершение.
  switch (command) {
    case 'greet': {
      const name = args[0];
      if (!name) {
        fail('Ошибка: не указано имя. Использование: my-cli greet <имя>');
        return;
      }
      console.log(
        `Привет, ${name}! Добро пожаловать в CLI-приложение группы ${student.group}.`,
      );
      return;
    }
    case 'info':
      console.log(getInfo());
      return;
    default:
      fail(
        `Ошибка: неизвестная команда "${command}"\nДля справки используйте: my-cli --help`,
      );
  }
}

main(process.argv.slice(2));
