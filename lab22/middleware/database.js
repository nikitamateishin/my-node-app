'use strict';

const { performance } = require('node:perf_hooks');
const { createPool, config } = require('../db');
const metrics = require('../services/metrics');
const { logSql } = require('./logger');

// Внедрение пула в ctx.db и инструментирование всех SQL-запросов.
function instrument(pool) {
  for (const method of ['query', 'execute']) {
    const original = pool[method].bind(pool);
    pool[method] = (...args) => {
      const sql = typeof args[0] === 'string' ? args[0] : args[0]?.sql ?? String(args[0]);
      const started = performance.now();
      const result = original(...args);
      return Promise.resolve(result).then(
        value => {
          const elapsed = performance.now() - started;
          logSql(sql, elapsed, null);
          metrics.record(sql, elapsed, null);
          return value;
        },
        error => {
          const elapsed = performance.now() - started;
          logSql(sql, elapsed, error);
          metrics.record(sql, elapsed, error);
          throw error;
        }
      );
    };
  }
  return pool;
}

async function createDatabase() {
  const pool = instrument(createPool());
  console.log(`[INFO] Пул MySQL создан (лимит: ${config.connectionLimit})`);
  return pool;
}

function databaseMiddleware(pool) {
  return async (ctx, next) => {
    ctx.db = pool;
    await next();
  };
}

module.exports = { createDatabase, databaseMiddleware, instrument };
