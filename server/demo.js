'use strict';
/* Demo class: eight FICTIONAL children and a few pre-written observations. All rows carry demo:true. */
const { analyzeAnswer } = require('./engine/analyze');

const DAY = 86400000;
const names = ['Asha', 'Ravi', 'Meera', 'Imran', 'Divya', 'Kabir', 'Lakshmi', 'Joseph'];

// [student, daysAgo, concept, signal, text, misconceptionIds]
const obs = [
  ['Asha', 9, 'equivalent', 'succeeded', 'Asha explained that 1/2 and 2/4 are the same amount and multiplied top and bottom by 2 correctly.', []],
  ['Asha', 3, 'add_unlike', 'struggled', 'Asha solved the first two sums but froze when the fractions had different denominators.', []],
  ['Ravi', 8, 'add_unlike', 'struggled', 'Ravi added the tops and the bottoms: wrote 1/2 + 1/3 = 2/5.', ['add_across']],
  ['Ravi', 2, 'add_unlike', 'struggled', 'Ravi again added both numerators and denominators on the board and was not sure why the answer looked small.', ['add_across']],
  ['Meera', 7, 'compare', 'succeeded', 'Meera compared 2/3 and 3/4 using a common denominator and explained her steps clearly.', []],
  ['Meera', 1, 'mixed_improper', 'succeeded', 'Meera converted 7/4 to 1 3/4 correctly and drew it.', []],
  ['Imran', 6, 'compare', 'struggled', 'Imran said 1/8 is bigger than 1/4 because 8 is bigger than 4.', ['big_denominator_bigger']],
  ['Imran', 4, 'part_whole', 'succeeded', 'Imran shaded 3 of 5 equal parts correctly and named the fraction 3/5.', []],
  ['Divya', 5, 'fraction_of_quantity', 'struggled', 'Divya found 12 divided by 4 = 3 for 3/4 of 12 and stopped there.', []],
  ['Kabir', 6, 'add_unlike', 'struggled', 'Kabir was confused when adding 1/4 and 1/6; he could not find a common denominator.', []],
  ['Kabir', 2, 'equivalent', 'succeeded', 'Kabir filled in 3/4 = 9/12 correctly and explained that he multiplied both numbers by 3.', []],
  ['Lakshmi', 5, 'part_whole', 'succeeded', 'Lakshmi explained 5/8 as 5 out of 8 equal parts of a roti.', []],
  ['Joseph', 4, 'mixed_improper', 'struggled', 'Joseph wrote 2 1/3 as 21/3 and was unable to say why it looked so big.', []],
  ['Joseph', 1, 'part_whole', 'mixed', 'Joseph drew unequal parts but then fixed them when asked, good self-correction.', []],
];

function demoRows(uid) {
  const now = Date.now();
  const students = names.map((name) => ({ id: uid('stu'), name, cls: '5B (demo)', subject: 'Maths', demo: true }));
  const idOf = (n) => students.find((s) => s.name === n).id;
  const observations = obs.map(([n, days, concept, signal, text, mis]) => ({
    id: uid('obs'), studentId: idOf(n), conceptId: concept, signal, text, misconceptions: mis.map((id) => ({ id })),
    reviewed: true, demo: true, createdAt: new Date(now - days * DAY).toISOString(),
  }));
  // One pre-recorded oral check so the demo class already has an oral-check entry in a timeline.
  const answer = 'We need the same denominator first, then add the tops and keep the bottom the same. For 1/2 + 1/3 I make both sixths: 3/6 + 2/6 = 5/6.';
  const a = analyzeAnswer({ conceptId: 'add_unlike', stepId: 'explain', questionId: 'add_unlike.explain.1', answer, strictness: 2 });
  const checks = [{
    id: uid('chk'), studentId: idOf('Meera'), conceptId: 'add_unlike', demo: true, createdAt: new Date(now - 3 * DAY).toISOString(), overall: 1, note: 'Demo data: pre-written example.',
    steps: [{ stepId: 'explain', stepLabel: 'Explain it', kind: 'step', questionId: 'add_unlike.explain.1', question: 'Why can\'t we just add the tops and the bottoms of 1/2 and 1/3? What do we do instead?', answer, level: 'secure', draftLevel: a.level, evidence: a.matched, misconceptions: [] }],
  }];
  return { students, observations, checks };
}

module.exports = { demoRows };
