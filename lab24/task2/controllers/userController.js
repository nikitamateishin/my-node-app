'use strict';

const UserService = require('../services/userService');
const { ok } = require('../../lib/http');
const { line } = require('../../lib/log');

const service = new UserService();

async function list(ctx) {
  line('CONTROLLER', 'GET /api/users');
  ok(ctx, await service.list());
}

async function getById(ctx) {
  line('CONTROLLER', `GET /api/users/${ctx.params.id}`);
  ok(ctx, await service.getById(ctx.params.id));
}

async function create(ctx) {
  line('CONTROLLER', 'POST /api/users');
  ok(ctx, await service.create(ctx.validated || ctx.request.body), 201);
}

async function update(ctx) {
  line('CONTROLLER', `PUT /api/users/${ctx.params.id}`);
  ok(ctx, await service.update(ctx.params.id, ctx.validated || ctx.request.body));
}

async function remove(ctx) {
  line('CONTROLLER', `DELETE /api/users/${ctx.params.id}`);
  ok(ctx, await service.remove(ctx.params.id));
}

module.exports = { list, getById, create, update, remove };
