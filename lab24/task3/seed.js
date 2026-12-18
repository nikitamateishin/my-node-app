'use strict';

const db = require('./db');
const { line } = require('../lib/log');

const users = [
  ['Иван', 'ivan@example.com', 'ББМО-01-23', 20, 2],
  ['Мария', 'maria@example.com', 'ББМО-01-23', 22, 3],
  ['Петр', 'petr@example.com', 'ББМО-02-23', 19, 1],
  ['Анна', 'anna@example.com', 'ББМО-02-23', 21, 2],
  ['Олег', 'oleg@example.com', 'ББМО-03-23', 25, 4],
  ['Елена', 'elena@example.com', 'ББМО-01-23', 23, 3],
  ['Дмитрий', 'dmitry@example.com', 'ББМО-03-23', 18, 1],
  ['София', 'sofia@example.com', 'ББМО-02-23', 24, 4],
  ['Иван Иванов', 'ivanov@example.com', 'ББМО-01-23', 26, 4],
  ['Кирилл', 'kirill@example.com', 'ББМО-03-23', 17, 1],
];

async function main() {
  const database = await db.init();
  const collection = database.collection('users');
  await collection.deleteMany({});
  await collection.insertMany(users.map(([name, email, group_name, age, course]) => ({
    name, email, group_name, age, course, created_at: new Date().toISOString(),
  })));
  line('SEED', `Добавлено пользователей: ${users.length}`);
  await db.shutdown();
}

main().catch((error) => {
  console.error(`✖ ${error.message}`);
  process.exitCode = 1;
});
