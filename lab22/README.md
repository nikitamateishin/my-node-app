# Лабораторная работа №22 — MySQL и Node.js

**Группа:** 478  
**ФИО:** Матеишин Никита Анатольевич  
**Тема:** Исследование методов подключения к серверу MySQL и работы с БД

## Подготовка

1. Установите MySQL 8+ или MariaDB 10+ (тестировалось на MariaDB 10.11.16).
2. Создайте базу и пользователя (не `root`):

   ```sql
   CREATE DATABASE group_478 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'student'@'localhost' IDENTIFIED BY 'student123';
   GRANT ALL PRIVILEGES ON group_478.* TO 'student'@'localhost';
   FLUSH PRIVILEGES;
   ```

3. Скопируйте `.env.example` в `.env` и при необходимости измените параметры.
4. Установите зависимости: `npm install`.

Все параметры подключения читаются из `.env`: `DB_HOST`, `DB_PORT`, `DB_USER`,
`DB_PASSWORD`, `DB_NAME`. Пароль в репозиторий не попадает (`.env` в `.gitignore`),
в отчёте показывается `.env` с masked password.

## Задание 1 — подключение и простой SELECT

```bash
npm run connect              # все разделы
node mysql-connect.js single # одиночное соединение (createConnection)
node mysql-connect.js pool   # пул из 10 соединений (createPool)
node mysql-connect.js errors # ECONNREFUSED и ER_ACCESS_DENIED_ERROR
node mysql-connect.js env    # .env без пароля
```

Показано: `SELECT VERSION()`, текущая БД и пользователь, закрытие одиночного
соединения и автоматический возврат соединения в пул, обработка ошибок подключения.

## Задание 2 — создание таблицы и CRUD

```bash
npm run crud                 # все разделы
node mysql-crud.js table     # CREATE TABLE students (InnoDB, utf8mb4)
node mysql-crud.js insert    # INSERT одного и нескольких студентов
node mysql-crud.js select    # SELECT с фильтром, сортировкой, LIMIT/OFFSET
node mysql-crud.js update    # affectedRows=1 / changedRows=0
node mysql-crud.js delete    # DELETE по id и по группе
node mysql-crud.js injection # защита через плейсхолдеры ?
```

Все запросы с пользовательскими данными используют `?`, а не конкатенацию строк.

## Задание 3 — ошибки, потоки и транзакции

```bash
npm run errors                # все разделы
node mysql-errors.js errors   # ECONNREFUSED, ER_ACCESS_DENIED_ERROR, ER_PARSE_ERROR,
                              # ER_DUP_ENTRY, ER_BAD_NULL_ERROR, ER_NO_REFERENCED_ROW
node mysql-errors.js pool     # слушатель error пула и пересоздание пула
node mysql-errors.js stream   # 100 000 записей, .stream() с событиями data/end
node mysql-errors.js memory   # сравнение SELECT целиком и .stream() по памяти
node mysql-errors.js tx       # коммит и откат транзакции
```

## Задание 4 — слой доступа к данным (DAO)

```bash
npm run dao                   # все разделы
node mysql-dao.js structure   # структура класса StudentDAO
node mysql-dao.js create      # валидация при создании
node mysql-dao.js pagination  # limit/offset, всего записей и страниц
node mysql-dao.js filters     # фильтры по группе, курсу и диапазону оценок
node mysql-dao.js search      # поиск по имени
node mysql-dao.js stats       # статистика
```

## Задание 5 — REST API на Koa.js

```bash
npm run migrate               # применить миграции
npm run migrate:rollback      # откатить последнюю миграцию
npm start                     # сервер на http://localhost:3022
npm run api                   # демонстрация API (запросы + ответы в консоли)
```

### Маршруты

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/api/students` | список с пагинацией и фильтрами |
| GET | `/api/students/:id` | один студент |
| POST | `/api/students` | создание |
| PUT | `/api/students/:id` | обновление |
| DELETE | `/api/students/:id` | удаление |
| GET | `/api/students/stats` | статистика |
| POST | `/api/students/batch` | пакетная вставка в транзакции |
| GET | `/api/groups` | список групп |
| POST | `/api/groups` | создание группы |
| GET | `/api/groups/:id/students` | студенты группы |
| GET | `/api/cache/stats` | статистика кэша (TTL 60 с) |
| GET | `/api/metrics` | метрики БД |

Структура: `config/`, `models/`, `services/`, `controllers/`, `middleware/`,
`migrations/`, `routes/`. Ошибки MySQL маппятся в HTTP-статусы
(`ER_DUP_ENTRY` → 409, `ER_NO_REFERENCED_ROW` → 400, `ECONNREFUSED` → 503).
Все SQL-запросы логируются и учитываются в метриках.

Скриншоты всех заданий лежат в папке `screenshots/` и на Рабочем столе в папке
`скриншоты`.
