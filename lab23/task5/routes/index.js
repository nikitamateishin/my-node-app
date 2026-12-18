'use strict';

const Router = require('@koa/router');
const students = require('../controllers/students');
const metrics = require('../controllers/metrics');

const router = new Router({ prefix: '/api' });

router.get('/students', students.list);
router.get('/students/stats', students.stats);
router.get('/students/search', students.search);
router.get('/students/:id', students.getById);
router.post('/students', students.create);
router.put('/students/:id', students.update);
router.delete('/students/:id', students.remove);
router.post('/students/batch', students.batch);
router.get('/metrics', metrics.get);

module.exports = router;
