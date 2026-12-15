'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ClutterStateManager } = require('../src/stateManager');

test('file toggle works independently when project clipping is off', () => {
  const state = new ClutterStateManager(false);
  const fileA = 'file:///src/A.tsx';
  const fileB = 'file:///src/B.tsx';

  assert.equal(state.isClipped(fileA), false);
  assert.equal(state.getScope(fileA), 'off');

  assert.equal(state.toggleFile(fileA), true);
  assert.equal(state.isClipped(fileA), true);
  assert.equal(state.getScope(fileA), 'file');
  assert.equal(state.isClipped(fileB), false);

  assert.equal(state.toggleFile(fileA), false);
  assert.equal(state.isClipped(fileA), false);
  assert.equal(state.fileOverrides.size, 0);
});

test('project toggle applies to all files and allows per-file reveal override', () => {
  const state = new ClutterStateManager(false);
  const fileA = 'file:///src/A.tsx';
  const fileB = 'file:///src/B.tsx';

  assert.equal(state.toggleProject(), true);
  assert.equal(state.isClipped(fileA), true);
  assert.equal(state.getScope(fileA), 'project');
  assert.equal(state.isClipped(fileB), true);

  // Reveal only fileA while project mode stays on
  assert.equal(state.toggleFile(fileA), false);
  assert.equal(state.isClipped(fileA), false);
  assert.equal(state.getScope(fileA), 'off');
  assert.equal(state.isClipped(fileB), true);

  // Toggling project off clears overrides and reveals everything
  assert.equal(state.toggleProject(), false);
  assert.equal(state.isClipped(fileA), false);
  assert.equal(state.isClipped(fileB), false);
  assert.equal(state.fileOverrides.size, 0);
});

test('explicit setProjectClipped and clearFile behave predictably', () => {
  const state = new ClutterStateManager(false);
  const fileA = 'file:///src/A.tsx';

  state.toggleFile(fileA);
  assert.equal(state.isClipped(fileA), true);

  state.clearFile(fileA);
  assert.equal(state.isClipped(fileA), false);

  state.setProjectClipped(true);
  assert.equal(state.isClipped(fileA), true);

  state.setProjectClipped(false);
  assert.equal(state.isClipped(fileA), false);
});
