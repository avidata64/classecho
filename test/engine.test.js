'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../server/engine/analyze');
const { DEFAULT_STEPS } = require('../server/engine/kb');

const students = [{ id: 'a', name: 'Asha' }, { id: 'r', name: 'Ravi Kumar' }];
const cfg = () => ({ steps: DEFAULT_STEPS.map((s) => ({ ...s })), strictness: 2, variety: 1 });

test('normalize turns dictated fraction forms into 1/2 style', () => {
  assert.equal(A.normalize('One half plus one-third'), '1/2 plus 1/3');
  assert.equal(A.normalize('five by six'), '5/6');
  assert.equal(A.normalize('three quarters'), '3/4');
  assert.equal(A.normalize('1 / 2'), '1/2');
  assert.match(A.normalize('divide 12 by 4'), /12 by 4/); // "divide x by y" is not a fraction
});

test('observation from the brief is tagged with student, concept and signal', () => {
  const r = A.tagObservation('Asha solved the first two sums but froze when the fractions had different denominators.', students);
  assert.equal(r.student, 'a');
  assert.equal(r.concept, 'add_unlike');
  assert.equal(r.signal, 'struggled');
  assert.ok(r.why.length >= 3, 'explains its evidence');
  assert.equal(r.questions.length, 3);
});

test('observation tagging: unknown topic is explained, not guessed', () => {
  const r = A.tagObservation('Ravi was very quiet during the photosynthesis lab today.', students);
  assert.equal(r.student, 'r');
  assert.equal(r.concept, null);
  assert.match(r.notes.join(' '), /No Class 5 fractions concept recognised/);
});

test('observation in Devanagari is flagged as unsupported', () => {
  const r = A.tagObservation('आशा को भिन्न समझ नहीं आया', students);
  assert.equal(r.unsupported, true);
  assert.match(r.notes[0], /non-Latin script/);
});

test('misconception in the answer is detected, lowers level, and is probed next', () => {
  const a = A.analyzeAnswer({ conceptId: 'add_unlike', stepId: 'apply', questionId: 'add_unlike.apply.1', answer: 'I added the tops and bottoms so it is 2/5', strictness: 2 });
  assert.equal(a.level, 'notyet');
  assert.deepEqual(a.misconceptions.map((m) => m.id), ['add_across']);
  const next = A.suggestNext({ studentId: 'a', conceptId: 'add_unlike', history: {}, done: [{ stepId: 'apply', kind: 'step', level: a.level, questionId: 'add_unlike.apply.1', misconceptions: [{ id: 'add_across' }] }], skipped: [] }, cfg());
  assert.equal(next.kind, 'probe');
  assert.match(next.why[0], /Adds numerators AND denominators/);
});

test('correct answer in dictated words scores secure', () => {
  const a = A.analyzeAnswer({ conceptId: 'add_unlike', stepId: 'apply', questionId: 'add_unlike.apply.1', answer: 'make both six, three sixths plus two sixths is five sixths' });
  assert.equal(a.level, 'secure');
  assert.equal(a.misconceptions.length, 0);
});

test('negated mention is not a misconception', () => {
  const a = A.analyzeAnswer({ conceptId: 'add_unlike', stepId: 'explain', questionId: 'add_unlike.explain.1', answer: "we can't add the bottoms, we make the denominators the same first" });
  assert.equal(a.misconceptions.length, 0);
});

test('describing the error in a spot-the-mistake step is not counted as making it', () => {
  const a = A.analyzeAnswer({ conceptId: 'equivalent', stepId: 'spot', questionId: 'equivalent.spot.1', answer: 'No he is wrong, he added 2 to both, you must multiply' });
  assert.equal(a.misconceptions.length, 0);
  assert.equal(a.level, 'secure');
});

test('numbers inside working are not read as the final answer', () => {
  const a = A.analyzeAnswer({ conceptId: 'fraction_of_quantity', stepId: 'apply', questionId: 'fraction_of_quantity.apply.1', answer: '20 divided by 5 is 4, and 12 divided by 4 is 3' });
  assert.notEqual(a.level, 'secure');
});

test('strictness changes marking but not the questions chosen', () => {
  const ans = { conceptId: 'add_unlike', stepId: 'explain', questionId: 'add_unlike.explain.1', answer: 'we need the same denominator first' };
  const lenient = A.analyzeAnswer({ ...ans, strictness: 1 });
  const strict = A.analyzeAnswer({ ...ans, strictness: 3 });
  assert.equal(lenient.score, strict.score);
  assert.notEqual(lenient.level, strict.level);
  const s1 = A.suggestNext({ studentId: 'a', conceptId: 'add_unlike', history: {}, done: [], skipped: [] }, { ...cfg(), strictness: 1 });
  const s3 = A.suggestNext({ studentId: 'a', conceptId: 'add_unlike', history: {}, done: [], skipped: [] }, { ...cfg(), strictness: 3 });
  assert.equal(s1.question.id, s3.question.id);
});

test('"I do not know" and empty answers are handled', () => {
  assert.equal(A.analyzeAnswer({ conceptId: 'compare', stepId: 'explain', questionId: 'compare.explain.1', answer: "I don't know" }).level, 'notyet');
  assert.equal(A.analyzeAnswer({ conceptId: 'compare', stepId: 'explain', questionId: 'compare.explain.1', answer: '' }).level, null);
});

test('question choice adapts to history: weak history starts with the easy question', () => {
  const weak = A.suggestNext({ studentId: 'a', conceptId: 'compare', history: { score: 0.3, misconceptions: [] }, done: [], skipped: [] }, cfg());
  const strong = A.suggestNext({ studentId: 'a', conceptId: 'compare', history: { score: 0.8, misconceptions: [] }, done: [], skipped: [] }, cfg());
  assert.equal(weak.question.id, 'compare.explain.2');
  assert.equal(strong.question.id, 'compare.explain.1');
  assert.match(weak.why.join(' '), /easier/);
});

test('"Not yet" on a step triggers an easier retry, then the rubric continues', () => {
  let n = A.suggestNext({ studentId: 'a', conceptId: 'compare', history: {}, done: [{ stepId: 'explain', kind: 'step', level: 'notyet', questionId: 'compare.explain.1', misconceptions: [] }], skipped: [] }, cfg());
  assert.equal(n.kind, 'easier');
  n = A.suggestNext({ studentId: 'a', conceptId: 'compare', history: {}, done: [{ stepId: 'explain', kind: 'step', level: 'notyet', questionId: 'compare.explain.1', misconceptions: [] }, { stepId: 'explain', kind: 'easier', level: 'developing', questionId: 'compare.explain.2', misconceptions: [] }], skipped: [] }, cfg());
  assert.equal(n.stepId, 'example');
});

test('disabled rubric steps are skipped; all disabled gives an explanation', () => {
  const c = cfg(); c.steps[0].enabled = false;
  assert.equal(A.suggestNext({ studentId: 'a', conceptId: 'compare', history: {}, done: [], skipped: [] }, c).stepId, 'example');
  c.steps.forEach((s) => { s.enabled = false; });
  assert.match(A.suggestNext({ studentId: 'a', conceptId: 'compare', history: {}, done: [], skipped: [] }, c).error, /switched off/);
});

test('variety > 1 lets "different question" rotate, variety 1 does not', () => {
  const ids = (variety) => new Set([0, 1, 2, 3, 4, 5].map((shuffle) => A.suggestNext({ studentId: 'a', conceptId: 'add_unlike', history: {}, done: [], skipped: [], shuffle }, { ...cfg(), variety }).question.id));
  assert.equal(ids(1).size, 1);
  assert.ok(ids(2).size >= 1);
});
