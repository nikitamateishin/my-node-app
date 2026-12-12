const os = require('os');

const GROUP = 'ББМО-01-23';

function bytesToGb(bytes) {
  return bytes / 1024 ** 3;
}

function getFreeMemoryOverride() {
  const argument = process.argv.find((item) => item.startsWith('--free-mb='));
  if (!argument) {
    return null;
  }
  const megabytes = Number(argument.split('=')[1]);
  return Number.isFinite(megabytes) && megabytes >= 0 ? megabytes * 1024 ** 2 : null;
}

const cpus = os.cpus();
const averageSpeed = cpus.reduce((sum, cpu) => sum + cpu.speed, 0) / cpus.length;
const totalMemory = os.totalmem();
const freeMemory = getFreeMemoryOverride() ?? os.freemem();
const usedMemory = totalMemory - freeMemory;
const usedPercent = (usedMemory / totalMemory) * 100;
const freePercent = (freeMemory / totalMemory) * 100;
const loadAverage = os.loadavg();

console.log('=== Информация о процессоре ===');
console.log(`Количество логических ядер: ${cpus.length}`);
console.log(`Модель процессора: ${cpus[0].model.trim()}`);
cpus.forEach((cpu, index) => {
  console.log(`Ядро ${index + 1}: ${cpu.speed} МГц`);
});
console.log(`Средняя частота: ${Math.round(averageSpeed)} МГц`);

console.log('=== Информация о памяти ===');
console.log(`Общий объём: ${bytesToGb(totalMemory).toFixed(2)} ГБ`);
console.log(`Свободно: ${bytesToGb(freeMemory).toFixed(2)} ГБ`);
console.log(`Использовано: ${bytesToGb(usedMemory).toFixed(2)} ГБ (${usedPercent.toFixed(1)}%)`);

console.log('=== Средняя загрузка системы ===');
if (process.platform === 'win32') {
  console.log(`Средняя загрузка: недоступно в Windows (${loadAverage.map((value) => value.toFixed(2)).join(', ')})`);
} else {
  console.log(`За 1 минуту: ${loadAverage[0].toFixed(2)}`);
  console.log(`За 5 минут: ${loadAverage[1].toFixed(2)}`);
  console.log(`За 15 минут: ${loadAverage[2].toFixed(2)}`);
}

console.log(`Группа: ${GROUP}`);
if (freePercent < 20) {
  console.log(`Внимание: свободной памяти меньше 20% (${freePercent.toFixed(1)}%)`);
} else {
  console.log('Память в норме');
}
