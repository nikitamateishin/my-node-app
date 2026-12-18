'use strict';

// Задание 4: Data Access Object для таблицы students.
// Класс инкапсулирует SQL, использует пул, все методы асинхронные.

const GROUP_RE = /^(?:ББМО-\d{2}-\d{2}|478)$/;
const SORT_COLUMNS = {
  name: 'name',
  grade: 'grade',
  created_at: 'created_at',
  id: 'id'
};

function validationError(message) {
  const error = new Error(message);
  error.name = 'ValidationError';
  error.code = 'ER_VALIDATION';
  return error;
}

function validateStudent(data, { partial = false } = {}) {
  const result = {};
  if (!partial || data.name !== undefined) {
    if (typeof data.name !== 'string' || data.name.trim().length < 2 || data.name.length > 100) {
      throw validationError('name слишком короткое (мин. 2 символа) или длинное (макс. 100)');
    }
    result.name = data.name.trim();
  }
  if (!partial || data.group_name !== undefined) {
    if (typeof data.group_name !== 'string' || !GROUP_RE.test(data.group_name)) {
      throw validationError('group_name не соответствует формату ББМО-XX-XX (или 478)');
    }
    result.group_name = data.group_name;
  }
  if (!partial || data.course !== undefined) {
    const course = Number(data.course);
    if (!Number.isInteger(course) || course < 1 || course > 4) {
      throw validationError('course должен быть целым числом от 1 до 4');
    }
    result.course = course;
  }
  if (!partial || data.grade !== undefined) {
    if (data.grade !== null && data.grade !== undefined) {
      const grade = Number(data.grade);
      if (!Number.isFinite(grade) || grade < 0 || grade > 5) {
        throw validationError('grade должен быть от 0 до 5 или NULL');
      }
      result.grade = grade;
    } else {
      result.grade = null;
    }
  }
  return result;
}

class StudentDAO {
  constructor(pool) {
    this.pool = pool;
  }

  async create(data, connection = this.pool) {
    const values = validateStudent(data);
    const [result] = await connection.execute(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      [values.name, values.group_name, values.course, values.grade]
    );
    return { id: result.insertId, ...values };
  }

  async findById(id) {
    const [rows] = await this.pool.execute('SELECT * FROM students WHERE id = ?', [id]);
    return rows[0] ?? null;
  }

  async findAll(options = {}) {
    const {
      group_name, course, grade_min, grade_max,
      sortBy = 'id', order = 'ASC', limit = 10, offset = 0
    } = options;

    const where = [];
    const params = [];
    if (group_name !== undefined) {
      where.push('group_name = ?');
      params.push(group_name);
    }
    if (course !== undefined) {
      where.push('course = ?');
      params.push(Number(course));
    }
    if (grade_min !== undefined) {
      where.push('grade >= ?');
      params.push(Number(grade_min));
    }
    if (grade_max !== undefined) {
      where.push('grade <= ?');
      params.push(Number(grade_max));
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const column = SORT_COLUMNS[sortBy] ?? 'id';
    const direction = String(order).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    const take = Math.min(Math.max(Number(limit) || 10, 1), 100);
    const skip = Math.max(Number(offset) || 0, 0);

    const [[{ total }]] = await this.pool.query(
      `SELECT COUNT(*) AS total FROM students ${clause}`, params
    );
    const [rows] = await this.pool.execute(
      `SELECT * FROM students ${clause} ORDER BY ${column} ${direction} LIMIT ? OFFSET ?`,
      [...params, take, skip]
    );
    return {
      rows,
      total,
      limit: take,
      offset: skip,
      page: Math.floor(skip / take) + 1,
      pages: Math.ceil(total / take) || 1
    };
  }

  async update(id, data) {
    const values = validateStudent(data, { partial: true });
    const entries = Object.entries(values);
    if (!entries.length) throw validationError('нет полей для обновления');
    const sets = entries.map(([key]) => `${key} = ?`).join(', ');
    const [result] = await this.pool.execute(
      `UPDATE students SET ${sets} WHERE id = ?`,
      [...entries.map(([, value]) => value), id]
    );
    return { affectedRows: result.affectedRows, changedRows: result.changedRows };
  }

  async delete(id) {
    const [result] = await this.pool.execute('DELETE FROM students WHERE id = ?', [id]);
    return { affectedRows: result.affectedRows };
  }

  async search(query) {
    const pattern = `%${String(query).replace(/[\\%_]/g, '\\$&')}%`;
    const [rows] = await this.pool.execute(
      'SELECT * FROM students WHERE name LIKE ? ORDER BY name LIMIT 50',
      [pattern]
    );
    return rows;
  }

  async getStats() {
    const [rows] = await this.pool.query(`
      SELECT COUNT(*) AS total,
             ROUND(AVG(grade), 2) AS averageGrade,
             MIN(grade) AS minGrade,
             MAX(grade) AS maxGrade
      FROM students
    `);
    const [byGroup] = await this.pool.query(
      'SELECT group_name, COUNT(*) AS count FROM students GROUP BY group_name ORDER BY group_name'
    );
    const [byCourse] = await this.pool.query(
      'SELECT course, COUNT(*) AS count FROM students GROUP BY course ORDER BY course'
    );
    return {
      ...rows[0],
      byGroup: Object.fromEntries(byGroup.map(row => [row.group_name, row.count])),
      byCourse: Object.fromEntries(byCourse.map(row => [`${row.course} курс`, row.count]))
    };
  }
}

module.exports = StudentDAO;
