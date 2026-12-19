'use strict';

const { getDb } = require('../db');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GROUP_RE = /^ББМО-\d{2}-\d{2}$/;

function validate(data) {
  const details = [];
  if (typeof data.name !== 'string' || data.name.trim().length < 2) {
    details.push({ field: 'name', message: 'минимум 2 символа' });
  }
  if (typeof data.email !== 'string' || !EMAIL_RE.test(data.email)) {
    details.push({ field: 'email', message: 'неверный формат' });
  }
  if (typeof data.group_name !== 'string' || !GROUP_RE.test(data.group_name)) {
    details.push({ field: 'group_name', message: 'формат ББМО-XX-XX' });
  }
  if (data.age !== undefined && (!Number.isInteger(data.age) || data.age < 16 || data.age > 100)) {
    details.push({ field: 'age', message: 'целое от 16 до 100' });
  }
  return details;
}

class User {
  static collection() {
    return getDb().collection('users');
  }

  static validate(data) {
    return validate(data);
  }

  static async findAll() {
    return this.collection().find({}).sort({ created_at: -1 }).toArray();
  }

  static async findById(id) {
    return this.collection().findOne({ _id: new (require('mongodb').ObjectId)(id) });
  }

  static async findByEmail(email) {
    return this.collection().findOne({ email });
  }

  static async create(data) {
    const doc = { ...data, created_at: new Date().toISOString() };
    const result = await this.collection().insertOne(doc);
    return { _id: result.insertedId, ...doc };
  }

  static async update(id, data) {
    const { _id, ...changes } = data;
    await this.collection().updateOne(
      { _id: new (require('mongodb').ObjectId)(id) },
      { $set: changes },
    );
    return this.findById(id);
  }

  static async delete(id) {
    const result = await this.collection().deleteOne({ _id: new (require('mongodb').ObjectId)(id) });
    return result.deletedCount > 0;
  }
}

module.exports = User;
