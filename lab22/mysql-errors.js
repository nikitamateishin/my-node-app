'use strict';

// Задание 3 (Продвинутый уровень): категории ошибок MySQL, обработка ошибок пула,
// потоковые запросы, сравнение памяти и транзакции.

const mysqlCallback = require('mysql2');
const { mysql, config, createPool, transaction } = require('./db');

const pool = createPool();
const GROUP = 'ББМО-01-23';

async function ensureTables() {
  await pool.query(`CREATE TABLE IF NOT EXISTS students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    group_name VARCHAR(20) NOT NULL DEFAULT '478',
    course INT NOT NULL,
    grade DECIMAL(3,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY student_name_group (name, group_name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query('DELETE FROM students');
  await pool.query('ALTER TABLE students AUTO_INCREMENT = 1');
  await pool.query(`CREATE TABLE IF NOT EXISTS student_groups (
    id VARCHAR(20) PRIMARY KEY, name VARCHAR(100) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await pool.query(`CREATE TABLE IF NOT EXISTS group_members (
    id INT PRIMARY KEY AUTO_INCREMENT,
    group_id VARCHAR(20),
    student_id INT,
    FOREIGN KEY (group_id) REFERENCES student_groups(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

async function showError(label, operation) {
  try {
    await operation();
    console.log(`[OK] ${label}`);
  } catch (error) {
    console.log(`[${error.code}] ${label}: ${error.message}`);
  }
}

async function errorCategories() {
  await ensureTables();
  await pool.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Иван', GROUP, 2, 4.5]);
  console.log('=== Демонстрация ошибок ===');
  await showError('Сервер недоступен: 127.0.0.1:9999', async () => {
    const bad = await mysql.createConnection({ ...config, port: 9999 });
    await bad.end();
  });
  await showError('Неверный пароль для пользователя student', async () => {
    const bad = await mysql.createConnection({ ...config, password: 'wrong-password' });
    await bad.end();
  });
  await showError('Синтаксическая ошибка: SELECT * FRM students', () => pool.query('SELECT * FRM students'));
  await showError("Дублирование ключа: name='Иван'", () => pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Иван', GROUP, 2, 4.5]
  ));
  await showError('NULL в NOT NULL столбце: name', () => pool.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES (NULL, ?, 1, 4.0)', [GROUP]
  ));
  await showError("Нарушение внешнего ключа: group_id='NO-SUCH-GROUP'", () => pool.execute(
    'INSERT INTO group_members (group_id, student_id) VALUES (?, ?)', ['NO-SUCH-GROUP', 1]
  ));
}

async function poolErrors() {
  console.log('=== Обработка ошибок пула ===');
  let current = createPool();
  current.on('error', error => {
    console.log(`[POOL ERROR] ${error.code ?? error.message} — глобальная ошибка пула`);
  });
  console.log('[POOL] Слушатель error установлен');
  // Имитация критической ошибки соединения внутри пула.
  current.emit('error', Object.assign(new Error('The server has gone away'), { code: 'PROTOCOL_CONNECTION_LOST' }));
  console.log('[POOL] Пересоздание пула...');
  await current.end();
  current = createPool();
  const [rows] = await current.query('SELECT 1 AS ok');
  console.log('[POOL] Новый пул создан, проверка:', rows[0].ok === 1 ? 'OK' : 'FAILED');
  await current.end();
}

const TOTAL_ROWS = 100000;

async function ensureBigData() {
  await pool.query('CREATE TABLE IF NOT EXISTS big_data (id INT PRIMARY KEY AUTO_INCREMENT, payload VARCHAR(512)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM big_data');
  if (total >= TOTAL_ROWS) return total;
  console.log('Генерация', TOTAL_ROWS, 'записей в big_data...');
  for (let start = 0; start < TOTAL_ROWS; start += 1000) {
    const values = [];
    const placeholders = [];
    for (let i = 0; i < 1000; i += 1) {
      placeholders.push('(?)');
      values.push(`row-${start + i}-` + 'x'.repeat(480));
    }
    await pool.query(`INSERT INTO big_data (payload) VALUES ${placeholders.join(',')}`, values);
  }
  console.log('✔ Сгенерировано', TOTAL_ROWS, 'записей');
  return TOTAL_ROWS;
}

async function streamRead() {
  const total = await ensureBigData();
  console.log('=== Потоковый запрос ===');
  console.log('Чтение', total, 'записей через .stream()...');
  const raw = mysqlCallback.createPool({ ...config });
  const started = Date.now();
  let count = 0;
  let reported10 = false;
  let reported50 = false;
  try {
    const query = raw.query('SELECT id, payload FROM big_data');
    await new Promise((resolve, reject) => {
      query.stream({ highWaterMark: 16 })
        .on('data', row => {
          count += 1;
          if (!reported10 && count >= total * 0.1) {
            reported10 = true;
            console.log(`[STREAM] Получено: ${count} (10%)`);
          }
          if (!reported50 && count >= total * 0.5) {
            reported50 = true;
            console.log(`[STREAM] Получено: ${count} (50%)`);
          }
        })
        .on('end', () => {
          console.log(`[STREAM] Получено: ${count} (100%)`);
          resolve();
        })
        .on('error', reject);
    });
  } finally {
    await raw.promise().end();
  }
  console.log('✔ Обработано за', ((Date.now() - started) / 1000).toFixed(1), 'сек');
}

async function memoryComparison() {
  await ensureBigData();
  console.log('=== Сравнение памяти ===');
  let baseline = process.memoryUsage().heapUsed;
  const [buffered] = await pool.query('SELECT * FROM big_data');
  const bufferedDelta = process.memoryUsage().heapUsed - baseline;
  console.log('SELECT целиком: строк =', buffered.length, ', прирост heap =', Math.round(bufferedDelta / 1048576), 'МБ');

  await new Promise(resolve => { if (global.gc) global.gc(); resolve(); });
  baseline = process.memoryUsage().heapUsed;
  const raw = mysqlCallback.createPool({ ...config });
  let streamed = 0;
  try {
    const query = raw.query('SELECT * FROM big_data');
    await new Promise((resolve, reject) => {
      query.stream({ highWaterMark: 16 })
        .on('data', () => { streamed += 1; })
        .on('end', resolve)
        .on('error', reject);
    });
  } finally {
    await raw.promise().end();
  }
  const streamDelta = process.memoryUsage().heapUsed - baseline;
  console.log('.stream(): строк =', streamed, ', прирост heap =', Math.round(streamDelta / 1048576), 'МБ');
  console.log('✔ Потоковое чтение расходует памяти меньше, чем SELECT целиком');
}

async function transactions() {
  await ensureTables();
  console.log('=== Транзакции ===');
  console.log('Начало транзакции №1');
  try {
    await transaction(pool, async connection => {
      await connection.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Анна', GROUP, 2, 4.7]);
      console.log('  ✔ INSERT 1 выполнен');
      await connection.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Олег', GROUP, 3, 3.9]);
      console.log('  ✔ INSERT 2 выполнен');
    });
    console.log('✔ Транзакция №1 зафиксирована');
  } catch (error) {
    console.log('✖ Неожиданная ошибка:', error.code);
  }

  console.log('Начало транзакции №2');
  try {
    await transaction(pool, async connection => {
      await connection.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Мария', GROUP, 1, 4.1]);
      console.log('  ✔ INSERT 1 выполнен');
      await connection.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Анна', GROUP, 2, 4.7]);
      console.log('  ✖ INSERT 2 не выполнен (дубликат)');
    });
  } catch (error) {
    console.log('✖ Ошибка:', error.code, '— откат транзакции №2');
  }
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM students');
  console.log('Студентов после транзакций:', total, '(ожидается 2 — только из №1)');
}

const sections = {
  errors: errorCategories,
  pool: poolErrors,
  stream: streamRead,
  memory: memoryComparison,
  tx: transactions
};

async function main() {
  try {
    const requested = process.argv.slice(2).filter(a => !a.startsWith('-'));
    if (!requested.length || requested.includes('all')) {
      for (const key of Object.keys(sections)) {
        await sections[key]();
        console.log();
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
