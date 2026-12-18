'use strict';

// Модель студента: валидация на уровне приложения и JSON Schema MongoDB.

const studentSchema = {
  bsonType: 'object',
  required: ['name', 'group_name', 'course', 'grade'],
  properties: {
    name: { bsonType: 'string', minLength: 2, maxLength: 100, description: 'имя студента' },
    group_name: { bsonType: 'string', minLength: 1, description: 'группа' },
    course: { bsonType: 'int', minimum: 1, maximum: 4, description: 'курс' },
    grade: { bsonType: ['double', 'int', 'long'], minimum: 0, maximum: 5, description: 'средний балл' },
    email: { bsonType: 'string', pattern: '^[\\w.+-]+@[\\w-]+\\.[\\w.]+$', description: 'e-mail' },
    created_at: { bsonType: 'date' }
  }
};

const collectionValidator = { $jsonSchema: studentSchema };

function validateStudent(data = {}) {
  const errors = [];
  if (typeof data.name !== 'string' || data.name.trim().length < 2 || data.name.length > 100) {
    errors.push('name: строка от 2 до 100 символов');
  }
  if (typeof data.group_name !== 'string' || !data.group_name.trim()) {
    errors.push('group_name: непустая строка');
  }
  if (!Number.isInteger(data.course) || data.course < 1 || data.course > 4) {
    errors.push('course: целое число от 1 до 4');
  }
  const grade = Number(data.grade);
  if (!Number.isFinite(grade) || grade < 0 || grade > 5) {
    errors.push('grade: число от 0 до 5');
  }
  if (data.email !== undefined && !/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(data.email)) {
    errors.push('email: некорректный формат');
  }
  return errors;
}

function normalize(data) {
  return {
    name: data.name.trim(),
    group_name: data.group_name.trim(),
    course: data.course,
    grade: Number(data.grade),
    ...(data.email ? { email: data.email } : {}),
    created_at: new Date()
  };
}

module.exports = { studentSchema, collectionValidator, validateStudent, normalize };
