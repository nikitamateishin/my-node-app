const { EventEmitter } = require('events');

const GROUP = '478';
const emitter = new EventEmitter();
const probe = new EventEmitter();

emitter.on('greet', (name) => {
  console.log(`[greet] Привет, ${name}!`);
});

emitter.on('info', () => {
  console.log(`[info] Группа: ${GROUP}`);
});

emitter.on('bye', () => {
  console.log('[bye] До свидания!');
});

console.log('=== Демонстрация EventEmitter ===');
emitter.emit('greet', 'Иван');
emitter.emit('info');
emitter.emit('bye');
console.log(`Событие "unknown" без слушателей: ${probe.emit('unknown')}`);
probe.on('greet', () => {});
console.log(`Событие "greet" со слушателями: ${probe.emit('greet')}`);
