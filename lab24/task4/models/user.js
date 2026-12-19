'use strict';

const { ObjectId } = require('mongodb');
const { getDb } = require('../db');

function collection() {
  return getDb().collection('users');
}

class User {
  static async findByEmail(email) {
    return collection().findOne({ email });
  }

  static async findById(id) {
    if (!ObjectId.isValid(id)) return null;
    return collection().findOne({ _id: new ObjectId(id) });
  }

  static async create(data) {
    const result = await collection().insertOne({
      ...data,
      refreshTokens: [],
      created_at: new Date().toISOString(),
    });
    return { _id: result.insertedId, ...data };
  }

  static async setRefreshToken(id, token) {
    await collection().updateOne({ _id: new ObjectId(id) }, { $push: { refreshTokens: token } });
  }

  static async clearRefreshToken(id, token) {
    await collection().updateOne({ _id: new ObjectId(id) }, { $pull: { refreshTokens: token } });
  }

  static async findAll() {
    return collection().find({}, { projection: { passwordHash: 0, refreshTokens: 0 } }).toArray();
  }
}

module.exports = User;
