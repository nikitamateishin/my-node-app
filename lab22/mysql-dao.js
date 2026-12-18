'use strict';

// Задание 4 (Сложный уровень): демонстрация возможностей StudentDAO.

const StudentDAO = require('./StudentDAO');
const { createPool } = require('./db');

const pool = createPool();
const dao = new StudentDAO(pool);

const GROUPS = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
const NAMES = ['Иван', 'Мария', 'Петр', 'Анна', 'Олег', 'Елена', 'Дмитрий', 'София', 'Артём', 'Ксения'];

async function ensureTable() {
  await pool.query(`CREATE TABLE IF NOT EXISTS students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    group_name VARCHAR(20) NOT NULL DEFAULT '478',
    course INT NOT NULL,
    grade DECIMAL(3,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY student_name_group (name, group_name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

async function seed(count = 100) {
  await ensureTable();
  await pool.query('DELETE FROM students');
  await pool.query('ALTER TABLE students AUTO_INCREMENT = 1');
  for (let start = 0; start < count; start += 25) {
    const placeholders = [];
    const values = [];
    for (let i = start; i < Math.min(start + 25, count); i += 1) {
      placeholders.push('(?, ?, ?, ?)');
      values.push(
        `${NAMES[i % NAMES.length]} ${String(i + 1).padStart(3, '0')}`,
        GROUPS[i % GROUPS.length],
        (i % 4) + 1,
        (2 + (i % 31) / 10).toFixed(2)
      );
    }
    await pool.query(`INSERT INTO students (name, group_name, course, grade) VALUES ${placeholders.join(',')}`, values);
  }
}

function printRows(rows) {
  for (const row of rows) {
    console.log(`  id=${row.id}, name=${row.name}, group=${row.group_name}, course=${row.course}, grade=${Number(row.grade).toFixed(2)}`);
  }
}

async function structure() {
  console.log('=== StudentDAO (группа ББМО-01-23) ===');
  console.log('--- Структура класса ---');
  console.log('Класс: StudentDAO, пул: mysql.createPool (10 соединений)');
  const descriptions = {
    create: 'создание с валидацией',
    findById: 'получение по ID',
    findAll: 'список: пагинация, сортировка, фильтры',
    update: 'обновление с валидацией',
    delete: 'удаление',
    search: 'поиск по имени',
    getStats: 'статистика'
  };
  for (const name of Object.getOwnPropertyNames(StudentDAO.prototype)) {
    if (name === 'constructor') continue;
    console.log(`  ${name.padEnd(12)} — ${descriptions[name]}`);
  }
}

async function createDemo() {
  await seed(0);
  console.log('--- Создание с валидацией ---');
  const created = await dao.create({ name: 'Иван', group_name: 'ББМО-01-23', course: 2, grade: 4.5 });
  console.log('✔ Создан:', `id=${created.id}, name=${created.name}`);
  const cases = [
    { name: 'Я', group_name: 'ББМО-01-23', course: 2, grade: 4.5 },
    { name: 'Петр', group_name: 'ГРУППА-1', course: 2, grade: 4.5 },
    { name: 'Петр', group_name: 'ББМО-01-23', course: 0, grade: 4.5 },
    { name: 'Петр', group_name: 'ББМО-01-23', course: 2, grade: 7 }
  ];
  for (const data of cases) {
    try {
      await dao.create(data);
      console.log('Неожиданный успех:', data.name);
    } catch (error) {
      console.log('✖ Ошибка:', error.message);
    }
  }
}

async function paginationDemo() {
  await seed(100);
  console.log('--- Пагинация ---');
  const result = await dao.findAll({ limit: 5, offset: 0 });
  console.log(`findAll({ limit: 5, offset: 0 }): Всего: ${result.total}, Страница: ${result.page}/${result.pages}`);
  printRows(result.rows.slice(0, 3));
  console.log('  ...');
  const second = await dao.findAll({ limit: 5, offset: 5 });
  console.log(`findAll({ limit: 5, offset: 5 }): Страница: ${second.page}/${second.pages}`);
  printRows(second.rows.slice(0, 2));
}

async function filtersDemo() {
  await seed(100);
  console.log('--- Фильтры ---');
  const group = await dao.findAll({ group_name: 'ББМО-01-23', course: 2 });
  console.log("findAll({ group_name: 'ББМО-01-23', course: 2 }):", `Найдено: ${group.total} студентов`);
  printRows(group.rows.slice(0, 3));
  const grades = await dao.findAll({ grade_min: 4.0, grade_max: 5.0, sortBy: 'grade', order: 'DESC' });
  console.log('findAll({ grade_min: 4.0, grade_max: 5.0 }):', `Найдено: ${grades.total} студентов`);
  printRows(grades.rows.slice(0, 3));
}

async function searchDemo() {
  await seed(100);
  console.log('--- Поиск ---');
  const rows = await dao.search('Иван');
  console.log("search('Иван'):", `Найдено: ${rows.length} студентов`);
  printRows(rows.slice(0, 3));
  console.log('  ...');
}

async function statsDemo() {
  await seed(100);
  console.log('--- Статистика ---');
  const stats = await dao.getStats();
  console.log('Всего студентов:     ', stats.total);
  console.log('Средний балл:        ', stats.averageGrade);
  console.log('Минимальная оценка:  ', Number(stats.minGrade).toFixed(2));
  console.log('Максимальная оценка: ', Number(stats.maxGrade).toFixed(2));
  console.log('По группам:', stats.byGroup);
  console.log('По курсам:', stats.byCourse);
}

const sections = {
  structure,
  create: createDemo,
  pagination: paginationDemo,
  filters: filtersDemo,
  search: searchDemo,
  stats: statsDemo
};

async function main() {
  try {
    const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
    if (!requested.length || requested.includes('all')) {
      await structure();
      for (const key of ['create', 'pagination', 'filters', 'search', 'stats']) {
        console.log();
        await sections[key]();
      }
      return;
    }
    for (const name of requested) {
      if (!sections[name]) throw new Error(`Неизвестный раздел: ${name}`);
      await sections[name]();
      if (requested.length > 1) console.log();
    }
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error('Критическая ошибка:', error.message);
  process.exitCode = 1;
});
