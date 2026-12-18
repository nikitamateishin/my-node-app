'use strict';

const { detailsOf } = require('../../lib/validate');
const { fail } = require('../../lib/http');

module.exports = function validation(schema) {
  return async (ctx, next) => {
    const { error, value } = schema.validate(ctx.request.body || {}, { abortEarly: false, stripUnknown: true });
    if (error) {
      fail(ctx, 400, 'Validation failed', detailsOf(error));
      return;
    }
    ctx.validated = value;
    await next();
  };
};
