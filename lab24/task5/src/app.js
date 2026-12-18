'use strict';

const Koa = require('koa');
const bodyParser = require('koa-bodyparser');

const UserService = require('./services/userService');
const User = require('./models/user');
const routes = require('./routes');
const errorMiddleware = require('./middleware/errors');
const logger = require('./middleware/logger');
const security = require('./middleware/security');
const { serveDocs, spec } = require('./swagger');
const { ok, fail } = require('../../lib/http');
const config = require('../../config');

function createApp({ services, model, emit, dbReady = true } = {}) {
  const app = new Koa();
  const users = services?.users || new UserService(model || User);

  app.use(errorMiddleware);
  app.use(logger);
  app.use(security);
  app.use(bodyParser());
  app.use(async (ctx, next) => {
    ctx.services = { users, model: model || User };
    ctx.emit = emit;
    ctx.dbReady = dbReady;
    ctx.set('X-Group', config.GROUP);
    await next();
  });

  app.use(async (ctx, next) => {
    if (ctx.path === '/api-docs') return serveDocs(ctx);
    if (ctx.path === '/api-docs.json') return ok(ctx, spec);
    await next();
  });

  app.use(routes.routes()).use(routes.allowedMethods());
  app.use((ctx) => fail(ctx, 404, 'Not found'));

  return app;
}

module.exports = createApp;
