'use strict';

const { ObjectId } = require('mongodb');
const { getDb } = require('../db');
const { line } = require('../../lib/log');

class User {
  static collection() {
    return getDb().collection('users');
  }

  static async findAll(options = {}) {
    line('MODEL', 'findAll');
    return this.collection().find(options.filter || {}).sort(options.sort || { created_at: -1 }).toArray();
  }

  static async findById(id) {
    line('MODEL', `findById ${id}`);
    if (!ObjectId.isValid(id)) return null;
    return this.collection().findOne({ _id: new ObjectId(id) });
  }

  static async findByEmail(email) {
    line('MODEL', `findByEmail ${email}`);
    return this.collection().findOne({ email });
  }

  static async create(data) {
    line('MODEL', 'insertOne');
    const doc = { ...data, created_at: new Date().toISOString() };
    const result = await this.collection().insertOne(doc);
    return { _id: result.insertedId, ...doc };
  }

  static async update(id, data) {
    line('MODEL', `updateOne ${id}`);
    const { _id, ...changes } = data;
    await this.collection().updateOne({ _id: new ObjectId(id) }, { $set: changes });
    return this.findById(id);
  }

  static async delete(id) {
    line('MODEL', `deleteOne ${id}`);
    if (!ObjectId.isValid(id)) return false;
    const result = await this.collection().deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount > 0;
  }
}

module.exports = User;
