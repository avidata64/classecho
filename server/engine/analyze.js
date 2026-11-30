'use strict';
/*
 * Transparent, rule-based analysis (PROTOTYPE LOGIC - no AI model, no network calls).
 * Every function returns a `why` array so the UI can show the evidence behind each result.
 */
const { concepts, byId } = require('./kb');

const NUM_WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
const FRAC_WORDS = { half: 2, halves: 2, third: 3, thirds: 3, fourth: 4, fourths: 4, quarter: 4, quarters: 4, fifth: 5, fifths: 5, sixth: 6, sixths: 6, seventh: 7, sevenths: 7, eighth: 8, eighths: 8, ninth: 9, ninths: 9, tenth: 10, tenths: 10, twelfth: 12, twelfths: 12 };

/**
 * Dictation tools type fractions in many ways ("one half", "1 by 2", "three-quarters", "1 / 2").
 * Normalise them all to "1/2" so the rules see one form. Original text is kept for display.
 */
function normalize(text) {
  let t = String(text || '').toLowerCase().replace(/[‘’]/g, "'").replace(/÷/g, '÷');
  t = t.replace(/([a-z])-([a-z])/g, '$1 $2');
  const numWord = Object.keys(NUM_WORDS).join('|');
  const fracWord = Object.keys(FRAC_WORDS).join('|');
  // "three quarters", "a half", "one third"
  t = t.replace(new RegExp(`\\b(a|an|${numWord}|\\d+)\\s+(${fracWord})\\b`, 'g'), (m, n, f) => `${n === 'a' || n === 'an' ? 1 : (NUM_WORDS[n] ?? n)}/${FRAC_WORDS[f]}`);
  t = t.replace(/\bhalf\b/g, '1/2').replace(/\bquarter\b/g, '1/4');
  t = t.replace(new RegExp(`\\b(${numWord})\\b`, 'g'), (m) => String(NUM_WORDS[m]));
  t = t.replace(/(?<![\d\/])(?<!divide )(?<!divided )(\d+)\s+(?:by|over|upon)\s+(\d+)/g, '$1/$2');
  t = t.replace(/(\d)\s*\/\s*(\d)/g, '$1/$2');
  return t.replace(/\s+/g, ' ').trim();
}

const NON_LATIN = /[ऀ-ॿঀ-৿਀-੿઀-૿଀-୿஀-௿ఀ-౿ಀ-೿ഀ-ൿ؀-ۿ]/;
const UNSUPPORTED_SCRIPT_MSG = 'This text contains non-Latin script (for example Devanagari). The prototype rules only read English and a few Roman-script Hinglish words (like "galat", "sahi", "nahi pata"), so it will not guess. Please choose the tags and level yourself.';
const WRONG_CLAIM = /\b(no\b|not right|not correct|wrong|incorrect|nahi|galat|mistake)/;
const DONT_KNOW = /\b(don'?t know|do not know|no idea|not sure|nahi pata|pata nahi|idk|can'?t say|dont know)\b/;

function snippet(normText, re) {
  const m = re.exec(normText);
  if (!m) return null;
  const start = Math.max(0, m.index - 12);
  const end = Math.min(normText.length, m.index + m[0].length + 12);
  return (start > 0 ? '…' : '') + normText.slice(start, end) + (end < normText.length ? '…' : '');
}

/* ------------------------------------------------------------------ observations */

const STRUGGLE = /\b(froze|freeze|frozen|stuck|confus\w*|couldn'?t|could not|unable|struggl\w*|mistake|wrong|guess\w*|hesitat\w*|blank|samajh nahi|galat|forgot|mixed up|not sure|difficult|afraid|lost|failed|incorrect|only added|added (both|the tops and))\b/;
const SUCCESS = /\b(solved|got it|got (them|both|all)|correct(ly)?|explained|easily|quickly|right answer|sahi|understood|confident(ly)?|well|accurate(ly)?|perfect(ly)?|helped|nailed|finished|knew)\b/;

function detectSignal(text) {
  const t = normalize(text);
  const clauses = t.split(/\b(?:but|however|although|though|par|lekin|until)\b/).map((c) => c.trim()).filter(Boolean);
  const label = (c) => {
    const s = STRUGGLE.test(c), g = SUCCESS.test(c);
    return s && g ? 'mixed' : s ? 'struggled' : g ? 'succeeded' : null;
  };
  const whole = label(t);
  if (clauses.length > 1) {
    const last = label(clauses[clauses.length - 1]);
    if (last) {
      const w = (re) => (re.exec(clauses[clauses.length - 1]) || [])[0];
      return { signal: last === 'mixed' ? 'mixed' : last, why: [`Text has a "but/however" turn; the last part decides the signal: "…${clauses[clauses.length - 1].slice(0, 60)}${clauses[clauses.length - 1].length > 60 ? '…' : ''}" → ${last}` , ...(w(STRUGGLE) ? [`struggle word: "${w(STRUGGLE)}"`] : []), ...(w(SUCCESS) ? [`success word: "${w(SUCCESS)}"`] : [])] };
    }
  }
  if (!whole) return { signal: 'unclear', why: ['No struggle or success words found, so the signal is unclear. Set it yourself.'] };
  const why = [];
  const s = STRUGGLE.exec(t), g = SUCCESS.exec(t);
  if (s) why.push(`struggle word: "${s[0]}"`);
  if (g) why.push(`success word: "${g[0]}"`);
  return { signal: whole, why };
}

/**
 * Tag an observation: find the student (by first name from the class list) and the best-matching concept.
 */
function tagObservation(text, students) {
  const result = { unsupported: false, student: null, concept: null, alternatives: [], signal: 'unclear', why: [], notes: [] };
  if (!String(text || '').trim()) { result.notes.push('Nothing to analyse yet - dictate or type an observation.'); return result; }
  if (NON_LATIN.test(text)) { result.unsupported = true; result.notes.push(UNSUPPORTED_SCRIPT_MSG); }
  const t = normalize(text);

  // Student: match first names as whole words (also last-name-free). Longest match first.
  const hits = (students || []).map((s) => {
    const first = s.name.split(/\s+/)[0].toLowerCase();
    const m = new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).exec(t);
    return m ? { s, first } : null;
  }).filter(Boolean);
  if (hits.length === 1) { result.student = hits[0].s.id; result.why.push(`Student: found the name "${hits[0].s.name.split(/\s+/)[0]}" in the text.`); }
  else if (hits.length > 1) { result.notes.push(`More than one class name appears (${hits.map((h) => h.s.name).join(', ')}). Pick the child this observation is about.`); result.studentCandidates = hits.map((h) => h.s.id); }
  else result.notes.push('No class name found in the text. Pick the student yourself.');

  // Concept: count alias hits.
  const scored = concepts.map((c) => {
    const strong = c.aliases.filter((re) => re.test(t)).map((re) => t.match(re)[0]);
    const weak = (c.weak || []).filter((re) => re.test(t)).map((re) => t.match(re)[0]);
    // Specific phrases count 1 point; generic words like "fractions" only 0.3.
    return { c, n: strong.length + 0.3 * weak.length, matched: [...new Set([...strong, ...weak])] };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  if (scored.length) {
    result.concept = scored[0].c.id;
    result.why.push(`Concept: "${scored[0].c.name}" - matched words/phrases: ${scored[0].matched.map((m) => `"${m}"`).join(', ')}.`);
    result.alternatives = scored.slice(1, 3).map((x) => ({ id: x.c.id, name: x.c.name, matched: x.matched }));
    if (scored.length > 1 && scored[1].n === scored[0].n) result.notes.push(`"${scored[1].c.name}" matched equally well. Check the concept tag.`);
  } else {
    result.notes.push('No Class 5 fractions concept recognised. This prototype only knows: ' + concepts.map((c) => c.name).join('; ') + '. Pick a concept yourself, or save without one.');
  }

  const sig = detectSignal(text);
  result.signal = sig.signal;
  result.why.push(...sig.why.map((w) => 'Signal: ' + w));

  // Misconception hints straight from the observation text
  result.misconceptions = [];
  const cids = result.concept ? [result.concept] : [];
  for (const cid of cids) {
    for (const m of byId[cid].misconceptions) {
      if (m.re.test(t) && !(m.unless && m.unless.test(t))) result.misconceptions.push({ id: m.id, label: m.label });
    }
  }
  if (result.misconceptions.length) result.why.push('Possible misconception in your wording: ' + result.misconceptions.map((m) => m.label).join('; '));

  result.questions = result.concept ? clarifyingQuestions(result.concept, result.signal, result.misconceptions) : [];
  return result;
}

function clarifyingQuestions(conceptId, signal, misconceptions = []) {
  const c = byId[conceptId];
  if (!c) return [];
  const out = [];
  for (const m of misconceptions) {
    const mm = c.misconceptions.find((x) => x.id === m.id);
    if (mm) out.push({ text: mm.probe, why: `Your note matches the misconception "${mm.label}".` });
  }
  const pool = signal === 'succeeded' ? c.clarify.succeeded : c.clarify.struggled;
  const reason = signal === 'succeeded' ? 'The child did well, so these stretch the idea.' : signal === 'unclear' ? 'Signal unclear, so these check the basics.' : 'The child struggled, so these find where the thinking breaks.';
  for (const q of pool) out.push({ text: q, why: reason });
  return out.slice(0, 3);
}

/* ------------------------------------------------------------------ answers */

const STRICTNESS = {
  1: { name: 'Lenient', secure: 0.6, developing: 0.25 },
  2: { name: 'Standard', secure: 0.75, developing: 0.35 },
  3: { name: 'Strict', secure: 0.9, developing: 0.45 },
};

function findQuestion(conceptId, questionId) {
  const c = byId[conceptId];
  if (!c) return null;
  for (const s of Object.values(c.steps)) for (const q of s.questions) if (q.id === questionId) return q;
  return null;
}

/**
 * Analyse one answer against the key ideas of the question (or of the step if the question has none).
 * Returns a DRAFT: the teacher must review and may override the level.
 */
function analyzeAnswer({ conceptId, stepId, questionId, answer, strictness = 2 }) {
  const c = byId[conceptId];
  if (!c || !c.steps[stepId]) return { error: 'Unknown concept or step. This prototype only covers the Class 5 fractions concepts listed in the Rubric tab.' };
  const q = questionId ? findQuestion(conceptId, questionId) : null;
  const text = String(answer || '');
  const t = normalize(text);
  const th = STRICTNESS[strictness] || STRICTNESS[2];
  const base = { level: null, score: null, matched: [], missing: [], misconceptions: [], why: [], flags: [], strictness: th.name, normalized: t };

  if (NON_LATIN.test(text)) return { ...base, unsupported: true, flags: [UNSUPPORTED_SCRIPT_MSG], why: ['Not analysed: unsupported script. Level left for you to choose.'] };
  if (!t) return { ...base, flags: ['No answer text yet.'], why: ['Nothing to analyse.'] };
  if (DONT_KNOW.test(t) && t.split(' ').length <= 8) return { ...base, level: 'notyet', score: 0, flags: ['The child said they did not know.'], why: [`Matched "${(DONT_KNOW.exec(t) || [])[0]}" in a short answer → "Not yet" with score 0.`], missing: (q?.ideas || c.steps[stepId].ideas).map((i) => i.label) };

  const ideas = q && q.ideas && q.ideas.length ? q.ideas : c.steps[stepId].ideas;
  const total = ideas.reduce((a, i) => a + i.weight, 0);
  let got = 0;
  const matched = [], missing = [];
  let topWeightMatched = false;
  const maxW = Math.max(...ideas.map((i) => i.weight));
  for (const i of ideas) {
    const sn = snippet(t, i.re);
    if (sn) { got += i.weight; matched.push({ label: i.label, snippet: sn, weight: i.weight }); if (i.weight === maxW) topWeightMatched = true; }
    else missing.push(i.label);
  }
  let score = total ? got / total : 0;

  // Misconceptions: concept-level patterns, then question-level "wrong answer" patterns.
  const mis = [];
  const seen = new Set();
  // In "spot the mistake" steps, a child who says the claim is wrong is describing the error, not making it.
  const correcting = stepId === 'spot' && WRONG_CLAIM.test(t);
  for (const m of correcting ? [] : c.misconceptions) {
    if (m.re.test(t) && !(m.unless && m.unless.test(t))) { mis.push({ id: m.id, label: m.label, snippet: snippet(t, m.re), probe: m.probe, reteach: m.reteach }); seen.add(m.id); }
  }
  if (q && q.wrong && !topWeightMatched) {
    for (const w of q.wrong) {
      if (seen.has(w.id) || !w.re.test(t)) continue;
      const base_m = c.misconceptions.find((m) => m.id === w.id) || {};
      mis.push({ id: w.id, label: w.label || base_m.label, snippet: snippet(t, w.re), probe: w.probe || base_m.probe, reteach: w.reteach || base_m.reteach });
      seen.add(w.id);
    }
  }
  if (mis.length) score = Math.max(0, score - 0.25 * mis.length);

  let level = score >= th.secure ? 'secure' : score >= th.developing ? 'developing' : 'notyet';
  if (mis.length && level === 'secure') level = 'developing';

  const why = [
    `Looked for ${ideas.length} key idea(s) in the answer (${q && q.ideas && q.ideas.length ? 'specific to this question' : 'default for this step'}): matched ${matched.length}, weight ${got}/${total}.`,
    `${th.name} marking: "Secure" needs ≥ ${Math.round(th.secure * 100)}%, "Developing" ≥ ${Math.round(th.developing * 100)}%. Draft score ${Math.round(score * 100)}% → ${level}.`,
  ];
  if (mis.length) why.push('A misconception was matched, which lowers the score by 25 points each and stops the level at "Developing".');
  const flags = [];
  if (t.split(' ').length < 3 && !/\d/.test(t)) flags.push('Very short answer: little evidence to judge from.');
  return { level, score: Math.round(score * 100) / 100, matched, missing, misconceptions: mis, why, flags, strictness: th.name, normalized: t };
}

/* ------------------------------------------------------------------ choosing the next question */

function hash(str) { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return Math.abs(h); }

function pickQuestion(c, stepId, wantLevel, excluded, variety, seed) {
  const qs = c.steps[stepId].questions;
  let pool = qs.filter((q) => q.level === wantLevel && !excluded.has(q.id));
  if (!pool.length) pool = qs.filter((q) => !excluded.has(q.id));
  if (!pool.length) return null;
  const n = Math.max(1, Math.min(variety || 1, pool.length));
  return pool[n === 1 ? 0 : hash(seed) % n];
}

/**
 * session = { studentId, conceptId, history: {score|null, misconceptions:[ids]}, done:[{stepId, kind, level, questionId, misconceptions:[{id}]}], skipped:[ids], shuffle:int }
 * config  = { steps:[{id,label,enabled,weight}], variety:int }
 */
function suggestNext(session, config) {
  const c = byId[session.conceptId];
  if (!c) return { error: 'Unknown concept. This prototype only covers the Class 5 fractions concepts listed in the Rubric tab.' };
  const steps = config.steps.filter((s) => s.enabled && c.steps[s.id]);
  if (!steps.length) return { error: 'All rubric steps are switched off. Turn at least one on in the Rubric tab.' };
  const done = session.done || [];
  const askedIds = new Set([...(session.skipped || []), ...done.map((d) => d.questionId)]);
  const hist = session.history || {};
  const last = done[done.length - 1];
  const why = [];

  // 1) Probe a misconception that came up in the last answer.
  if (last && last.misconceptions && last.misconceptions.length) {
    for (const m of last.misconceptions) {
      const mm = c.misconceptions.find((x) => x.id === m.id);
      const pid = 'probe:' + m.id;
      if (mm && !askedIds.has(pid) && !(session.skipped || []).includes(pid) && mm.probe) {
        const text = (mm.probe.replace(/^Ask:\s*/i, '').replace(/^"|"$/g, '')) || mm.probe;
        return { done: false, kind: 'probe', stepId: last.stepId, question: { id: pid, text }, why: [`The last answer matched the misconception "${mm.label}", so we probe it before moving on.`] };
      }
    }
  }
  // 2) Easier retry if the first attempt at a step was "Not yet".
  if (last && last.kind === 'step' && last.level === 'notyet') {
    const easier = c.steps[last.stepId].questions.filter((q) => q.level === 'easy' && !askedIds.has(q.id));
    if (easier.length) {
      return { done: false, kind: 'easier', stepId: last.stepId, question: { id: easier[0].id, text: easier[0].text }, why: [`The last answer to "${steps.find((s) => s.id === last.stepId)?.label}" was "Not yet", so here is an easier version of the same step.`] };
    }
  }
  // 3) Next unfinished rubric step.
  const finished = new Set(done.filter((d) => d.kind !== 'probe').map((d) => d.stepId));
  for (const s of steps) {
    if (finished.has(s.id)) continue;
    const hs = hist.score;
    const wantLevel = typeof hs === 'number' && hs < 0.4 ? 'easy' : 'core';
    if (typeof hs === 'number') why.push(hs < 0.4 ? `History: current score for this concept is ${Math.round(hs * 100)}%, so we start with the easier question.` : `History: current score is ${Math.round(hs * 100)}%, so we start with the core question.`);
    else why.push('History: no earlier evidence for this concept, so we start with the core question.');
    if ((hist.misconceptions || []).length) why.push('Earlier evidence flagged: ' + hist.misconceptions.map((id) => c.misconceptions.find((m) => m.id === id)?.label || id).join('; ') + '.');
    why.push(`Rubric step ${steps.indexOf(s) + 1} of ${steps.length}: "${s.label}".`);
    const seed = `${session.studentId}|${session.conceptId}|${s.id}|${askedIds.size}|${session.shuffle || 0}`;
    const q = pickQuestion(c, s.id, wantLevel, askedIds, config.variety, seed);
    if (!q) continue;
    if (config.variety > 1) why.push(`Question variety ${config.variety}: picked from the first ${Math.min(config.variety, c.steps[s.id].questions.length)} unused question(s) for this step.`);
    return { done: false, kind: 'step', stepId: s.id, question: { id: q.id, text: q.text }, why };
  }
  return { done: true, why: ['All rubric steps are covered.'] };
}

module.exports = { normalize, tagObservation, detectSignal, clarifyingQuestions, analyzeAnswer, suggestNext, findQuestion, STRICTNESS, concepts, byId };
