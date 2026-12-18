'use strict';

const { ObjectId } = require('mongodb');
const User = require('../models/user');
 const { ok, fail } = require('../../lib/http');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function checkId(id) {
  if (!ObjectId.isValid(id)) throw new HttpError(404, 'User not found');
  return new ObjectId(id);
}

async function list(ctx) {
  ok(ctx, await User.findAll());
}

async function getById(ctx) {
  const user = await User.findById(checkId(ctx.params.id));
  if (!user) throw new HttpError(404, 'User not found');
  ok(ctx, user);
}

async function create(ctx) {
  const body = ctx.request.body || {};
  const details = User.validate(body);
  if (details.length) throw new HttpError(400, 'Validation failed', details);
  if (await User.findByEmail(body.email)) throw new HttpError(409, 'Email already exists');
  ok(ctx, await User.create({
    name: body.name,
    email: body.email,
    group_name: body.group_name,
    age: body.age,
  }), 201);
}

async function update(ctx) {
  const id = checkId(ctx.params.id);
  const body = ctx.request.body || {};
  const details = User.validate(body);
  if (details.length) throw new HttpError(400, 'Validation failed', details);
  const current = await User.findById(id);
  if (!current) throw new HttpError(404, 'User not found');
  const duplicate = await User.findByEmail(body.email);
  if (duplicate && String(duplicate._id) !== String(id)) throw new HttpError(409, 'Email already exists');
  ok(ctx, await User.update(String(id), body));
}

async function remove(ctx) {
  const id = checkId(ctx.params.id);
  if (!(await User.delete(String(id)))) throw new HttpError(404, 'User not found');
  ok(ctx, { deleted: true, id: String(id) });
}

module.exports = { list, getById, create, update, remove, HttpError };
