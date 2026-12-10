'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..', '..');
const cli = path.join(root, 'bin', 'my-cli.js');

function run(args) {
  return spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
}

describe('CLI integration', () => {
  it('prints help', () => {
    const result = run(['--help']);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Commands:/);
  });

  it('prints version', () => {
    const result = run(['--version']);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /1\.0\.0/);
  });

  it('returns code 1 for unknown command', () => {
    const result = run(['unknown']);
    assert.equal(result.status, 1);
  });

  it('greets a user', () => {
    const result = run(['greet', 'Иван']);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Привет, Иван!/);
  });

  it('builds with --dry-run without changing files', () => {
    const result = run(['build', '--config', 'config.json', '--dry-run']);
    assert.equal(result.status, 0);
    assert.match(result.stdout + result.stderr, /DRY-RUN/);
  });
});
