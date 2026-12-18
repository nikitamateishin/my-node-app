'use strict';

function shortId(id) {
  if (!id) return 'undefined';
  const hex = id.toHexString ? id.toHexString() : String(id);
  return `ObjectId("${hex.slice(0, 8)}…${hex.slice(-4)}")`;
}

function docLine(doc) {
  const parts = [];
  for (const [key, value] of Object.entries(doc)) {
    if (value === null || value === undefined) continue;
    if (key === '_id') {
      parts.push(`_id: ${shortId(value)}`);
    } else if (value && value.toISOString && key.endsWith('_at')) {
      parts.push(`${key}: ISODate("${value.toISOString()}")`);
    } else if (typeof value === 'string') {
      parts.push(`${key}: "${value}"`);
    } else {
      parts.push(`${key}: ${JSON.stringify(value)}`);
    }
  }
  return `  { ${parts.join(', ')} }`;
}

function printDocs(docs, limit = 10) {
  const items = docs.slice(0, limit);
  for (const item of items) console.log(docLine(item));
  if (docs.length > limit) console.log(`  … ещё ${docs.length - limit} документов`);
  if (!docs.length) console.log('  (пусто)');
}

module.exports = { shortId, docLine, printDocs };
