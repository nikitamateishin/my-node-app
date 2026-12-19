'use strict';

const db = require('../db');

async function runMigrations() {
  const database = db.getDb();
  await database.collection('users').createIndex({ email: 1 }, { unique: true });
  await database.collection('users').createIndex({ group_name: 1, course: 1 });
  await database.collection('users').createIndex({ name: 'text', email: 'text' });
  console.log('[INFO] Миграции применены: unique email, group/course, text index');
}

module.exports = { runMigrations };
