const { EventEmitter } = require('events');

const GROUP = '478';
const emitter = new EventEmitter();
let onCount = 0;
let onceCount = 0;

emitter.on('tick', (number) => {
  onCount += 1;
  console.log(`[tick #${number}] on-слушатель`);
});

emitter.once('tick', (number) => {
  onceCount += 1;
  console.log(`[tick #${number}] once-слушатель`);
});

console.log('=== Сравнение on и once ===');
for (let number = 1; number <= 3; number += 1) {
  emitter.emit('tick', number);
}
console.log(`on-слушатель вызван: ${onCount} раза`);
console.log(`once-слушатель вызван: ${onceCount} раз`);

console.log('=== Управление подписками ===');
const managed = new EventEmitter();
const first = () => {};
const second = () => {};
const third = () => {};
managed.on('data', first);
managed.on('data', second);
managed.on('data', third);
console.log(`Слушателей до удаления: ${managed.listenerCount('data')}`);
console.log(`Массив слушателей: ${managed.listeners('data').length}`);
managed.removeListener('data', second);
console.log(`Слушателей после удаления одного: ${managed.listenerCount('data')}`);
managed.removeAllListeners('data');
console.log(`Слушателей после removeAllListeners: ${managed.listenerCount('data')}`);

console.log('=== Порядок вызова ===');
const ordered = new EventEmitter();
ordered.on('order', () => console.log(`1. Первый слушатель (группа ${GROUP})`));
ordered.on('order', () => console.log('2. Второй слушатель'));
ordered.on('order', () => console.log('3. Третий слушатель'));
ordered.emit('order');
