'use strict';

const Joi = require('joi');

const groupName = Joi.string().pattern(/^ББМО-\d{2}-\d{2}$/).required().messages({
  'string.pattern.base': 'group_name должен быть в формате ББМО-XX-XX',
});

const userSchema = Joi.object({
  name: Joi.string().min(2).max(100).required().messages({
    'string.min': 'минимум 2 символа',
    'any.required': 'name обязателен',
  }),
  email: Joi.string().email().required().messages({
    'string.email': 'неверный формат email',
    'any.required': 'email обязателен',
  }),
  group_name: groupName,
  age: Joi.number().integer().min(16).max(100),
  course: Joi.number().integer().min(1).max(4),
  password: Joi.string().min(6),
});

const querySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  group_name: Joi.string().pattern(/^ББМО-\d{2}-\d{2}$/),
  course: Joi.number().integer().min(1).max(4),
  age_min: Joi.number().integer().min(16).max(100),
  age_max: Joi.number().integer().min(16).max(100),
  sort: Joi.string().valid('name', '-name', 'age', '-age', 'created_at', '-created_at'),
  search: Joi.string().max(100),
  q: Joi.string().max(100),
});

function detailsOf(error) {
  return error.details.map((item) => ({ field: item.path.join('.'), message: item.message }));
}

module.exports = { Joi, userSchema, querySchema, groupName, detailsOf };
