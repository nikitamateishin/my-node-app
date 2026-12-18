'use strict';

// Метрики БД: количество запросов, среднее время, ошибки.
class Metrics {
  constructor() {
    this.queries = 0;
    this.totalTime = 0;
    this.errors = 0;
    this.lastSql = [];
  }

  record(sql, elapsedMs, error) {
    this.queries += 1;
    this.totalTime += elapsedMs;
    if (error) this.errors += 1;
    const compact = String(sql).replace(/\s+/g, ' ').trim().slice(0, 140);
    this.lastSql.push({ sql: compact, ms: Number(elapsedMs.toFixed(2)), error: error?.code ?? null });
    if (this.lastSql.length > 50) this.lastSql.shift();
  }

  snapshot() {
    return {
      queries: this.queries,
      avgTime: this.queries ? Number((this.totalTime / this.queries).toFixed(2)) : 0,
      errors: this.errors,
      cacheHitRate: require('./cache').hitRate()
    };
  }
}

module.exports = new Metrics();
