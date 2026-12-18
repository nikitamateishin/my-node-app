'use strict';

const StudentDAO = require('../StudentDAO');
const cache = require('./cache');
const { transaction } = require('../db');
const { toPublic } = require('../models/student');
const { instrument } = require('../middleware/database');

function dao(pool) {
  return new StudentDAO(pool);
}

async function list(pool, options = {}) {
  const key = `students:list:${JSON.stringify(options)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const result = await dao(pool).findAll(options);
  const payload = {
    data: result.rows.map(toPublic),
    pagination: {
      total: result.total,
      limit: result.limit,
      offset: result.offset,
      pages: result.pages,
      page: result.page
    }
  };
  return cache.set(key, payload);
}

async function get(pool, id) {
  const key = `students:${id}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const row = await dao(pool).findById(id);
  if (!row) return null;
  return cache.set(key, toPublic(row));
}

async function create(pool, data) {
  const created = await dao(pool).create(data);
  cache.invalidate('students:');
  return toPublic({ ...created, created_at: new Date() });
}

async function update(pool, id, data) {
  const result = await dao(pool).update(id, data);
  cache.invalidate('students:');
  return result;
}

async function remove(pool, id) {
  const result = await dao(pool).delete(id);
  cache.invalidate('students:');
  return result;
}

async function stats(pool) {
  const key = 'students:stats';
  const hit = cache.get(key);
  if (hit) return hit;
  return cache.set(key, await dao(pool).getStats());
}

async function batch(pool, items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    const error = new Error('Тело запроса должно быть массивом от 1 до 100 студентов');
    error.name = 'ValidationError';
    error.code = 'ER_VALIDATION';
    throw error;
  }
  const created = await transaction(pool, async connection => {
    const result = [];
    const logged = instrument(connection);
    for (const item of items) {
      result.push(await dao(pool).create(item, logged));
    }
    return result;
  });
  cache.invalidate('students:');
  return { created: created.length, transaction: 'committed', ids: created.map(row => row.id) };
}

module.exports = { list, get, create, update, remove, stats, batch };
