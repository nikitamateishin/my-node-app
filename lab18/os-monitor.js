const fs = require('fs');
const os = require('os');
const path = require('path');

const GROUP = 'ББМО-01-23';
const LOG_FILE = path.join(__dirname, 'monitor.log');

let warningCount = 0;

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function bytesToGb(bytes) {
  return bytes / 1024 ** 3;
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatTimestamp(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatUptime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${hours} ч ${minutes} мин ${seconds} сек`;
}

function cpuSample() {
  let idle = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    const times = cpu.times;
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, total };
}

function calculateCpuLoad(previous, current) {
  const idleDifference = current.idle - previous.idle;
  const totalDifference = current.total - previous.total;
  if (totalDifference <= 0) {
    return 0;
  }
  return ((totalDifference - idleDifference) / totalDifference) * 100;
}

function collectSnapshot() {
  const interfaces = os.networkInterfaces();
  const names = Object.keys(interfaces);
  let primary = null;
  for (const name of names) {
    const addresses = interfaces[name] || [];
    const external = addresses.find((address) => {
      const ipv4 = address.family === 'IPv4' || address.family === 4;
      return ipv4 && !address.internal;
    });
    if (!primary && external) {
      primary = { name, address: external.address };
    }
  }

  const cpus = os.cpus();
  const user = os.userInfo();
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();

  return {
    timestamp: new Date().toISOString(),
    group: GROUP,
    platform: os.platform(),
    type: os.type(),
    arch: os.arch(),
    release: os.release(),
    hostname: os.hostname(),
    uptime: os.uptime(),
    cpu: {
      model: cpus[0].model.trim(),
      cores: cpus.length,
      speeds: cpus.map((cpu) => cpu.speed),
      averageSpeed: Math.round(cpus.reduce((sum, cpu) => sum + cpu.speed, 0) / cpus.length)
    },
    memory: {
      total: totalMemory,
      free: freeMemory,
      used: totalMemory - freeMemory,
      usedPercent: ((totalMemory - freeMemory) / totalMemory) * 100
    },
    network: {
      count: names.length,
      primary
    },
    user: {
      username: user.username,
      uid: user.uid,
      gid: user.gid,
      homedir: user.homedir,
      shell: user.shell
    }
  };
}

function printSnapshot(snapshot) {
  console.log('=== Первичный сбор данных ===');
  console.log(`Время: ${formatTimestamp(new Date(snapshot.timestamp))}`);
  console.log(`Группа: ${snapshot.group}`);
  console.log(`Платформа: ${snapshot.platform} (${snapshot.type}, ${snapshot.arch})`);
  console.log(`Версия ОС: ${snapshot.release}`);
  console.log(`Имя хоста: ${snapshot.hostname}`);
  console.log(`Время работы: ${formatUptime(snapshot.uptime)}`);
  console.log(`Пользователь: ${snapshot.user.username}`);
  console.log(`Домашняя директория: ${snapshot.user.homedir}`);
  console.log(`Оболочка: ${snapshot.user.shell || 'недоступно'}`);
  console.log(`CPU: ${snapshot.cpu.model} (${snapshot.cpu.cores} ядер)`);
  console.log(`Средняя частота: ${snapshot.cpu.averageSpeed} МГц`);
  console.log(`Память: ${bytesToGb(snapshot.memory.total).toFixed(2)} ГБ (свободно ${bytesToGb(snapshot.memory.free).toFixed(2)} ГБ, ${snapshot.memory.usedPercent.toFixed(1)}%)`);
  console.log(`Сетевые интерфейсы: ${snapshot.network.count}`);
  console.log(snapshot.network.primary ? `Основной интерфейс: ${snapshot.network.primary.name} (${snapshot.network.primary.address})` : 'Основной интерфейс: не найден');
}

function writeWarning(message) {
  warningCount += 1;
  const line = `[${formatTimestamp(new Date())}] [${GROUP}] Предупреждение: ${message}`;
  fs.appendFileSync(LOG_FILE, `${line}\n`);
}

async function main() {
  const snapshot = collectSnapshot();
  printSnapshot(snapshot);

  let previous = cpuSample();
  await delay(1000);
  let current = cpuSample();
  const initialLoad = calculateCpuLoad(previous, current);

  console.log('=== Расчёт загрузки CPU ===');
  console.log(`Загрузка CPU: ${initialLoad.toFixed(1)}% (busy: ${current.total - current.idle - (previous.total - previous.idle)} мс, total: ${current.total - previous.total} мс)`);

  if (process.argv.includes('--once')) {
    return;
  }

  console.log(`Мониторинг (группа ${GROUP}). Ctrl+C для выхода.`);

  const timer = setInterval(() => {
    previous = current;
    current = cpuSample();
    const cpuLoad = calculateCpuLoad(previous, current);
    const freeMemory = os.freemem();
    const totalMemory = os.totalmem();
    const freePercent = (freeMemory / totalMemory) * 100;
    let status = '';

    if (cpuLoad > 80) {
      status = ' ⚠⚠';
      writeWarning(`загрузка CPU ${cpuLoad.toFixed(1)}% (критично)`);
    } else if (cpuLoad > 50) {
      status = ' ⚠';
      writeWarning(`загрузка CPU ${cpuLoad.toFixed(1)}%`);
    }

    if (freePercent < 10) {
      status += ' ⚠';
      writeWarning(`свободной памяти ${freePercent.toFixed(1)}%`);
    }

    const line = `CPU: ${cpuLoad.toFixed(1)}% | RAM: ${(100 - freePercent).toFixed(1)}% (${bytesToGb(freeMemory).toFixed(2)} ГБ свободно)${status}`;
    process.stdout.write(`\r${line}${' '.repeat(20)}`);
  }, 2000);

  process.on('SIGINT', () => {
    clearInterval(timer);
    process.stdout.write('\n');
    console.log(`Мониторинг остановлен. Предупреждений: ${warningCount}`);
    process.exit(0);
  });
}

main();
