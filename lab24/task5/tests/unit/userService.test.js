'use strict';

const UserService = require('../../src/services/userService');

function fakeModel() {
  return {
    findAll: jest.fn(async () => [{ name: 'Иван' }]),
    findByEmail: jest.fn(async () => null),
    create: jest.fn(async (data) => ({ _id: '1', ...data })),
    findById: jest.fn(async () => ({ _id: '1', email: 'ivan@example.com' })),
    update: jest.fn(async (id, data) => ({ _id: id, ...data })),
    softDelete: jest.fn(async () => {}),
    restore: jest.fn(async () => ({ _id: '1' })),
    aggregate: jest.fn(async () => [{
      total: [{ count: 12 }],
      averageAge: [{ value: 21.5 }],
      byGroup: [{ _id: 'ББМО-01-23', count: 12 }],
    }]),
  };
}

describe('UserService (unit)', () => {
  test('создаёт пользователя', async () => {
    const model = fakeModel();
    const service = new UserService(model);
    const user = await service.create({ email: 'ivan@example.com', name: 'Иван' });
    expect(model.create).toHaveBeenCalled();
    expect(user._id).toBe('1');
  });

  test('не допускает дубликат email', async () => {
    const model = fakeModel();
    model.findByEmail.mockResolvedValue({ _id: '1' });
    const service = new UserService(model);
    await expect(service.create({ email: 'ivan@example.com' })).rejects.toMatchObject({ status: 409 });
  });

  test('мягко удаляет пользователя', async () => {
    const model = fakeModel();
    const service = new UserService(model);
    const result = await service.remove('1');
    expect(result).toEqual({ deleted: true, id: '1', soft: true });
    expect(model.softDelete).toHaveBeenCalledWith('1');
  });

  test('возвращает статистику', async () => {
    const service = new UserService(fakeModel());
    const stats = await service.stats();
    expect(stats).toEqual({ total: 12, averageAge: 21.5, byGroup: { 'ББМО-01-23': 12 } });
  });
});
