'use strict';

function stamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function line(tag, message) {
  console.log(`[${stamp()}] [${tag}] ${message}`);
}

module.exports = { stamp, line };
