'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildProject } = require('../../services/buildService');
const { CliError } = require('../../utils/errors');

describe('buildService', () => {
  it('throws CliError when config is missing', () => {
    assert.throws(
      () => buildProject({ config: path.join(os.tmpdir(), 'missing-config.json') }),
      CliError,
    );
  });

  it('reports planned actions in dry-run mode', async () => {
    const config = path.join(os.tmpdir(), `lr17-config-${Date.now()}.json`);
    fs.writeFileSync(config, JSON.stringify({ name: 'dry-run-app' }));
    const result = await buildProject({ config, dryRun: true });
    assert.equal(result.dryRun, true);
    assert.equal(result.target, 'dist/dry-run-app.js');
    fs.unlinkSync(config);
  });
});
