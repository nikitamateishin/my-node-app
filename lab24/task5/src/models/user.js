'use strict';

const { ObjectId } = require('mongodb');
const { getDb } = require('../db');

function collection() {
  return getDb().collection('users');
}

class User {
  static async findAll(filter = {}) {
    return collection().find({ ...filter, deleted_at: null }).sort({ created_at: -1 }).toArray();
  }

  static async findById(id) {
    if (!ObjectId.isValid(id)) return null;
    return collection().findOne({ _id: new ObjectId(id), deleted_at: null });
  }

  static async findByEmail(email) {
    return collection().findOne({ email, deleted_at: null });
  }

  static async create(data) {
    const doc = { ...data, deleted_at: null, created_at: new Date().toISOString() };
    const result = await collection().insertOne(doc);
    return { _id: result.insertedId, ...doc };
  }

  static async update(id, changes) {
    await collection().updateOne({ _id: new ObjectId(id) }, { $set: changes });
    return this.findById(id);
  }

  static async softDelete(id) {
    await collection().updateOne({ _id: new ObjectId(id) }, { $set: { deleted_at: new Date().toISOString() } });
  }

  static async restore(id) {
    await collection().updateOne({ _id: new ObjectId(id) }, { $set: { deleted_at: null } });
    return this.findById(id);
  }

  static async insertMany(docs) {
    await collection().insertMany(docs.map((doc) => ({ ...doc, deleted_at: null, created_at: new Date().toISOString() })));
    return docs.length;
  }

  static async aggregate(pipeline) {
    return collection().aggregate(pipeline).toArray();
  }
}

module.exports = User;
