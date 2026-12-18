'use strict';

const counters = new Map();

function inc(method, path, status) {
  const key = `${method}|${path}|${status}`;
  counters.set(key, (counters.get(key) || 0) + 1);
}

function prometheus() {
  const lines = ['# HELP http_requests_total HTTP requests', '# TYPE http_requests_total counter'];
  for (const [key, value] of counters) {
    const [method, path, status] = key.split('|');
    lines.push(`http_requests_total{method="${method}",path="${path}",status="${status}"} ${value}`);
  }
  return lines.join('\n') + '\n';
}

function total() {
  return [...counters.values()].reduce((sum, value) => sum + value, 0);
}

module.exports = { inc, prometheus, total };
