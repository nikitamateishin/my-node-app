'use strict';

// Демонстрация слоёв MVC без HTTP: модель -> сервис -> контроллер.

const db = require('./db');
const User = require('./models/user');
const UserService = require('./services/userService');
const controller = require('./controllers/userController');
const { line } = require('../lib/log');

async function main() {
  await db.init();
  const service = new UserService();

  line('DEMO', '=== Слой моделей: User.findAll / findByEmail ===');
  await User.findAll();
  await User.findByEmail('demo@example.com');

  line('DEMO', '=== Слой сервисов: проверка уникальности и хэширование ===');
  const user = await service.create({
    name: 'Демо',
    email: `demo-${Date.now()}@example.com`,
    group_name: 'ББМО-01-23',
    age: 20,
    password: 'secret123',
  });
  line('DEMO', `Создан: ${user.name}, passwordHash=${user.passwordHash.slice(0, 24)}...`);

  line('DEMO', '=== Слой контроллеров: обработка HTTP-подобного запроса ===');
  const ctx = { params: {}, request: { body: {} }, set() {}, status: 200, body: null };
  await controller.list(ctx);
  line('DEMO', `ctx.status=${ctx.status}, data.length=${ctx.body.data.length}`);

  line('DEMO', '=== Повторное создание того же email -> 409 ===');
  try {
    await service.create({ name: user.name, email: user.email, group_name: user.group_name, age: user.age });
  } catch (error) {
    line('DEMO', `${error.status} ${error.message}`);
  }

  await db.shutdown();
}

main().catch((error) => {
  console.error(`✖ ${error.message}`);
  process.exitCode = 1;
});
