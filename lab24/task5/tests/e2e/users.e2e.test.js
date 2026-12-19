'use strict';

jest.setTimeout(60000);

const request = require('supertest');
const db = require('../../src/db');
const createApp = require('../../src/app');
const { runMigrations } = require('../../src/migrations');

describe('Users API (e2e, in-memory MongoDB)', () => {
  let app;

  beforeAll(async () => {
    await db.init();
    await runMigrations();
    await db.getDb().collection('users').deleteMany({});
    app = createApp().callback();
  });

  afterAll(async () => {
    await db.shutdown();
  });

  test('полный цикл: создание -> список -> мягкое удаление', async () => {
    const created = await request(app)
      .post('/api/users')
      .send({ name: 'Иван', email: 'e2e@example.com', group_name: 'ББМО-01-23', age: 20 });
    expect(created.status).toBe(201);

    const list = await request(app).get('/api/users');
    expect(list.body.data.some((u) => u.email === 'e2e@example.com')).toBe(true);

    const deleted = await request(app).delete(`/api/users/${created.body.data._id}`);
    expect(deleted.status).toBe(200);

    const after = await request(app).get('/api/users');
    expect(after.body.data.some((u) => u.email === 'e2e@example.com')).toBe(false);
  });

  test('статистика считается через агрегацию', async () => {
    const response = await request(app).get('/api/users/stats');
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty('total');
  });
});
