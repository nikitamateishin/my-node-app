'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initProject, formatSuccess, PROJECT_TYPES } = require('../../services/projectService');

describe('projectService', () => {
  it('maps project type keys to labels', () => {
    assert.equal(PROJECT_TYPES.cli, 'CLI-утилита');
    assert.equal(PROJECT_TYPES.web, 'Web-приложение');
  });

  it('initializes a project and writes its files', () => {
    const name = `test-project-${Date.now()}`;
    const result = initProject({
      name,
      type: 'cli',
      selected: ['typescript', 'prettier'],
      git: true,
    });

    assert.ok(fs.existsSync(path.join(result.target, 'package.json')));
    assert.ok(fs.existsSync(path.join(result.target, 'README.md')));
    assert.match(formatSuccess(result), /Проект .* успешно инициализирован/);
    assert.equal(result.git, true);
    fs.rmSync(result.target, { recursive: true, force: true });
  });

  it('rejects an unknown project type', () => {
    assert.throws(
      () => initProject({ name: 'x', type: 'unknown', selected: [], git: false }),
      /недопустимый тип проекта/,
    );
  });
});
