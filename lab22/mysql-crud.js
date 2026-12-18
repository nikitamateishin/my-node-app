'use strict';

// Задание 2 (Средний уровень): создание таблицы students и CRUD-операции
// через пул соединений, параметризованные запросы и защита от SQL-инъекции.

const { createPool } = require('./db');

const GROUP = 'ББМО-01-23';
const pool = createPool();

function printRows(rows) {
  for (const row of rows) {
    console.log(`  id=${row.id}, name=${row.name}, group=${row.group_name}, grade=${Number(row.grade).toFixed(2)}`);
  }
}

async function reset() {
  await pool.query('DELETE FROM students');
  await pool.query('ALTER TABLE students AUTO_INCREMENT = 1');
}

async function createTable() {
  console.log('=== Создание таблицы ===');
  await pool.query(`CREATE TABLE IF NOT EXISTS students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    group_name VARCHAR(20) NOT NULL DEFAULT '478',
    course INT NOT NULL,
    grade DECIMAL(3,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY student_name_group (name, group_name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  console.log('✔ Таблица students создана');
  const [columns] = await pool.query('DESCRIBE students');
  for (const column of columns) {
    console.log(`  ${column.Field.padEnd(12)} ${column.Type}`);
  }
}

async function insertStudents() {
  await createTable();
  await reset();
  console.log();
  console.log('=== INSERT ===');
  const [one] = await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5]
  );
  console.log(`✔ Вставлен студент: id=${one.insertId}, affectedRows=${one.affectedRows}`);
  const [many] = await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
    ['Мария', GROUP, 1, 3.8, 'Петр', GROUP, 2, 4.2, 'Анна', 'ББМО-02-23', 3, 4.9]
  );
  console.log(`✔ Вставлено 3 студента: affectedRows=${many.affectedRows}, firstId=${many.insertId}`);
}

async function selectStudents() {
  await createTable();
  await reset();
  await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5, 'Мария', GROUP, 1, 3.8, 'Петр', GROUP, 2, 4.2, 'Анна', 'ББМО-02-23', 3, 4.9]
  );
  console.log('=== SELECT ===');
  const [all] = await pool.query('SELECT * FROM students ORDER BY id');
  console.log('Все студенты:');
  printRows(all);

  const [byGroup] = await pool.execute(
    'SELECT id, name, group_name, grade FROM students WHERE group_name = ? ORDER BY grade DESC',
    [GROUP]
  );
  console.log(`Студенты группы ${GROUP} (сортировка по grade):`);
  printRows(byGroup);

  const [page] = await pool.execute(
    'SELECT id, name, group_name, grade FROM students ORDER BY grade DESC LIMIT ? OFFSET ?',
    [2, 1]
  );
  console.log('Пагинация LIMIT 2 OFFSET 1:');
  printRows(page);
}

async function updateStudents() {
  await createTable();
  await reset();
  const [insert] = await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5]
  );
  const id = insert.insertId;
  console.log('=== UPDATE ===');
  const [first] = await pool.execute('UPDATE students SET grade = ? WHERE id = ?', [4.8, id]);
  console.log(`✔ Обновлён студент id=${id}: affectedRows=${first.affectedRows}, changedRows=${first.changedRows}`);
  const [second] = await pool.execute('UPDATE students SET grade = ? WHERE id = ?', [4.8, id]);
  console.log(`✔ Повторное обновление тем же значением: affectedRows=${second.affectedRows}, changedRows=${second.changedRows}`);
  const [rows] = await pool.execute('SELECT grade FROM students WHERE id = ?', [id]);
  console.log('Текущая оценка:', Number(rows[0].grade).toFixed(2));
}

async function deleteStudents() {
  await createTable();
  await reset();
  await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5, 'Мария', GROUP, 1, 3.8, 'Временный', 'ББМО-99-99', 1, 3.0]
  );
  console.log('=== DELETE ===');
  const [removed] = await pool.execute('DELETE FROM students WHERE id = ?', [1]);
  console.log(`✔ Удалён студент id=1: affectedRows=${removed.affectedRows}`);
  const [byGroup] = await pool.execute('DELETE FROM students WHERE group_name = ?', ['ББМО-99-99']);
  console.log(`✔ Удалены студенты группы ББМО-99-99: affectedRows=${byGroup.affectedRows}`);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM students');
  console.log('Осталось студентов:', total);
}

async function injectionDemo() {
  await createTable();
  await reset();
  await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5, 'Мария', GROUP, 1, 3.8, 'Петр', GROUP, 2, 4.2]
  );
  console.log('=== Защита от SQL-инъекции ===');
  const attack = "'; DROP TABLE students; --";
  console.log('Попытка инъекции:', JSON.stringify(attack));

  try {
    await pool.query(`SELECT * FROM students WHERE name = '${attack}'`);
  } catch (error) {
    console.log('Конкатенация → ошибка:', error.code);
  }
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM students');
  console.log('✔ Таблица students не удалена, записей:', total, '(3 исходные строки)');

  const payload = "' OR '1'='1";
  const [unsafe] = await pool.query(`SELECT COUNT(*) AS n FROM students WHERE name = '${payload}'`);
  console.log('Конкатенация с OR 1=1 → найдено:', unsafe[0].n, '(все строки)');
  const [safe] = await pool.execute('SELECT COUNT(*) AS n FROM students WHERE name = ?', [payload]);
  console.log('Плейсхолдер ? → найдено:', safe[0].n, '(данные не изменяют запрос)');
  const [quoted] = await pool.execute('SELECT ? AS bound_value', ["O'Connor"]);
  console.log('Параметр как данные:', quoted[0].bound_value);
}

const sections = {
  table: createTable,
  insert: insertStudents,
  select: selectStudents,
  update: updateStudents,
  delete: deleteStudents,
  injection: injectionDemo
};

async function main() {
  try {
    const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
    if (!requested.length || requested.includes('all')) {
      await createTable();
      for (const key of ['insert', 'select', 'update', 'delete', 'injection']) {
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
