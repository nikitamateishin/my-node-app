'use strict';

const { toPublic } = require('../models/group');
const { toPublic: toStudent } = require('../models/student');
const cache = require('./cache');

async function list(pool) {
  const [rows] = await pool.query('SELECT id, name FROM student_groups ORDER BY id');
  return rows.map(toPublic);
}

async function create(pool, data) {
  const id = String(data?.id ?? '').trim();
  const name = String(data?.name ?? '').trim();
  if (!id || !name) {
    const error = new Error('group id и name обязательны');
    error.name = 'ValidationError';
    error.code = 'ER_VALIDATION';
    throw error;
  }
  await pool.execute('INSERT INTO student_groups (id, name) VALUES (?, ?)', [id, name]);
  cache.invalidate('students:');
  return { id, name };
}

async function students(pool, id) {
  const [rows] = await pool.execute(
    'SELECT * FROM students WHERE group_name = ? ORDER BY grade DESC LIMIT 50', [id]
  );
  return rows.map(toStudent);
}

module.exports = { list, create, students };
