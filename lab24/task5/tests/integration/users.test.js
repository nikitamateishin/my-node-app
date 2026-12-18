'use strict';

const request = require('supertest');
const createApp = require('../../src/app');

const users = {
  list: jest.fn(async () => [{ name: 'Иван', email: 'ivan@example.com' }]),
  create: jest.fn(async (data) => ({ _id: '1', ...data })),
  update: jest.fn(async (id, data) => ({ _id: id, ...data })),
  remove: jest.fn(async (id) => ({ deleted: true, id })),
  restore: jest.fn(async (id) => ({ _id: id })),
  stats: jest.fn(async () => ({ total: 1, averageAge: 20, byGroup: {} })),
};

const model = { insertMany: jest.fn(async () => 1) };
const emit = jest.fn();
const app = createApp({ services: { users }, model, emit }).callback();

describe('Users API (integration)', () => {
  test('GET /api/users возвращает data и X-Group', async () => {
    const response = await request(app).get('/api/users');
    expect(response.status).toBe(200);
    expect(response.headers['x-group']).toBe('478');
    expect(response.body.data).toHaveLength(1);
  });

  test('POST /api/users валидирует тело', async () => {
    const response = await request(app)
      .post('/api/users')
      .send({ name: 'И', email: 'bad', group_name: 'x' });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Validation failed');
    expect(response.body.details.length).toBeGreaterThan(0);
  });

  test('POST /api/users создаёт пользователя', async () => {
    const response = await request(app)
      .post('/api/users')
      .send({ name: 'Иван', email: 'ivan@example.com', group_name: 'ББМО-01-23' });
    expect(response.status).toBe(201);
    expect(emit).toHaveBeenCalledWith('user-created', expect.any(Object));
  });

  test('GET /health и /metrics работают', async () => {
    const health = await request(app).get('/health');
    expect(health.body.data.status).toBe('ok');
    const metrics = await request(app).get('/metrics');
    expect(metrics.text).toContain('http_requests_total');
  });

  test('неизвестный путь возвращает 404', async () => {
    const response = await request(app).get('/nope');
    expect(response.status).toBe(404);
  });
});
