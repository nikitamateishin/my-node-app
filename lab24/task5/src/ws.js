'use strict';

const { WebSocketServer } = require('ws');

function startWs(port, onEvent) {
  const wss = new WebSocketServer({ port });
  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ event: 'connected', message: 'WebSocket уведомлений готов' }));
  });
  onEvent((name, payload) => {
    const message = JSON.stringify({ event: name, payload, at: new Date().toISOString() });
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(message);
    }
  });
  console.log(`[INFO] WebSocket на порту ${port}`);
  return wss;
}

module.exports = { startWs };
