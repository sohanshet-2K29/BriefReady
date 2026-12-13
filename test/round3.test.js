import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWithRules } from '../shared/rules.js';
import { mergeReply, resolveConflict } from '../shared/merge.js';
import { makeVersion, addVersion, diffVersions, scopeReportText, baselineOf } from '../shared/versions.js';
import { buildQuestionnaire, questionnaireLink, parseQuestionnaire, buildReply, replyCode, parseReply, answerToPoint } from '../shared/questionnaire.js';
import { buildQuestions } from '../shared/brief.js';

const base = () => analyzeWithRules('I need a website for my bakery with a contact form. My budget is 20000 rupees.');
const analyse = (t) => analyzeWithRules(t);
const get = (pts, c) => pts.filter((p) => p.category === c);

test('reply resolves an open question and adds a quote from the reply', () => {
  const pts = base();
  assert.ok(buildQuestions(pts).some((q) => q.category === "deadline"));
  const reply = 'We need it ready by 15 January 2027.';
  const { points, summary } = mergeReply(pts, analyse(reply));
  const d = get(points, 'deadline')[0];
  assert.equal(d.status, 'confirmed');
  assert.equal(d.source, 'reply');
  assert.ok(reply.includes(d.quote));
  assert.ok(summary.resolved.some((x) => x.category === 'deadline'));
  assert.ok(!buildQuestions(points).some((q) => q.category === "deadline"));
});

test('reply flags a contradiction instead of overwriting', () => {
  const pts = base();
  const { points, summary } = mergeReply(pts, analyse('Our budget is 50000 rupees.'));
  assert.equal(summary.conflicts.length, 1);
  assert.match(get(points, 'budget')[0].text, /20000/);
  const kept = resolveConflict(points, summary.conflicts[0], 'keep');
  assert.match(get(kept, 'budget')[0].text, /20000/);
  const used = resolveConflict(points, summary.conflicts[0], 'use');
  assert.match(get(used, 'budget')[0].text, /50000/);
});

test('same budget restated is not a conflict; features are additive', () => {
  const pts = base();
  const r = mergeReply(pts, analyse('Budget is 20,000 rupees. Also add online payments.'));
  assert.equal(r.summary.conflicts.length, 0);
  assert.ok(get(r.points, 'features').length >= 2);
});

test('versions: diff finds added, removed, changed (scope creep)', () => {
  const pts = base();
  const v1 = makeVersion({ label: 'Agreed', agreed: true, points: pts });
  const { points } = mergeReply(pts, analyse('Please also add online payments and a booking system.'));
  const v2 = makeVersion({ label: 'After call', points });
  const d = diffVersions(v1, v2);
  assert.ok(d.added.length >= 2);
  assert.equal(d.removed.length, 0);
  assert.ok(scopeReportText(d, 'Bakery').includes('ADDED'));
  const none = diffVersions(v1, v1);
  assert.equal(none.total, 0);
  const swapped = diffVersions(v2, v1);
  assert.ok(swapped.removed.length >= 2);
});

test('only one agreed baseline', () => {
  let vs = addVersion([], makeVersion({ label: 'a', agreed: true, points: base() }));
  vs = addVersion(vs, makeVersion({ label: 'b', agreed: true, points: base() }));
  assert.equal(vs.filter((v) => v.agreed).length, 1);
  assert.equal(baselineOf(vs).label, 'b');
});

test('questionnaire link round-trips, keeps unicode, hides the request', () => {
  const qs = buildQuestions(base());
  const link = questionnaireLink('https://x.app', buildQuestionnaire('Café ₹ project', qs));
  const parsed = parseQuestionnaire(link.slice(link.indexOf('#')));
  assert.equal(parsed.title, 'Café ₹ project');
  assert.equal(parsed.questions.length, qs.length);
  assert.ok(!decodeURIComponent(link).includes('bakery'));
  assert.equal(parseQuestionnaire('#q=%%%'), null);
  assert.equal(parseQuestionnaire('#q=abc'), null);
});

test('client answers come back and merge after approval', () => {
  const pts = base();
  const qs = buildQuestions(pts);
  const i = qs.findIndex((q) => q.category === "deadline");
  const answers = {}; answers[i] = 'Before Diwali, by 1 November';
  const code = replyCode(buildReply('T', qs, answers));
  const parsed = parseReply(code);
  assert.equal(parsed.answers.length, 1);
  assert.equal(parseReply('garbage!!'), null);
  const { points } = mergeReply(pts, parsed.answers.map(answerToPoint), { source: 'client-answer' });
  assert.equal(get(points, 'deadline')[0].status, 'confirmed');
  assert.equal(get(points, 'deadline')[0].source, 'client-answer');
});

test('merging the same reply twice changes nothing the second time', () => {
  const once = mergeReply(base(), analyse('We need it ready by 15 January 2027.'));
  const twice = mergeReply(once.points, analyse('We need it ready by 15 January 2027.'));
  assert.equal(twice.summary.resolved.length + twice.summary.added.length + twice.summary.updated.length, 0);
  assert.equal(twice.summary.conflicts.length, 0);
  assert.equal(twice.points.length, once.points.length);
});

test('empty, junk and missing-only replies change nothing', () => {
  const pts = base();
  for (const t of ['', '   ', 'asdf qwer zxcv', 'ok thanks!']) {
    const r = mergeReply(pts, analyse(t));
    assert.equal(r.summary.conflicts.length, 0);
    assert.deepEqual(r.points.map((p) => p.text), pts.map((p) => p.text));
  }
});

test('questionnaire keeps at most 20 questions and survives long unicode answers', () => {
  const qs = Array.from({ length: 30 }, () => ({ category: 'goal', question: 'Q ₹ ?' }));
  assert.equal(buildQuestionnaire('T', qs).q.length, 20);
  const reply = buildReply('T', qs.slice(0, 3), { 0: 'अ'.repeat(2000) });
  assert.equal(parseReply(replyCode(reply)).answers[0].answer.length, 1000);
});

test('an answer that contradicts a confirmed point is reported as a conflict, not silently dropped', () => {
  const pts = analyse('My budget is 20000 rupees. I need a website.');
  const r = mergeReply(pts, [answerToPoint({ category: 'budget', answer: '90000 rupees' })], { source: 'client-answer' });
  assert.equal(r.summary.conflicts.length, 1);
});

test('AI-style "add" closes the Missing question instead of leaving a duplicate', async () => {
  const { applyReplyChanges } = await import('../shared/merge.js');
  const pts = base();
  assert.ok(buildQuestions(pts).some((q) => q.category === 'deadline'));
  const { points, summary } = applyReplyChanges(pts, [{ action: 'add', category: 'deadline', targetPointId: null, newValue: '15 January 2027', evidence: 'by 15 January 2027', explanation: '', question: '' }]);
  assert.equal(summary.added.length, 1);
  assert.equal(get(points, 'deadline').length, 1);
  assert.ok(!buildQuestions(points).some((q) => q.category === 'deadline'));
});

test('"add" for a value already in the brief is ignored; a different single value becomes a conflict', async () => {
  const { applyReplyChanges } = await import('../shared/merge.js');
  const pts = analyse('My budget is 20000 rupees. I need a website.');
  const same = applyReplyChanges(pts, [{ action: 'add', category: 'budget', targetPointId: null, newValue: '20,000 rupees', evidence: 'x', explanation: '', question: '' }]);
  assert.equal(same.summary.added.length, 0);
  const diff = applyReplyChanges(pts, [{ action: 'add', category: 'budget', targetPointId: null, newValue: '50000 rupees', evidence: 'x', explanation: '', question: '' }]);
  assert.equal(diff.summary.conflicts.length, 1);
});

test('rule-engine fallback proposes changes in the same shape as the AI endpoint', async () => {
  const { rulesReplyChanges } = await import('../shared/replyRules.js');
  const { applyReplyChanges } = await import('../shared/merge.js');
  const pts = analyse('My budget is 20000 rupees. I need a website for my bakery with a contact form.');
  const ch = rulesReplyChanges(pts, 'We need it ready by 15 January 2027. My budget is 50000 rupees. Also add online payments.');
  assert.ok(ch.some((c) => c.category === 'deadline' && c.action === 'add'));
  assert.ok(ch.some((c) => c.category === 'budget' && c.action === 'conflict'));
  const r = applyReplyChanges(pts, ch);
  assert.ok(r.summary.conflicts.length >= 1);
  assert.deepEqual(rulesReplyChanges(pts, ''), []);
  const upd = rulesReplyChanges(pts, 'Actually, my budget is 35000 rupees.');
  assert.ok(upd.some((c) => c.category === 'budget' && c.action === 'update'));
});

test('answers to questions that were open at the agreed version are clarified, not scope creep', () => {
  const pts = analyse('I need a website for my bakery with a contact form.');
  const v1 = makeVersion({ label: 'Agreed', agreed: true, points: pts });
  const { points } = mergeReply(pts, analyse('My budget is 20000 rupees. Please also add online payments.'));
  const d = diffVersions(v1, makeVersion({ label: 'Now', points }));
  assert.ok(d.clarified.some((x) => x.category === 'budget'));
  assert.ok(d.added.some((x) => /payment/i.test(x.text)));
  assert.ok(!d.added.some((x) => x.category === 'budget'));
  assert.match(scopeReportText(d, 'T'), /CLARIFIED/);
});

test('AI settings: generic names win, old names still work, defaults apply', async () => {
  const { aiConfig, DEFAULT_AI_URL, DEFAULT_AI_MODEL } = await import('../server/aiConfig.js');
  assert.deepEqual(aiConfig({}), { key: '', model: DEFAULT_AI_MODEL, url: DEFAULT_AI_URL });
  assert.equal(aiConfig({ ADAPTION_API_KEY: ' old ' }).key, 'old');
  const c = aiConfig({ AI_API_KEY: 'new', ADAPTION_API_KEY: 'old', AI_MODEL: 'm', AI_API_URL: 'https://x.test/r' });
  assert.deepEqual(c, { key: 'new', model: 'm', url: 'https://x.test/r' });
});
