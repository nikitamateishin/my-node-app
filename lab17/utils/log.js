'use strict';

let verboseEnabled = false;

function setVerbose(value) {
  verboseEnabled = Boolean(value);
}

function isVerbose() {
  return verboseEnabled;
}

function verbose(message) {
  if (verboseEnabled) {
    console.log(`[VERBOSE] ${message}`);
  }
}

function dry(message) {
  console.log(`[DRY-RUN] ${message}`);
}

module.exports = { setVerbose, isVerbose, verbose, dry };
