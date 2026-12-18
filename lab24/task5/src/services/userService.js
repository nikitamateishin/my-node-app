'use strict';

const User = require('../models/user');
const { line } = require('../../../lib/log');

class ServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class UserService {
  constructor(model = User) {
    this.model = model;
  }

  async list(filter = {}) {
    return this.model.findAll(filter);
  }

  async create(data) {
    if (await this.model.findByEmail(data.email)) throw new ServiceError(409, 'Email already exists');
    line('SERVICE', `Создание пользователя: ${data.email}`);
    return this.model.create(data);
  }

  async update(id, data) {
    if (!(await this.model.findById(id))) throw new ServiceError(404, 'User not found');
    return this.model.update(id, data);
  }

  async remove(id) {
    if (!(await this.model.findById(id))) throw new ServiceError(404, 'User not found');
    await this.model.softDelete(id);
    return { deleted: true, id, soft: true };
  }

  async restore(id) {
    const user = await this.model.restore(id);
    if (!user) throw new ServiceError(404, 'User not found');
    return user;
  }

  async stats() {
    const facet = await this.model.aggregate([
      {
        $facet: {
          total: [{ $match: { deleted_at: null } }, { $count: 'count' }],
          averageAge: [{ $group: { _id: null, value: { $avg: '$age' } } }],
          byGroup: [{ $group: { _id: '$group_name', count: { $sum: 1 } } }],
        },
      },
    ]);
    const result = facet[0] || {};
    return {
      total: result.total?.[0]?.count || 0,
      averageAge: Number((result.averageAge?.[0]?.value || 0).toFixed(1)),
      byGroup: Object.fromEntries((result.byGroup || []).map((x) => [x._id, x.count])),
    };
  }
}

module.exports = UserService;
module.exports.ServiceError = ServiceError;
