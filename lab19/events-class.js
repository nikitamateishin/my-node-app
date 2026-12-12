const { EventEmitter } = require('events');

const GROUP = '478';

class DatabaseConnection extends EventEmitter {
  connect() {
    this.emit('connect', 'Подключение к БД...');
    this.emit('connect', 'Соединение установлено');
  }

  query(sql, result) {
    this.emit('query', `Выполнение запроса: ${sql}`);
    this.emit('query', `Результат: ${result}`);
  }

  close() {
    this.emit('close', 'Закрытие соединения');
    this.emit('close', 'Соединение закрыто');
  }

  fail(message) {
    this.emit('error', new Error(message));
  }
}

if (process.argv.includes('--no-error-listener')) {
  const broken = new DatabaseConnection();
  broken.fail('Connection timeout');
} else {
  const db = new DatabaseConnection();
  console.log(`=== DatabaseConnection (группа ${GROUP}) ===`);
  for (const event of ['connect', 'query', 'close']) {
    db.on(event, (message) => console.log(`[EVENT] ${message}`));
  }
  db.on('error', (error) => console.log(`[EVENT] Ошибка: ${error.message}`));
  db.connect();
  db.query('SELECT * FROM students', '50 записей');
  db.query('INSERT INTO students', '1 запись добавлена');
  db.close();
  console.log('=== Демонстрация ошибки ===');
  db.fail('Connection timeout');
  console.log('(без слушателя error — процесс упал бы с исключением)');
}
