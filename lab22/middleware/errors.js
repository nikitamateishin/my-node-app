'use strict';

// Централизованная обработка ошибок с маппингом MySQL -> HTTP.
const STATUS_MAP = {
  ER_DUP_ENTRY: 409,
  ER_NO_REFERENCED_ROW: 400,
  ER_NO_REFERENCED_ROW_2: 400,
  ER_BAD_NULL_ERROR: 400,
  ER_PARSE_ERROR: 400,
  ER_ACCESS_DENIED_ERROR: 503,
  ECONNREFUSED: 503,
  PROTOCOL_CONNECTION_LOST: 503,
  ER_VALIDATION: 400
};

module.exports = async function errors(ctx, next) {
  try {
    await next();
  } catch (error) {
    const status = STATUS_MAP[error.code] || (error.name === 'ValidationError' ? 400 : 500);
    ctx.status = status;
    ctx.body = {
      error: {
        code: error.code || 'INTERNAL_ERROR',
        message: error.message,
        status
      }
    };
    console.log(`[ERROR] ${error.code ?? error.name} -> HTTP ${status}: ${error.message}`);
  }
};
