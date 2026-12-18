'use strict';

function toPublic(row) {
  if (!row) return null;
  return { id: row.id, name: row.name };
}

module.exports = { toPublic };
