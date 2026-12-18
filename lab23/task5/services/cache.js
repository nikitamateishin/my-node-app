'use strict';

// Простой in-memory кэш GET-запросов с TTL 60 секунд.

const TTL_MS = 60 * 1000;
const store = new Map();

function keyOf(ctx) {
  return `${ctx.method}:${ctx.originalUrl}`;
}

function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() - entry.created > TTL_MS) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

function set(key, value) {
  store.set(key, { value, created: Date.now() });
  return value;
}

function invalidate() {
  const count = store.size;
  store.clear();
  return count;
}

function size() {
  return store.size;
}

module.exports = { TTL_MS, keyOf, get, set, invalidate, size };
