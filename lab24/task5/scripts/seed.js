'use strict';

const db = require('../src/db');
const User = require('../src/models/user');

const users = [
  ['Иван', 'ivan@example.com', 'ББМО-01-23', 20, 2],
  ['Мария', 'maria@example.com', 'ББМО-01-23', 22, 3],
  ['Петр', 'petr@example.com', 'ББМО-02-23', 19, 1],
  ['Анна', 'anna@example.com', 'ББМО-02-23', 21, 2],
  ['Олег', 'oleg@example.com', 'ББМО-03-23', 25, 4],
];

async function main() {
  await db.init();
  await db.getDb().collection('users').deleteMany({});
  await User.insertMany(users.map(([name, email, group_name, age, course]) => ({ name, email, group_name, age, course })));
  console.log(`[INFO] Добавлено пользователей: ${users.length}`);
  await db.shutdown();
}

main().catch((error) => {
  console.error(`✖ ${error.message}`);
  process.exitCode = 1;
});
