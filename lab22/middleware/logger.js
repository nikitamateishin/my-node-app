'use strict';

// Логирование SQL-запросов и HTTP-запросов.
function logSql(sql, elapsedMs, error) {
  const compact = String(sql).replace(/\s+/g, ' ').trim();
  const suffix = error ? ` ERROR ${error.code ?? error.message}` : '';
  console.log(`[SQL] [Группа: 478] ${compact} (${elapsedMs.toFixed(1)}ms)${suffix}`);
}

function requestLogger() {
  return async (ctx, next) => {
    const started = Date.now();
    await next();
    console.log(`[HTTP] ${ctx.method} ${ctx.path} ${ctx.status} (${Date.now() - started}ms)`);
  };
}

module.exports = { logSql, requestLogger };
