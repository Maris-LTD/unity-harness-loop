const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ensureRunInBackground, inspectPackages } = require('../lib/init');

const CLI = path.join(__dirname, '..', 'bin', 'unity-harness.js');

function makeTempProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'init-test-'));
  fs.mkdirSync(path.join(dir, 'ProjectSettings'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'Packages'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'ProjectSettings', 'ProjectVersion.txt'), 'm_EditorVersion: 6000.3.16f1\n');
  return dir;
}

test('ensureRunInBackground enables runInBackground when set to 0', () => {
  const dir = makeTempProject();
  const settingsFile = path.join(dir, 'ProjectSettings', 'ProjectSettings.asset');
  fs.writeFileSync(settingsFile, 'PlayerSettings:\n  companyName: DefaultCompany\n  runInBackground: 0\n');

  const res = ensureRunInBackground(dir);
  assert.strictEqual(res.status, 'enabled');

  const content = fs.readFileSync(settingsFile, 'utf8');
  assert.match(content, /runInBackground:\s*1/);
});

test('ensureRunInBackground inserts runInBackground when not present', () => {
  const dir = makeTempProject();
  const settingsFile = path.join(dir, 'ProjectSettings', 'ProjectSettings.asset');
  fs.writeFileSync(settingsFile, 'PlayerSettings:\n  companyName: DefaultCompany\n');

  const res = ensureRunInBackground(dir);
  assert.strictEqual(res.status, 'enabled');

  const content = fs.readFileSync(settingsFile, 'utf8');
  assert.match(content, /runInBackground:\s*1/);
});

test('ensureRunInBackground reports already_on when already 1', () => {
  const dir = makeTempProject();
  const settingsFile = path.join(dir, 'ProjectSettings', 'ProjectSettings.asset');
  fs.writeFileSync(settingsFile, 'PlayerSettings:\n  runInBackground: 1\n');

  const res = ensureRunInBackground(dir);
  assert.strictEqual(res.status, 'already_on');
});

test('inspectPackages detects pipeline and ai assistant packages', () => {
  const dir = makeTempProject();
  const manifestFile = path.join(dir, 'Packages', 'manifest.json');
  fs.writeFileSync(
    manifestFile,
    JSON.stringify({
      dependencies: {
        'com.unity.pipeline': '0.8.0-exp.1',
        'com.unity.ai.assistant': '2.20.0-pre.1',
      },
    })
  );

  const res = inspectPackages(dir);
  assert.strictEqual(res.status, 'ok');
  assert.strictEqual(res.hasPipeline, true);
  assert.strictEqual(res.hasAiAssistant, true);
  assert.strictEqual(res.pipelineVersion, '0.8.0-exp.1');
  assert.strictEqual(res.aiAssistantVersion, '2.20.0-pre.1');
});

test('unity-harness init command reports background and packages status', () => {
  const dir = makeTempProject();
  const settingsFile = path.join(dir, 'ProjectSettings', 'ProjectSettings.asset');
  fs.writeFileSync(settingsFile, 'PlayerSettings:\n  runInBackground: 0\n');
  const manifestFile = path.join(dir, 'Packages', 'manifest.json');
  fs.writeFileSync(
    manifestFile,
    JSON.stringify({
      dependencies: {
        'com.unity.pipeline': '0.8.0-exp.1',
      },
    })
  );

  const res = spawnSync(process.execPath, [CLI, '--project', dir, 'init'], { encoding: 'utf8' });
  assert.strictEqual(res.status, 0);
  assert.match(res.stdout, /runInBackground:\s*enabled/);
  assert.match(res.stdout, /package com\.unity\.pipeline:\s*0\.8\.0-exp\.1/);
  assert.match(res.stdout, /package com\.unity\.ai\.assistant:\s*missing/);
});

