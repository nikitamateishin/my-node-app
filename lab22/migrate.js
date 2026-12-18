'use strict';

// CLI для миграций: npm run migrate / npm run migrate:rollback.

const { createPool, migrate, MIGRATIONS } = require('./db');

const TABLES = {
  '001_create_students.sql': 'students',
  '002_create_groups.sql': 'student_groups'
};

async function main() {
  const pool = createPool();
  try {
    if (process.argv.includes('--rollback')) {
      const [[row]] = await pool.query('SELECT name FROM migrations ORDER BY name DESC LIMIT 1');
      if (!row) {
        console.log('Нет применённых миграций');
        return;
      }
      if (!MIGRATIONS.includes(row.name)) throw new Error('Неизвестная миграция: ' + row.name);
      // Вспомогательная таблица со внешним ключом из задания 3.
      await pool.query('DROP TABLE IF EXISTS group_members');
      await pool.query('DROP TABLE IF EXISTS ??', [TABLES[row.name]]);
      await pool.execute('DELETE FROM migrations WHERE name = ?', [row.name]);
      console.log('Откачена миграция:', row.name);
      return;
    }
    const applied = await migrate(pool);
    console.log('Применено миграций:', applied);
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error('Ошибка миграции:', error.message);
  process.exitCode = 1;
});
