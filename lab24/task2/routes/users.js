'use strict';

const Router = require('@koa/router');
const controller = require('../controllers/userController');
const validation = require('../middleware/validation');
const { userSchema } = require('../../lib/validate');

const router = new Router({ prefix: '/api/users' });

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validation(userSchema), controller.create);
router.put('/:id', validation(userSchema), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
