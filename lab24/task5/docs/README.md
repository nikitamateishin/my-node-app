# Лабораторная работа №24 — REST API пользователей

Группа 478, Матеишин Никита Анатольевич.

## Запуск

```
cd lab24
npm install
node scripts/seed.js    # task5/scripts/seed.js
npm start
```

## Эндпоинты

- `GET /api/users` — список (soft delete учитывается)
- `POST /api/users` — создание (Joi-валидация)
- `PUT /api/users/:id` — обновление
- `DELETE /api/users/:id` — мягкое удаление
- `POST /api/users/:id/restore` — восстановление
- `GET /api/users/stats` — агрегация
- `GET /api/users/export`, `POST /api/users/import` — CSV
- `GET /api-docs` — Swagger UI
- `GET /health`, `GET /ready`, `GET /metrics` — мониторинг
- WebSocket `ws://localhost:3001` — уведомления

## Тесты

```
npm test
npm run test:coverage
```
