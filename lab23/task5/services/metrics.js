'use strict';

// Метрики: количество запросов, среднее время, ошибки.

const state = { requests: 0, totalTime: 0, errors: 0, byRoute: {} };

function record(ctx, ms) {
  state.requests += 1;
  state.totalTime += ms;
  const route = `${ctx.method} ${ctx.path}`;
  state.byRoute[route] = (state.byRoute[route] || 0) + 1;
}

function recordError() {
  state.errors += 1;
}

function snapshot() {
  return {
    requests: state.requests,
    averageTimeMs: state.requests ? Number((state.totalTime / state.requests).toFixed(2)) : 0,
    errors: state.errors,
    byRoute: state.byRoute
  };
}

module.exports = { record, recordError, snapshot };
