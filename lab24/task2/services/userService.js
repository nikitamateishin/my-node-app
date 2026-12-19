'use strict';

const bcrypt = require('bcryptjs');
const User = require('../models/user');
const { line } = require('../../lib/log');

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class UserService {
  async list(options) {
    line('SERVICE', 'Получение списка пользователей');
    return User.findAll(options);
  }

  async getById(id) {
    line('SERVICE', `Получение пользователя ${id}`);
    const user = await User.findById(id);
    if (!user) throw new AppError(404, 'User not found');
    return user;
  }

  async create(data) {
    line('SERVICE', `Проверка уникальности email: ${data.email}`);
    if (await User.findByEmail(data.email)) {
      line('SERVICE', 'Email уже существует');
      throw new AppError(409, 'Email already exists');
    }
    const doc = { ...data };
    if (doc.password) {
      line('SERVICE', 'Хэширование пароля bcrypt (10 раундов)');
      doc.passwordHash = await bcrypt.hash(doc.password, 10);
      delete doc.password;
    }
    const user = await User.create(doc);
    line('SERVICE', `Email отправлен: ${doc.email}`);
    return user;
  }

  async update(id, data) {
    line('SERVICE', `Обновление пользователя ${id}`);
    const current = await User.findById(id);
    if (!current) throw new AppError(404, 'User not found');
    if (data.email && data.email !== current.email) {
      const duplicate = await User.findByEmail(data.email);
      if (duplicate) throw new AppError(409, 'Email already exists');
    }
    return User.update(id, data);
  }

  async remove(id) {
    line('SERVICE', `Удаление пользователя ${id}`);
    if (!(await User.delete(id))) throw new AppError(404, 'User not found');
    return { deleted: true, id };
  }
}

module.exports = UserService;
module.exports.AppError = AppError;
