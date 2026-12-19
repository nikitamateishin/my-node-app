'use strict';

const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:3001');
ws.on('message', (data) => {
  console.log('[WS] уведомление:', data.toString());
});
ws.on('open', () => console.log('[WS] подключено'));
ws.on('close', () => process.exit(0));
