'use strict';

// Data Access Object для коллекции students.

const { ObjectId } = require('mongodb');
const { validateStudent, normalize } = require('../models/student');
const { shortId } = require('../../lib/format');

function timestamp() {
  return new Date().toISOString();
}

class StudentDAO {
  constructor(db) {
    this.db = db;
    this.collection = db.collection('students');
  }

  async ensureIndexes() {
    const names = await Promise.all([
      this.collection.createIndex({ group_name: 1 }),
      this.collection.createIndex({ group_name: 1, grade: -1 }),
      this.collection.createIndex({ name: 'text' }),
      this.collection.createIndex({ email: 1 }, { unique: true, sparse: true })
    ]);
    console.log(`[INFO] Индексы созданы: ${names.join(', ')}`);
    return names;
  }

  async create(data) {
    const errors = validateStudent(data);
    if (errors.length) {
      const error = new Error(`Валидация: ${errors.join('; ')}`);
      error.status = 400;
      throw error;
    }
    const doc = normalize(data);
    const result = await this.collection.insertOne(doc);
    console.log(`[${timestamp()}] [DAO] insertOne ${shortId(result.insertedId)}`);
    return { ...doc, _id: result.insertedId };
  }

  async findById(id) {
    if (!ObjectId.isValid(id)) {
      const error = new Error('Некорректный ObjectId');
      error.status = 400;
      throw error;
    }
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    if (!doc) {
      const error = new Error('Студент не найден');
      error.status = 404;
      throw error;
    }
    console.log(`[${timestamp()}] [DAO] findById ${id}`);
    return doc;
  }

  async findAll({ limit = 10, offset = 0, sort = 'grade', order = 'desc', group_name } = {}) {
    const filter = group_name ? { group_name } : {};
    const sortField = ['name', 'grade', 'course', 'group_name'].includes(sort) ? sort : 'grade';
    const docs = await this.collection
      .find(filter)
      .sort({ [sortField]: order === 'asc' ? 1 : -1 })
      .skip(Number(offset))
      .limit(Number(limit))
      .toArray();
    const total = await this.collection.countDocuments(filter);
    console.log(`[${timestamp()}] [DAO] findAll limit=${limit} offset=${offset} (${total} всего)`);
    return { data: docs, pagination: { total, limit: Number(limit), offset: Number(offset) } };
  }

  async update(id, data) {
    if (!ObjectId.isValid(id)) {
      const error = new Error('Некорректный ObjectId');
      error.status = 400;
      throw error;
    }
    const errors = validateStudent({ ...data, name: data.name || 'Пустое имя', group_name: data.group_name || '478', course: data.course || 1, grade: data.grade ?? 0 });
    if (errors.length && Object.keys(data).length) {
      const error = new Error(`Валидация: ${errors.join('; ')}`);
      error.status = 400;
      throw error;
    }
    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { ...data, updated_at: new Date() } }
    );
    if (!result.matchedCount) {
      const error = new Error('Студент не найден');
      error.status = 404;
      throw error;
    }
    console.log(`[${timestamp()}] [DAO] updateOne ${id}, modified=${result.modifiedCount}`);
    return this.findById(id);
  }

  async delete(id) {
    if (!ObjectId.isValid(id)) {
      const error = new Error('Некорректный ObjectId');
      error.status = 400;
      throw error;
    }
    const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
    console.log(`[${timestamp()}] [DAO] deleteOne ${id}, deleted=${result.deletedCount}`);
    if (!result.deletedCount) {
      const error = new Error('Студент не найден');
      error.status = 404;
      throw error;
    }
    return { deleted: result.deletedCount };
  }

  async search(query) {
    if (!query || !query.trim()) return { found: 0, data: [] };
    const docs = await this.collection
      .find(
        { $text: { $search: query } },
        { projection: { _id: 0, name: 1, group_name: 1, grade: 1, score: { $meta: 'textScore' } } }
      )
      .sort({ score: { $meta: 'textScore' } })
      .limit(20)
      .toArray();
    console.log(`[${timestamp()}] [DAO] search "${query}" → ${docs.length}`);
    return { found: docs.length, data: docs };
  }

  async getStats() {
    const [row] = await this.collection.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          averageGrade: { $avg: '$grade' }
        }
      }
    ]).toArray();
    const byGroup = await this.collection.aggregate([
      { $group: { _id: '$group_name', count: { $sum: 1 } } }
    ]).toArray();
    console.log(`[${timestamp()}] [DAO] getStats (агрегация)`);
    return {
      total: row ? row.total : 0,
      averageGrade: row ? Number(row.averageGrade.toFixed(2)) : 0,
      byGroup: Object.fromEntries(byGroup.map(x => [x._id, x.count]))
    };
  }

  async batchCreate(array) {
    if (!Array.isArray(array) || !array.length) {
      const error = new Error('Ожидался непустой массив студентов');
      error.status = 400;
      throw error;
    }
    for (const item of array) {
      const errors = validateStudent(item);
      if (errors.length) {
        const error = new Error(`Валидация: ${errors.join('; ')}`);
        error.status = 400;
        throw error;
      }
    }
    const session = this.db.client.startSession();
    try {
      console.log(`[${timestamp()}] BEGIN TRANSACTION`);
      session.startTransaction();
      const docs = array.map(normalize);
      const result = await this.collection.insertMany(docs, { session });
      console.log(`[${timestamp()}] insertMany (${result.insertedCount} документов)`);
      await session.commitTransaction();
      console.log(`[${timestamp()}] COMMIT`);
      return { inserted: result.insertedCount, transaction: 'committed' };
    } catch (error) {
      await session.abortTransaction();
      console.log(`[${timestamp()}] ABORT: ${error.message}`);
      throw error;
    } finally {
      await session.endSession();
    }
  }
}

module.exports = StudentDAO;
