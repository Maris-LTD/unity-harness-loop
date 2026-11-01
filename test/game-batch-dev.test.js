const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseStoryFile, scanStories, resolveTopologicalOrder } = require('../shared/skills/game-batch-dev/scripts/batch_runner');
const { generateSummaryMarkdown } = require('../shared/skills/game-batch-dev/scripts/summarize_batch');

function makeTempEpicWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'batch-test-'));
  const epicsDir = path.join(dir, 'Docs', 'production', 'epics');
  fs.mkdirSync(path.join(epicsDir, 'core'), { recursive: true });
  fs.mkdirSync(path.join(epicsDir, 'combat'), { recursive: true });
  return { dir, epicsDir };
}

test('parseStoryFile extracts metadata and dependencies correctly', () => {
  const tmpFile = path.join(os.tmpdir(), 'story-001-move.md');
  fs.writeFileSync(
    tmpFile,
    `# Story 001: Move
> **Status**: Ready
> **Type**: Logic
> **Dependencies**: story-000-base, story-002-input
`
  );

  const res = parseStoryFile(tmpFile);
  assert.strictEqual(res.id, 'story-001-move');
  assert.strictEqual(res.status, 'Ready');
  assert.strictEqual(res.type, 'Logic');
  assert.deepStrictEqual(res.dependencies, ['story-000-base', 'story-002-input']);
});

test('resolveTopologicalOrder sorts dependencies before dependents', () => {
  const stories = [
    { id: 'story-003-ui', dependencies: ['story-002-combat'], status: 'Ready' },
    { id: 'story-001-player', dependencies: [], status: 'Ready' },
    { id: 'story-002-combat', dependencies: ['story-001-player'], status: 'Ready' },
  ];

  const ordered = resolveTopologicalOrder(stories);
  const ids = ordered.map(s => s.id);

  // story-001 must come before story-002, and story-002 before story-003
  assert.ok(ids.indexOf('story-001-player') < ids.indexOf('story-002-combat'));
  assert.ok(ids.indexOf('story-002-combat') < ids.indexOf('story-003-ui'));
});

test('resolveTopologicalOrder handles prefix matches and cycles gracefully', () => {
  const stories = [
    { id: 'story-001-alpha', dependencies: ['story-002'], status: 'Ready' },
    { id: 'story-002-beta', dependencies: ['story-001'], status: 'Ready' },
  ];

  // Must not throw or infinite loop
  const ordered = resolveTopologicalOrder(stories);
  assert.strictEqual(ordered.length, 2);
});

test('scanStories finds and categorizes stories across epics', () => {
  const { dir, epicsDir } = makeTempEpicWorkspace();
  fs.writeFileSync(
    path.join(epicsDir, 'core', 'story-001-init.md'),
    '> **Status**: Complete\n> **Type**: Logic\n'
  );
  fs.writeFileSync(
    path.join(epicsDir, 'combat', 'story-002-attack.md'),
    '> **Status**: Ready\n> **Type**: Logic\n'
  );

  const allStories = scanStories(dir);
  assert.strictEqual(allStories.length, 2);

  const combatStories = scanStories(dir, 'combat');
  assert.strictEqual(combatStories.length, 1);
  assert.strictEqual(combatStories[0].id, 'story-002-attack');
});

test('generateSummaryMarkdown builds comprehensive report with badges, checklist, and decisions', () => {
  const reportData = {
    mode: 'autonomous-research',
    startTime: '10:00:00',
    endTime: '10:15:00',
    results: [
      {
        storyId: 'story-001',
        type: 'Logic',
        status: 'COMPLETE',
        summary: 'Implemented base movement',
        testsPass: true,
        filesChanged: ['Assets/Movement.cs'],
        manualChecks: ['Verify ground snapping on slope'],
        autonomousDecisions: [
          {
            issue: 'Deprecated SimpleMove',
            decision: 'Used Move with delta time',
            rationale: 'Unity 6 physics standard',
            reference: 'https://docs.unity.com',
          },
        ],
      },
      {
        storyId: 'story-002',
        type: 'UI',
        status: 'BLOCKED',
        summary: 'Missing health bar sprite asset',
        testsPass: false,
      },
    ],
  };

  const md = generateSummaryMarkdown(reportData);
  assert.match(md, /# Batch Execution Report/);
  assert.match(md, /Mode:\*\* `autonomous-research`/);
  assert.match(md, /1\/2 Completed/);
  assert.match(md, /✅ Complete/);
  assert.match(md, /⚠️ Blocked/);
  assert.match(md, /Verify ground snapping on slope/);
  assert.match(md, /Deprecated SimpleMove/);
  assert.match(md, /Assets\/Movement\.cs/);
});

