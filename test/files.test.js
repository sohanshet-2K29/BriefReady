import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWithRules } from '../shared/rules.js';
import { fileName, parseProject, projectToJson } from '../src/files.js';

test('a saved project opens with the same content', () => {
  const request = 'Build a modern website quickly for my business.';
  const points = analyzeWithRules(request);
  const edits = { text: { p1: 'changed' }, removed: ['p2'], added: [{ id: 'u1', text: 'extra' }] };
  const saved = projectToJson({ title: 'Shop', result: { request, engine: 'rules', points }, checkEdits: edits, questionEdits: edits, finalText: null });
  const opened = parseProject(saved);
  assert.equal(opened.title, 'Shop');
  assert.deepEqual(opened.checkEdits, edits);
  assert.equal(opened.result.points.length, points.length);
  assert.equal(opened.finalText, null);
});

test('bad files are rejected', () => {
  for (const bad of ['nope', '{}', 'null', '{"app":"BriefReady","version":1,"request":"x","points":[{"category":"zzz"}]}']) {
    assert.throws(() => parseProject(bad), Error, bad);
  }
  assert.equal(fileName('../My: shop?', 'txt'), 'My-shop.txt');
});
