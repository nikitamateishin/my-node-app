'use strict';

// Change Stream → WebSocket: уведомления об изменениях коллекции students.

function timestamp() {
  return new Date().toISOString();
}

function startChangeStream(db, wss) {
  const stream = db.collection('students').watch({ fullDocument: 'updateLookup' });

  stream.on('change', change => {
    const message = JSON.stringify({
      operationType: change.operationType,
      documentKey: change.documentKey,
      fullDocument: change.fullDocument || null
    });
    console.log(`[CHANGE] [${timestamp()}] ${change.operationType}: ${message.slice(0, 160)}`);
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(message);
    }
  });

  stream.on('error', error => {
    console.error(`[CHANGE] Ошибка потока: ${error.message}`);
  });

  console.log('[INFO] Change Stream запущен');
  return stream;
}

module.exports = { startChangeStream };
