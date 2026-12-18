'use strict';

const Router = require('@koa/router');
const controllers = require('../controllers/users');
const metrics = require('../services/metrics');
const { ok } = require('../../../lib/http');
const config = require('../../../config');

const router = new Router();

router.get('/health', (ctx) => {
  ok(ctx, { status: 'ok', uptime: Math.floor(process.uptime()), db: ctx.dbReady ? 'connected' : 'unknown' });
});

router.get('/ready', (ctx) => {
  ctx.status = ctx.dbReady ? 200 : 503;
  ok(ctx, { ready: Boolean(ctx.dbReady) }, ctx.status);
});

router.get('/metrics', (ctx) => {
  ctx.type = 'text/plain; version=0.0.4';
  ctx.body = metrics.prometheus();
});

router.get('/api/users', controllers.list);
router.post('/api/users', controllers.create);
router.put('/api/users/:id', controllers.update);
router.delete('/api/users/:id', controllers.remove);
router.post('/api/users/:id/restore', controllers.restore);
router.get('/api/users/stats', controllers.stats);

router.get('/api/users/export', async (ctx) => {
  const users = await ctx.services.users.list();
  const rows = ['name,email,group_name,age,course', ...users.map((u) =>
    [u.name, u.email, u.group_name, u.age, u.course].join(','))];
  ctx.type = 'text/csv; charset=utf-8';
  ctx.body = rows.join('\n') + '\n';
});

router.post('/api/users/import', async (ctx) => {
  const lines = String(ctx.request.body?.csv || '').trim().split('\n').slice(1);
  const docs = lines.filter(Boolean).map((line) => {
    const [name, email, group_name, age, course] = line.split(',');
    return { name, email, group_name, age: Number(age), course: Number(course) };
  }).filter((doc) => doc.name && doc.email);
  await ctx.services.model.insertMany(docs);
  ok(ctx, { imported: docs.length }, 201);
});

router.post('/api/users/:id/avatar', (ctx) => {
  const base64 = String(ctx.request.body?.avatarBase64 || '');
  ok(ctx, { id: ctx.params.id, avatarBytes: Math.floor(base64.length * 0.75) });
});

router.get('/api/protocol', (ctx) => ok(ctx, {
  group: config.GROUP,
  secure: Boolean(ctx.request.socket.encrypted),
  port: ctx.request.socket.localPort,
}));

module.exports = router;
