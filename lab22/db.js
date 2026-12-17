'use strict';

require('dotenv').config({ quiet: true });

const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');

// Все параметры подключения берутся из переменных окружения (.env).
const config = Object.freeze({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'student',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'group_478',
  connectionLimit: 10,
  decimalNumbers: true,
  charset: 'utf8mb4'
});

function createPool(overrides = {}) {
  return mysql.createPool({ ...config, ...overrides });
}

const MIGRATIONS = ['001_create_students.sql', '002_create_groups.sql'];

async function migrate(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS migrations (
    name VARCHAR(100) PRIMARY KEY,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  let applied = 0;
  for (const file of MIGRATIONS) {
    const [rows] = await pool.execute('SELECT name FROM migrations WHERE name = ?', [file]);
    if (rows.length) {
      console.log('  Уже применена:', file);
      continue;
    }
    const sql = await fs.readFile(path.join(__dirname, 'migrations', file), 'utf8');
    await pool.query(sql);
    if (file === '002_create_groups.sql') {
      await pool.execute(
        'INSERT IGNORE INTO student_groups (id, name) VALUES (?, ?), (?, ?), (?, ?)',
        ['478', 'Группа 478', 'ББМО-01-23', 'ББМО-01-23', 'ББМО-02-23', 'ББМО-02-23']
      );
    }
    await pool.execute('INSERT INTO migrations (name) VALUES (?)', [file]);
    console.log('  Применена миграция:', file);
    applied += 1;
  }
  return applied;
}

// Транзакция с гарантированным освобождением соединения.
async function transaction(pool, operation) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    console.log('  COMMIT — соединение возвращено в пул');
    return result;
  } catch (error) {
    await connection.rollback();
    console.log('  ROLLBACK — соединение возвращено в пул');
    throw error;
  } finally {
    connection.release();
  }
}

// Содержимое .env без пароля — безопасно для отчёта.
async function showEnv() {
  const raw = await fs.readFile(path.join(__dirname, '.env'), 'utf8');
  return raw.replace(/^(DB_PASSWORD=).*$/m, '$1********');
}

module.exports = { mysql, config, createPool, migrate, transaction, showEnv, MIGRATIONS };
