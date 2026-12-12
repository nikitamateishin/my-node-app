const { EventEmitter } = require('events');

const GROUP = '478';

class PluginManager extends EventEmitter {
  constructor() {
    super();
    this.logging = false;
    this.plugins = new Map();
    this.on('newListener', (name) => {
      if (this.logging) {
        console.log(`[${GROUP}] [newListener] Добавлен слушатель "${name}"`);
      }
    });
    this.on('removeListener', (name) => {
      if (this.logging) {
        console.log(`[${GROUP}] [removeListener] Удалён слушатель "${name}"`);
      }
    });
    this.on('plugin:registered', (name) => {
      console.log(`[${GROUP}] [PLUGIN] Зарегистрирован: ${name}`);
    });
    this.on('plugin:removed', (name) => {
      console.log(`[${GROUP}] [PLUGIN] Удалён: ${name}`);
    });
  }

  register(name, event) {
    const handler = () => {};
    this.plugins.set(name, { event, handler });
    this.emit('plugin:registered', name);
    this.on(event, handler);
  }

  remove(name) {
    const plugin = this.plugins.get(name);
    if (!plugin) {
      return;
    }
    this.removeListener(plugin.event, plugin.handler);
    this.emit('plugin:removed', name);
    this.plugins.delete(name);
  }
}

console.log('=== Система плагинов ===');
const manager = new PluginManager();
manager.logging = true;
manager.register('LoggerPlugin', 'log');
manager.register('AlertPlugin', 'alert');
manager.remove('LoggerPlugin');

console.log('=== Демонстрация утечки ===');
const leaky = new EventEmitter();
leaky.setMaxListeners(2000);
for (let index = 0; index < 10; index += 1) {
  leaky.on('leak', () => {});
}
console.log(`Слушателей до: ${leaky.listenerCount('leak')}`);
for (let index = 0; index < 1000; index += 1) {
  leaky.on('leak', () => {});
}
console.log(`Слушателей после добавления 1000: ${leaky.listenerCount('leak')}`);
leaky.removeAllListeners('leak');
console.log(`Слушателей после removeAllListeners: ${leaky.listenerCount('leak')}`);

console.log('=== Асинхронные слушатели ===');
const asyncEmitter = new EventEmitter();
asyncEmitter.on('async', async () => {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setTimeout(resolve, 100));
  console.log(`[${GROUP}] async-слушатель завершён через 100ms`);
});
asyncEmitter.emit('async');
console.log(`[${GROUP}] emit вызван (не ждёт async-слушатель)`);
