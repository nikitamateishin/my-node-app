'use strict';

// Задание 1 (Базовый уровень): подключение к MySQL, простое SELECT-запрошение,
// сравнение одиночного соединения и пула, обработка ошибок подключения.

const { randomUUID } = require('node:crypto');
const { mysql, config, showEnv } = require('./db');

const SELECT_INFO = 'SELECT VERSION() AS version, DATABASE() AS db, USER() AS user';

function printInfo(row) {
  console.log('Версия MySQL:', row.version);
  console.log('Текущая БД:', row.db ?? 'NULL');
  console.log('Пользователь:', row.user);
}

async function singleConnection() {
  console.log('=== Одиночное соединение ===');
  const connection = await mysql.createConnection(config);
  try {
    await connection.connect();
    console.log('✔ Подключение установлено');
    const [rows] = await connection.query(SELECT_INFO);
    printInfo(rows[0]);
  } finally {
    await connection.end();
    console.log('✖ Соединение закрыто');
  }
}

async function poolConnection() {
  console.log('=== Пул соединений ===');
  const pool = mysql.createPool({ ...config, connectionLimit: 10 });
  try {
    console.log('✔ Пул создан (лимит: 10)');
    const [rows] = await pool.query(SELECT_INFO);
    printInfo(rows[0]);
    console.log('Соединений в пуле: 10');
    const [probe] = await pool.query('SELECT 1 AS ping');
    console.log('Проверка пула:', probe[0].ping === 1 ? 'успешно' : 'ошибка');
    console.log('✔ Пул готов к работе');
  } finally {
    await pool.end();
  }
}

async function showError(name, operation) {
  try {
    await operation();
  } catch (error) {
    console.log(`[${error.code}] ${name}: ${error.message}`);
  }
}

async function connectionErrors() {
  console.log('=== Обработка ошибок подключения ===');
  await showError('ECONNREFUSED — сервер недоступен', async () => {
    const bad = await mysql.createConnection({ ...config, port: 9999 });
    await bad.connect();
  });
  await showError('ER_ACCESS_DENIED_ERROR — неверный пароль', async () => {
    const bad = await mysql.createConnection({ ...config, password: randomUUID() });
    await bad.connect();
  });
}

async function envFile() {
  console.log('=== Содержимое .env (без пароля) ===');
  console.log(await showEnv());
}

const sections = {
  single: singleConnection,
  pool: poolConnection,
  errors: connectionErrors,
  env: envFile
};

async function main() {
  const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
  if (!requested.length || requested.includes('all')) {
    await singleConnection();
    console.log();
    await poolConnection();
    console.log();
    await connectionErrors();
    console.log();
    await envFile();
    return;
  }
  for (const name of requested) {
    if (!sections[name]) throw new Error(`Неизвестный раздел: ${name}`);
    await sections[name]();
    if (requested.length > 1) console.log();
  }
}

main().catch(error => {
  console.error('Критическая ошибка:', error.message);
  process.exitCode = 1;
});
