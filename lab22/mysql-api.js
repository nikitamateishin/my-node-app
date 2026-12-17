'use strict';

// Демонстрация REST API: запуск сервера, запросы, транзакции, кэш и метрики.

const { createPool } = require('./db');
const { start } = require('./server');
const config = require('./config');
const metrics = require('./services/metrics');

const BASE = `http://127.0.0.1:${config.port}`;

async function request(method, path, body) {
  const response = await fetch(BASE + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

function show(title, result) {
  console.log();
  console.log(`> ${title}`);
  console.log(`HTTP ${result.status}`);
  console.log(JSON.stringify(result.json, null, 2));
}

async function seed(pool) {
  await pool.query('DELETE FROM students');
  await pool.query('ALTER TABLE students AUTO_INCREMENT = 1');
  const groups = ['478', 'ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
  const names = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'София', 'Артём', 'Ксения', 'Владимир', 'Юлия'];
  const placeholders = [];
  const values = [];
  for (let i = 0; i < names.length; i += 1) {
    placeholders.push('(?, ?, ?, ?)');
    values.push(`${names[i]} ${String(i + 1).padStart(2, '0')}`, groups[i % groups.length], (i % 4) + 1, (3 + (i % 21) / 10).toFixed(2));
  }
  await pool.query(`INSERT INTO students (name, group_name, course, grade) VALUES ${placeholders.join(',')}`, values);
  console.log('[INFO] Тестовые данные: 12 студентов');
}

async function main() {
  // Сбрасываем таблицу migrations, чтобы при запуске применились обе миграции.
  const preparer = createPool();
  try {
    await preparer.query('DROP TABLE IF EXISTS migrations');
  } finally {
    await preparer.end();
  }

  console.log('=== Запуск сервера ===');
  const app = await start();
  try {
    await seed(app.pool);

    show('GET /api/students?limit=3&offset=0', await request('GET', '/api/students?limit=3&offset=0'));
    show('GET /api/students?limit=3&offset=0 (повтор — из кэша)', await request('GET', '/api/students?limit=3&offset=0'));
    show('GET /api/students/1', await request('GET', '/api/students/1'));
    show('GET /api/students/stats', await request('GET', '/api/students/stats'));
    show('GET /api/groups', await request('GET', '/api/groups'));
    show('GET /api/groups/478/students', await request('GET', '/api/groups/478/students'));

    show('POST /api/students', await request('POST', '/api/students', {
      name: 'Новый Студент', group_name: '478', course: 2, grade: 4.7
    }));
    show('PUT /api/students/1', await request('PUT', '/api/students/1', { grade: 5.0 }));

    show('POST /api/students/batch', await request('POST', '/api/students/batch', [
      { name: 'Анна Батч', group_name: '478', course: 2, grade: 4.7 },
      { name: 'Олег Батч', group_name: 'ББМО-01-23', course: 3, grade: 3.9 }
    ]));

    show('POST /api/students/batch (дубликат → rollback)', await request('POST', '/api/students/batch', [
      { name: 'Мария Роллбек', group_name: '478', course: 1, grade: 4.2 },
      { name: 'Анна Батч', group_name: '478', course: 2, grade: 4.7 }
    ]));

    show('GET /api/cache/stats', await request('GET', '/api/cache/stats'));
    show('GET /api/metrics', await request('GET', '/api/metrics'));
    show('DELETE /api/students/1', await request('DELETE', '/api/students/1'));

    console.log();
    console.log('=== Логи SQL-запросов ===');
    for (const entry of metrics.lastSql.slice(-12)) {
      const suffix = entry.error ? ` ERROR ${entry.error}` : '';
      console.log(`[SQL] ${entry.sql} (${entry.ms}ms)${suffix}`);
    }
  } finally {
    await app.close();
  }
}

main().catch(error => {
  console.error('Критическая ошибка:', error.code ?? error.message);
  process.exitCode = 1;
});
