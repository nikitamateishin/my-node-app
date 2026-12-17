'use strict';

const { cacheTtlSeconds } = require('../config');

// Простой in-memory кэш GET-запросов с TTL и инвалидацией по префиксу.
class Cache {
  constructor(ttlSeconds = cacheTtlSeconds) {
    this.ttl = ttlSeconds * 1000;
    this.store = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (Date.now() > entry.expires) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    this.hits += 1;
    return entry.value;
  }

  set(key, value) {
    this.store.set(key, { value, expires: Date.now() + this.ttl });
    return value;
  }

  invalidate(prefix) {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  stats() {
    const total = this.hits + this.misses;
    return {
      entries: this.store.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: total ? Number((this.hits / total).toFixed(2)) : 0,
      ttlSeconds: this.ttl / 1000
    };
  }

  hitRate() {
    return this.stats().hitRate;
  }
}

module.exports = new Cache();
