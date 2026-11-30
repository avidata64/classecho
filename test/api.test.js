'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'classecho-test-'));
const { server } = require('../server/server');

let base;
// Node 18's top-level before/after hooks are unreliable, so start and stop the server as ordinary tests.
test('server starts', () => new Promise((res) => server.listen(0, () => { base = 'http://127.0.0.1:' + server.address().port; res(); })));

const call = async (method, p, body) => {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};

test('app starts with no keys and serves the main page', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /ClassEcho/);
});

test('path traversal is blocked', async () => {
  const r = await fetch(base + '/..%2fserver%2fserver.js');
  assert.notEqual(r.status, 200);
});

test('core flow end to end: demo class → observation → oral check → picture updates', async () => {
  // Pin variety to 1 so the scripted answers below always match the question asked (higher variety rotates questions by student id).
  await call('PUT', '/api/config', { variety: 1 });
  assert.equal((await call('POST', '/api/class/demo')).body.loaded, true);
  const st = (await call('GET', '/api/state')).body;
  assert.equal(st.students.length, 8);
  assert.ok(st.students.every((s) => s.demo));
  const asha = st.students.find((s) => s.name === 'Asha');

  // observation must be reviewed
  const text = 'Asha solved the first two sums but froze when the fractions had different denominators.';
  const tag = (await call('POST', '/api/observe/analyze', { text })).body;
  assert.equal(tag.student, asha.id); assert.equal(tag.concept, 'add_unlike');
  assert.equal((await call('POST', '/api/observations', { studentId: asha.id, conceptId: tag.concept, signal: tag.signal, text, reviewed: false })).status, 400);
  const before = (await call('GET', `/api/students/${asha.id}/picture`)).body.concepts.find((c) => c.conceptId === 'add_unlike');
  assert.equal((await call('POST', '/api/observations', { studentId: asha.id, conceptId: tag.concept, signal: tag.signal, text, reviewed: true })).status, 200);
  const mid = (await call('GET', `/api/students/${asha.id}/picture`)).body.concepts.find((c) => c.conceptId === 'add_unlike');
  assert.ok(mid.score < before.score, 'a struggle observation lowers the score');

  // full oral check
  const answers = {
    explain: 'We need the same denominator first, then add the numerators and keep the bottom the same.',
    example: 'one half plus one third, I make common denominator six, so 3/6 + 2/6 = 5/6',
    apply: 'The common denominator is 6. One half is 3/6, one third is 2/6, so 5/6',
    spot: 'No, he is wrong. You should not add the denominators, you need a common denominator. The answer is 5/6',
  };
  const done = [];
  for (let i = 0; i < 6; i++) {
    const sug = (await call('POST', '/api/oral/suggest', { studentId: asha.id, conceptId: 'add_unlike', done, skipped: [] })).body;
    if (sug.done) break;
    assert.ok(sug.why.length, 'every suggestion shows why');
    const d = (await call('POST', '/api/oral/analyze', { conceptId: 'add_unlike', stepId: sug.stepId, questionId: sug.question.id, answer: answers[sug.stepId] })).body;
    assert.ok(d.level, 'draft level for ' + sug.stepId);
    done.push({ stepId: sug.stepId, stepLabel: sug.stepId, kind: sug.kind, questionId: sug.question.id, question: sug.question.text, answer: answers[sug.stepId], level: d.level, draftLevel: d.level, evidence: d.matched, misconceptions: d.misconceptions.map((m) => ({ id: m.id, label: m.label })) });
  }
  assert.equal(done.filter((d) => d.kind === 'step').length, 4);
  // the check cannot be saved with an unconfirmed level
  assert.equal((await call('POST', '/api/checks', { studentId: asha.id, conceptId: 'add_unlike', steps: [{ ...done[0], level: null }] })).status, 400);
  const saved = await call('POST', '/api/checks', { studentId: asha.id, conceptId: 'add_unlike', steps: done });
  assert.equal(saved.status, 200);
  assert.ok(saved.body.check.overall > 0.8);

  const after = (await call('GET', `/api/students/${asha.id}/picture`)).body;
  const c = after.concepts.find((x) => x.conceptId === 'add_unlike');
  assert.ok(c.score > mid.score, 'score rises after a strong oral check');
  const last = c.trail[c.trail.length - 1];
  assert.equal(last.kind, 'oral');
  assert.equal(last.ref.steps.length, 4, 'trail links back to the answers');
  assert.ok(after.timeline.some((t) => t.kind === 'oral' && !t.demo));
});

test('rubric config: validates and persists, strictness is separate from variety', async () => {
  const cur = (await call('GET', '/api/state')).body.config;
  const steps = cur.steps.map((s) => ({ ...s, enabled: s.id !== 'example' }));
  const r = await call('PUT', '/api/config', { steps, strictness: 3, variety: 99 });
  assert.equal(r.body.strictness, 3);
  assert.equal(r.body.variety, 3);
  assert.equal(r.body.steps.find((s) => s.id === 'example').enabled, false);
  const strict = (await call('PUT', '/api/config', { strictness: 7 })).body;
  assert.equal(strict.strictness, 2);
});

test('input validation', async () => {
  assert.equal((await call('POST', '/api/students', { name: '  ' })).status, 400);
  assert.equal((await call('POST', '/api/oral/suggest', { studentId: 'x', conceptId: 'photosynthesis' })).status, 400);
  assert.equal((await call('GET', '/api/nope')).status, 404);
  const raw = await fetch(base + '/api/students', { method: 'POST', body: '{bad' });
  assert.equal(raw.status, 400);
});

test('no secrets or speech code in the shipped app', () => {
  const root = path.join(__dirname, '..');
  const files = ['server/server.js', 'public/app.js', 'public/index.html'];
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    assert.doesNotMatch(src, /getUserMedia|SpeechRecognition|webkitSpeechRecognition|MediaRecorder|process\.env\.[A-Z_]*KEY/, f);
  }
});

test('server stops', () => new Promise((res) => { server.closeAllConnections && server.closeAllConnections(); server.close(res); }));
