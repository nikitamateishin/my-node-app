'use strict';

const { connect, close } = require('../../lib/mongo');

let client = null;
let db = null;

async function init() {
  const result = await connect();
  client = result.client;
  db = result.db;
  return db;
}

function getDb() {
  if (!db) throw new Error('БД не инициализирована');
  return db;
}

async function shutdown() {
  await close(client);
}

module.exports = { init, getDb, shutdown };
