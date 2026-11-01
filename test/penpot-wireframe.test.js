const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('helpers.js contains valid syntax and exports all wireframe helper functions', () => {
  const filePath = path.join(__dirname, '..', 'shared', 'skills', 'unity-ui-penpot', 'scripts', 'helpers.js');
  const code = fs.readFileSync(filePath, 'utf8');

  // Mock Penpot API environment
  const mockStorage = {};
  const mockPenpot = {
    library: {
      local: {
        tokens: {
          sets: [],
          addSet: (o) => ({ ...o, tokens: [], active: true, toggleActive() {} }),
        },
      },
    },
    root: { appendChild() {} },
    createBoard: () => ({ resize() {}, fills: [], shadows: [], appendChild() {} }),
    createRectangle: () => ({ resize() {}, fills: [], strokes: [] }),
    createEllipse: () => ({ resize() {}, fills: [] }),
    createText: () => ({ resize() {}, fills: [], strokes: [], shadows: [] }),
    fonts: {
      findByName: () => ({ variants: [{ fontWeight: '400' }], applyToText() {} }),
    },
  };

  const context = vm.createContext({
    storage: mockStorage,
    penpot: mockPenpot,
    penpotUtils: {},
    console,
    setTimeout,
  });

  const script = new vm.Script(`(() => {\n${code}\n})()`);
  assert.doesNotThrow(() => {
    script.runInContext(context);
  });

  const ui = mockStorage.ui;
  assert.ok(ui, 'storage.ui must be populated');

  // Verify wireframe helpers are exported
  assert.strictEqual(typeof ui.wireScreen, 'function');
  assert.strictEqual(typeof ui.wireBox, 'function');
  assert.strictEqual(typeof ui.wireButton, 'function');
  assert.strictEqual(typeof ui.wirePlaceholder, 'function');
  assert.strictEqual(typeof ui.wireTopBar, 'function');
  assert.strictEqual(typeof ui.wireBottomNav, 'function');
  assert.strictEqual(typeof ui.wirePopup, 'function');
});

test('SKILL.md defines wireframe mode and conversion contract', () => {
  const skillFile = path.join(__dirname, '..', 'shared', 'skills', 'unity-ui-penpot', 'SKILL.md');
  const content = fs.readFileSync(skillFile, 'utf8');

  assert.match(content, /Chế độ Wireframe/);
  assert.match(content, /ui\.wire\*/);
  assert.match(content, /Quy trình B: Chuyển đổi từ Wireframe sang High-Fi Screen/);
  assert.match(content, /Bảo toàn Bố cục/);
  assert.match(content, /Bảo toàn Nút & Hành động/);
  assert.match(content, /Không xóa đè Wireframe/);
  assert.match(content, /Tự đối soát Side-by-side/);
});

