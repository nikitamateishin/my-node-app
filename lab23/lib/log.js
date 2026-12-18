'use strict';

// Общие функции вывода для всех заданий лабораторной работы №23.

const OK = '✔';
const FAIL = '✖';
const INFO = 'ℹ';

function section(title) {
  console.log(`\n=== ${title} ===`);
}

function sub(title) {
  console.log(`\n--- ${title} ---`);
}

function ok(message) {
  console.log(`${OK} ${message}`);
}

function fail(message) {
  console.log(`${FAIL} ${message}`);
}

function info(message) {
  console.log(`${INFO} ${message}`);
}

function pair(name, value) {
  console.log(`  ${name}: ${value}`);
}

module.exports = { OK, FAIL, INFO, section, sub, ok, fail, info, pair };
