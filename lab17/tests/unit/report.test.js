'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { generateReport, ValidationError } = require('../../services/reportService');

describe('reportService', () => {
  const temp = (ext) => path.join(os.tmpdir(), `lr17-report-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`);

  it('generates an html report with default type', () => {
    const file = temp('html');
    generateReport({ output: file });
    assert.ok(fs.existsSync(file));
    assert.match(fs.readFileSync(file, 'utf8'), /Лабораторная работа/);
    fs.unlinkSync(file);
  });

  it('rejects an invalid report type', () => {
    assert.throws(() => generateReport({ type: 'unknown' }), ValidationError);
  });

  it('does not create a file in dry-run mode', () => {
    const file = temp('json');
    generateReport({ type: 'json', output: file, dryRun: true });
    assert.equal(fs.existsSync(file), false);
  });

  it('refuses to overwrite without --force', () => {
    const file = temp('json');
    generateReport({ type: 'json', output: file });
    assert.throws(() => generateReport({ type: 'json', output: file }), /уже существует/);
    generateReport({ type: 'json', output: file, force: true });
    fs.unlinkSync(file);
  });
});
