'use strict';

// Демонстрационный WebSocket-клиент для отчёта (задание 5).

const WebSocket = require('ws');

const url = `ws://localhost:${process.env.WS_PORT || 3001}`;
const ws = new WebSocket(url);

ws.on('open', () => console.log('[WS] Подключен'));
ws.on('message', data => {
  const event = JSON.parse(data.toString());
  console.log(`[WS] ${event.operationType || event.event}: ${JSON.stringify(
    event.fullDocument ? { name: event.fullDocument.name, grade: event.fullDocument.grade } : event.message || event.documentKey
  )}`);
});
ws.on('close', () => console.log('[WS] Отключен'));
ws.on('error', error => console.log(`[WS] Ошибка: ${error.message}`));

setTimeout(() => {
  ws.close();
  process.exit(0);
}, Number(process.env.WS_CLIENT_MS || 15000));
