'use strict';

// Задание 4: JWT, роли, bcrypt и базовая защита API.

const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');
const bcrypt = require('bcryptjs');

const db = require('./db');
const User = require('./models/user');
const AuthService = require('./services/authService');
const { AuthError } = require('./services/authService');
const { authMiddleware, requireRole, canModify } = require('./middleware/auth');
const { securityHeaders, rateLimit, noSqlInjection, logAttempt } = require('./middleware/security');
const { config } = require('../lib/mongo');
const { ok, fail } = require('../lib/http');
const { line } = require('../lib/log');

const auth = new AuthService();

async function seedAdmin() {
  if (!(await User.findByEmail('admin@example.com'))) {
    await User.create({
      name: 'Администратор',
      email: 'admin@example.com',
      passwordHash: await bcrypt.hash('admin123', 10),
      group_name: 'ББМО-01-23',
      role: 'admin',
    });
    line('AUTH', 'Создан администратор admin@example.com / admin123');
  }
}

async function main() {
  await db.init();
  await seedAdmin();

  const app = new Koa();
  app.use(async (ctx, next) => {
    ctx.set('X-Group', config.GROUP);
    try {
      await next();
    } catch (error) {
      const status = error instanceof AuthError ? error.status : 500;
      if (status === 500) line('ERROR', error.message);
      fail(ctx, status, error instanceof AuthError ? error.message : 'Internal Server Error');
    }
  });
  app.use(securityHeaders);
  app.use(rateLimit);
  app.use(bodyParser());

  const router = new Router();

  router.post('/api/auth/register', noSqlInjection, async (ctx) => {
    const body = ctx.request.body || {};
    if (!body.email || !body.password || !body.name) {
      fail(ctx, 400, 'Validation failed', [{ field: 'email/password/name', message: 'обязательны' }]);
      return;
    }
    ok(ctx, await auth.register(body), 201);
  });

  router.post('/api/auth/login', noSqlInjection, async (ctx) => {
    const { email, password } = ctx.request.body || {};
    try {
      ok(ctx, await auth.login(email, password));
    } catch (error) {
      logAttempt(`FAILED login ${email || '<empty>'} from ${ctx.ip}`);
      throw error;
    }
  });

  router.post('/api/auth/refresh', async (ctx) => {
    ok(ctx, await auth.refresh(ctx.request.body?.refreshToken));
  });

  router.post('/api/auth/logout', async (ctx) => {
    ok(ctx, await auth.logout(ctx.request.body?.refreshToken));
  });

  router.get('/api/users', async (ctx) => ok(ctx, await User.findAll()));

  router.post('/api/users', authMiddleware, noSqlInjection, async (ctx) => {
    const body = ctx.request.body || {};
    const user = await User.create({
      name: body.name,
      email: body.email,
      group_name: body.group_name || 'ББМО-01-23',
    });
    ok(ctx, user, 201);
  });

  router.get('/api/admin/users', authMiddleware, requireRole('admin'), async (ctx) => {
    ok(ctx, { users: await User.findAll(), requestedBy: ctx.user.email });
  });

  router.delete('/api/users/:id', authMiddleware, async (ctx) => {
    if (!canModify(ctx)) {
      fail(ctx, 403, 'Forbidden: admin or owner required');
      return;
    }
    const removed = await require('./models/user');
    const user = await removed.findById(ctx.params.id);
    if (!user) {
      fail(ctx, 404, 'User not found');
      return;
    }
    await db.getDb().collection('users').deleteOne({ _id: user._id });
    ok(ctx, { deleted: true, id: ctx.params.id });
  });

  app.use(router.routes()).use(router.allowedMethods());

  const server = app.listen(config.PORT, () => {
    console.log(`[INFO] Auth REST API на порту ${config.PORT}`);
    console.log('[INFO] JWT HS256: access 15m, refresh 7d; роли user/admin/moderator');
  });

  async function shutdown() {
    await new Promise((resolve) => server.close(resolve));
    await db.shutdown();
    process.exit(0);
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error(`✖ Ошибка запуска: ${error.message}`);
  process.exitCode = 1;
});
