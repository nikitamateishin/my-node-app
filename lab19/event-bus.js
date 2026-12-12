const { EventEmitter } = require('events');
const os = require('os');
const http = require('http');

const GROUP = '478';

class EventBus extends EventEmitter {
  constructor() {
    super();
    this.entries = new Map();
    this.anyListeners = [];
    this.metrics = new Map();
    this.total = 0;
    this.order = 0;
    this.lastTime = null;
  }

  on(event, listener, priority = 0) {
    if (!this.entries.has(event)) {
      this.entries.set(event, []);
    }
    this.entries.get(event).push({ listener, priority, once: false, order: this.order });
    this.order += 1;
    return this;
  }

  once(event, listener, priority = 0) {
    if (!this.entries.has(event)) {
      this.entries.set(event, []);
    }
    this.entries.get(event).push({ listener, priority, once: true, order: this.order });
    this.order += 1;
    return this;
  }

  onAny(listener) {
    this.anyListeners.push(listener);
    return this;
  }

  off(event, listener) {
    const list = this.entries.get(event) || [];
    this.entries.set(event, list.filter((entry) => entry.listener !== listener));
    return this;
  }

  emit(event, ...args) {
    this.total += 1;
    this.lastTime = new Date().toISOString();
    const stat = this.metrics.get(event) || { count: 0, errors: 0 };
    stat.count += 1;
    this.metrics.set(event, stat);

    for (const listener of this.anyListeners) {
      listener(event, args);
    }

    const list = this.entries.get(event) || [];
    const ordered = [...list].sort((a, b) => b.priority - a.priority || a.order - b.order);
    const used = [];

    for (const entry of ordered) {
      try {
        entry.listener(...args);
      } catch (error) {
        stat.errors += 1;
        if (event === 'error') {
          console.log(`[ERROR] [${GROUP}] Ошибка в обработчике error: ${error.message}`);
        } else {
          this.emit('error', error);
        }
      }
      if (entry.once) {
        used.push(entry);
      }
    }

    if (used.length > 0) {
      this.entries.set(event, list.filter((entry) => !used.includes(entry)));
    }
    return ordered.length > 0;
  }

  getMetrics(detailed = false) {
    const events = {};
    for (const [name, stat] of this.metrics) {
      events[name] = detailed && stat.errors > 0 ? `${stat.count} вызова (${stat.errors} ошибка)` : stat.count;
    }
    const listeners = {};
    for (const [name, list] of this.entries) {
      listeners[name] = list.length;
    }
    return {
      group: GROUP,
      events,
      total: this.total,
      lastTime: this.lastTime,
      listeners
    };
  }
}

const bus = new EventBus();

console.log(`=== EventBus (группа ${GROUP}) ===`);

console.log('--- Приоритеты ---');
bus.on('priority', () => console.log('[priority 0] Низкий приоритет'), 0);
bus.on('priority', () => console.log('[priority 10] Высокий приоритет'), 10);
bus.on('priority', () => console.log('[priority 5] Средний приоритет'), 5);
bus.emit('priority');

console.log('--- Wildcard ---');
bus.onAny((event, args) => console.log(`[onAny] Событие "${event}" с аргументами: ${JSON.stringify(args)}`));
bus.on('greet', (name) => console.log(`[greet] Привет, ${name}!`));
bus.on('info', (group) => console.log(`[info] Группа: ${group}`));
bus.emit('greet', 'Иван');
bus.emit('greet', 'Мария');
bus.emit('info', GROUP);

console.log('--- Once-кэш ---');
let onceCount = 0;
bus.on('tick', (number) => console.log(`[tick] Вызов ${number}`));
bus.once('tick', () => {
  onceCount += 1;
}, 10);
for (let number = 1; number <= 3; number += 1) {
  bus.emit('tick', number);
}
console.log(`once-слушатель вызван: ${onceCount} раз`);

console.log('--- Обработка ошибок ---');
bus.on('error', (error) => console.log(`[ERROR] [${GROUP}] ${error.message}`), 100);
bus.on('test', () => {
  throw new Error('Сбой в слушателе test');
});
bus.emit('test');

console.log('--- Метрики ---');
const metrics = bus.getMetrics(true);
for (const [name, value] of Object.entries(metrics.events)) {
  console.log(`${name}: ${value}`);
}
console.log(`Всего событий: ${metrics.total}`);

console.log('--- Интеграция с os ---');
bus.on('system', (platform, arch, hostname) => {
  console.log(`[SYSTEM] Платформа: ${platform}, архитектура: ${arch}, хост: ${hostname}`);
});
bus.emit('system', os.platform(), os.arch(), os.hostname());

if (process.argv.includes('--server')) {
  bus.on('request', (method, url) => {
    console.log(`[HTTP] ${method} ${url}`);
  });
  const server = http.createServer((request, response) => {
    bus.emit('request', request.method, request.url);
    if (request.url === '/metrics') {
      const payload = {
        ...bus.getMetrics(),
        os: {
          platform: os.platform(),
          arch: os.arch(),
          hostname: os.hostname()
        }
      };
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(payload, null, 2));
    } else {
      response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(`EventBus ${GROUP}. GET /metrics`);
    }
  });
  server.listen(3000, () => {
    console.log('[SERVER] http://localhost:3000/metrics');
  });
}
