const os = require('os');

const GROUP = 'ББМО-01-23';

function maskMac(mac) {
  if (!mac) {
    return 'недоступно';
  }
  const parts = mac.split(/[:-]/);
  if (parts.length < 3) {
    return 'недоступно';
  }
  return `${parts.slice(0, 3).join(':').toUpperCase()}:**:**:**`;
}

function isIpv4(address) {
  return address.family === 'IPv4' || address.family === 4;
}

function isIpv6(address) {
  return address.family === 'IPv6' || address.family === 6;
}

const interfaces = os.networkInterfaces();
const names = Object.keys(interfaces);
let primary = null;

console.log('=== Сетевые интерфейсы ===');
for (const name of names) {
  const addresses = interfaces[name] || [];
  const ipv4 = addresses.filter(isIpv4);
  const ipv6 = addresses.filter(isIpv6);
  const externalIpv4 = ipv4.filter((address) => !address.internal);
  const internal = addresses.length > 0 && addresses.every((address) => address.internal);

  console.log(`Интерфейс: ${name}`);
  console.log(`IPv4: ${ipv4.map((address) => address.address).join(', ') || 'нет'}`);
  console.log(`IPv6: ${ipv6.map((address) => address.address).join(', ') || 'нет'}`);
  console.log(`MAC: ${maskMac(addresses[0] && addresses[0].mac)}`);
  console.log(`Внутренний: ${internal ? 'да' : 'нет'}`);

  if (!primary && externalIpv4.length > 0) {
    primary = { name, address: externalIpv4[0].address };
  }
}

console.log(`Всего интерфейсов: ${names.length}`);
console.log(primary ? `Основной интерфейс: ${primary.name} (${primary.address})` : 'Основной интерфейс: не найден');

const user = os.userInfo();
const isWindows = process.platform === 'win32';
const isRoot = !isWindows && user.uid === 0;

console.log('=== Информация о пользователе ===');
console.log(`Имя пользователя: ${user.username}`);
console.log(`UID: ${isWindows ? 'недоступно в Windows' : user.uid}`);
console.log(`GID: ${isWindows ? 'недоступно в Windows' : user.gid}`);
console.log(`Домашняя директория: ${user.homedir}`);
console.log(`Оболочка по умолчанию: ${user.shell || 'недоступно'}`);
console.log(`Группа: ${GROUP}`);
console.log(`Проверка root: ${isRoot ? 'да' : 'нет'}`);
