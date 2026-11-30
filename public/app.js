'use strict';
/* ClassEcho (working title) - front end. Plain JS, no build step.
 * All text is inserted with textContent (never innerHTML), so dictated text can't inject markup.
 * There is no speech / microphone code: the text fields just receive typed or dictated text. */

const SERVER_HELP = 'Cannot reach the ClassEcho server. Start it with `docker compose up` (or `npm start`), then open http://localhost:3000 in the browser. Opening index.html directly from a folder does not work.';
const LEVELS = [['secure', 'Secure'], ['developing', 'Developing'], ['notyet', 'Not yet']];
const LEVEL_NAME = Object.fromEntries(LEVELS);
const LEVEL_VALUE = { secure: 1, developing: 0.55, notyet: 0.15 };
const SIGNALS = [['succeeded', 'Did well'], ['struggled', 'Struggled'], ['mixed', 'Mixed'], ['unclear', 'Unclear']];

let S = { students: [], observations: [], checks: [], config: null, concepts: [], strictness: {} };
let KB = null;
const ui = { tab: 'class', pictureStudent: '', pictureConcept: '', obs: null, oral: null };

/* ------------------------------------------------------------------ helpers */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  const add = (k) => { if (Array.isArray(k)) k.forEach(add); else if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k))); };
  kids.forEach(add);
  return e;
}
async function api(method, path, body) {
  let r;
  try { r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error(SERVER_HELP); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
let toastT;
function toast(msg, isErr) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, isErr ? 5000 : 3000);
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };
const conceptName = (id) => (S.concepts.find((c) => c.id === id) || {}).name || 'No concept tagged';
const studentName = (id) => (S.students.find((s) => s.id === id) || {}).name || '(removed)';
const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const pct = (x) => (x === null || x === undefined ? '–' : Math.round(x * 100) + '%');
const demoBadge = (on) => (on ? h('span', { class: 'badge demo', title: 'Pre-written fictional example data' }, 'Demo data') : null);
const bandClass = (b) => ({ Secure: 'secure', Developing: 'developing', 'Needs support': 'needs' }[b] || 'none');
function bar(score) { return h('div', { class: 'bar ' + (score === null ? '' : score < 0.45 ? 'low' : score < 0.75 ? 'mid' : ''), role: 'img', 'aria-label': 'Score ' + pct(score) }, h('i', { style: `width:${score === null ? 0 : Math.round(score * 100)}%` })); }
function whyBox(lines, title = 'Why?', open = false) {
  return h('details', { open }, h('summary', {}, title), h('div', { class: 'why' }, h('ul', {}, (lines || []).map((l) => h('li', {}, l)))));
}
function voiceNote(what) {
  return h('div', { class: 'voice-note' }, h('strong', {}, 'Voice input: '), `click in the box and dictate with Wispr Flow (it runs on your computer, outside this app). This app only receives the text that appears. Dictation can be imperfect, so check the wording of ${what} before you save it.`);
}
function optionList(items, selected, blankLabel) {
  return [blankLabel !== undefined ? h('option', { value: '' }, blankLabel) : null, ...items.map(([v, l]) => h('option', { value: v, selected: v === selected }, l))];
}
const studentOptions = () => S.students.map((s) => [s.id, `${s.name} (${s.cls})${s.demo ? ' - demo' : ''}`]);
const conceptOptions = () => S.concepts.map((c) => [c.id, c.name]);

/* ------------------------------------------------------------------ tabs */
document.getElementById('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) showTab(b.dataset.tab);
});
function showTab(tab) {
  ui.tab = tab;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + tab));
  renderTab(tab);
  window.scrollTo({ top: 0 });
}
function renderTab(tab) { ({ class: renderClass, observe: renderObserve, oral: renderOral, picture: renderPicture, rubric: renderRubric })[tab](); }
async function refresh() { S = await api('GET', '/api/state'); renderTab(ui.tab); }
const mount = (id, ...kids) => { const v = document.getElementById('view-' + id); v.replaceChildren(...kids.flat().filter(Boolean)); return v; };

/* ------------------------------------------------------------------ 1. Class */
async function renderClass() {
  const ins = await api('GET', '/api/insights');
  const name = h('input', { type: 'text', id: 'stu-name', placeholder: 'Fictional name', maxLength: 60 });
  const cls = h('input', { type: 'text', id: 'stu-cls', placeholder: 'e.g. 5B', maxLength: 30 });
  const subj = h('input', { type: 'text', id: 'stu-subj', value: 'Maths', maxLength: 30 });
  const hasDemo = S.students.some((s) => s.demo);
  mount('class',
    h('div', { class: 'card' },
      h('h2', {}, 'Class setup'),
      h('p', { class: 'muted' }, 'Add children yourself, or load a demo class of eight fictional children with a few pre-written past observations (labelled Demo data). Use fictional names only in this prototype.'),
      h('div', { class: 'row' }, h('label', {}, 'Name', name), h('label', {}, 'Class', cls), h('label', {}, 'Subject', subj),
        h('button', { class: 'btn', onclick: guard(async () => { await api('POST', '/api/students', { name: name.value, cls: cls.value, subject: subj.value }); toast('Student added'); await refresh(); }) }, 'Add student')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn secondary', id: 'load-demo', disabled: hasDemo, onclick: guard(async () => { const r = await api('POST', '/api/class/demo'); toast(r.loaded ? 'Loaded 8 fictional demo children' : r.message); await refresh(); }) }, hasDemo ? 'Demo class loaded' : 'Load demo class (8 fictional children)'),
        h('button', { class: 'btn danger', onclick: guard(async () => { if (confirm('Delete ALL students, observations and oral checks stored by this app? This cannot be undone.')) { await api('POST', '/api/reset'); toast('All data cleared'); await refresh(); } }) }, 'Clear all data'))),
    h('div', { class: 'card' },
      h('h2', {}, `Students (${S.students.length})`),
      S.students.length ? h('ul', { class: 'tl' }, S.students.map((s) => h('li', { class: 'stu' },
        h('div', {}, h('strong', {}, s.name), ' ', demoBadge(s.demo), h('div', { class: 'small muted' }, `${s.cls} · ${s.subject} · ${plural(S.observations.filter((o) => o.studentId === s.id).length, 'observation')} · ${plural(S.checks.filter((k) => k.studentId === s.id).length, 'oral check')}`)),
        h('div', { class: 'actions', style: 'margin:0' },
          h('button', { class: 'btn small secondary', onclick: () => { ui.pictureStudent = s.id; showTab('picture'); } }, 'Picture'),
          h('button', { class: 'btn small secondary', onclick: () => { ui.oral = { studentId: s.id }; showTab('oral'); } }, 'Oral check'),
          h('button', { class: 'btn small danger', 'aria-label': 'Remove ' + s.name, onclick: guard(async () => { if (confirm(`Remove ${s.name} and all their evidence?`)) { await api('DELETE', '/api/students/' + s.id); await refresh(); } }) }, 'Remove')))))
        : h('p', { class: 'muted' }, 'No students yet. Add one above or load the demo class.')),
    insightCards(ins));
}

function insightCards(ins) {
  return h('div', { class: 'card' },
    h('h2', {}, 'Class overview: who needs what'),
    h('p', { class: 'muted small' }, 'Computed from the concept scores of children with evidence. A "group" is two or more children below 50% on the same concept.'),
    ins.reteach ? h('div', { class: 'note warn' }, h('strong', {}, 'Worth reteaching: '), ins.reteach.concept, h('div', { class: 'small' }, ins.reteach.why))
      : h('p', { class: 'muted' }, 'No concept has two or more children below 50% yet, so no reteaching suggestion.'),
    ins.groups.length ? h('div', { class: 'grid3' }, ins.groups.map((g) => h('div', { class: 'card', style: 'margin:0' },
      h('h3', {}, 'Small group: ', g.concept),
      h('p', {}, g.students.map((s) => `${s.name} (${pct(s.score)})`).join(', ')),
      g.shared ? h('p', { class: 'small' }, h('strong', {}, 'Shared pattern: '), g.shared) : null,
      h('p', { class: 'small' }, h('strong', {}, 'Practice: '), g.practice),
      whyBox([g.why], 'Why this group?')))) : null);
}

/* ------------------------------------------------------------------ 2. Observe */
function renderObserve() {
  if (!ui.obs) ui.obs = { text: '', res: null, studentId: '', conceptId: '', signal: 'unclear', mis: [], reviewed: false };
  const o = ui.obs;
  if (!S.students.length) return mount('observe', h('div', { class: 'card' }, h('h2', {}, 'Observation'), h('p', {}, 'Add students or load the demo class first (Class tab).')));
  const ta = h('textarea', { id: 'obs-text', class: 'big', placeholder: 'Dictate or type what you noticed, e.g. "Asha solved the first two sums but froze when the fractions had different denominators."', value: o.text, 'aria-label': 'Observation text' });
  let t;
  ta.addEventListener('input', () => { o.text = ta.value; o.reviewed = false; clearTimeout(t); t = setTimeout(analyzeObs, 900); });
  const resultBox = h('div', { id: 'obs-result' });
  mount('observe',
    h('div', { class: 'card' },
      h('h2', {}, 'Observation'),
      voiceNote('your observation'),
      h('label', { for: 'obs-text' }, 'What did you notice?'), ta,
      h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'obs-analyze', onclick: guard(analyzeObs) }, 'Suggest tags and questions'),
        h('button', { class: 'btn secondary', onclick: () => { ui.obs = null; renderObserve(); } }, 'Clear'))),
    resultBox, recentObservations());
  if (o.res) drawObsResult();
}
async function analyzeObs() {
  const o = ui.obs; if (!o) return;
  o.res = await api('POST', '/api/observe/analyze', { text: o.text });
  // The analysis only SUGGESTS tags; any tag the teacher has changed by hand is left alone.
  o.touched = o.touched || {};
  if (!o.touched.student) o.studentId = o.res.student || '';
  if (!o.touched.concept) o.conceptId = o.res.concept || '';
  if (!o.touched.signal) o.signal = o.res.signal || 'unclear';
  o.mis = (o.res.misconceptions || []).map((m) => ({ ...m, keep: true }));
  drawObsResult();
}
function drawObsResult() {
  const o = ui.obs, r = o.res, box = document.getElementById('obs-result'); if (!box) return;
  const sSel = h('select', { id: 'obs-student', 'aria-label': 'Student', onchange: (e) => { o.studentId = e.target.value; (o.touched = o.touched || {}).student = true; } }, optionList(studentOptions(), o.studentId, '– choose a child –'));
  const cSel = h('select', { id: 'obs-concept', 'aria-label': 'Concept', onchange: (e) => { o.conceptId = e.target.value; (o.touched = o.touched || {}).concept = true; } }, optionList(conceptOptions(), o.conceptId, '– none / not covered by this prototype –'));
  const gSel = h('select', { id: 'obs-signal', 'aria-label': 'Signal', onchange: (e) => { o.signal = e.target.value; (o.touched = o.touched || {}).signal = true; } }, optionList(SIGNALS, o.signal));
  const chk = h('input', { type: 'checkbox', id: 'obs-reviewed', checked: o.reviewed, onchange: (e) => { o.reviewed = e.target.checked; } });
  box.replaceChildren(h('div', { class: 'card' },
    h('h2', {}, 'Check and correct before saving'),
    r.unsupported ? h('div', { class: 'note bad' }, r.notes[0]) : null,
    (r.notes || []).filter((n) => !(r.unsupported && n === r.notes[0])).map((n) => h('div', { class: 'note warn' }, n)),
    h('div', { class: 'grid2' }, h('label', {}, 'Child', sSel), h('label', {}, 'Concept', cSel)),
    h('div', { class: 'row', style: 'margin-top:.5rem' }, h('label', {}, 'How did it go?', gSel)),
    o.mis.length ? h('div', { style: 'margin-top:.5rem' }, h('strong', {}, 'Possible misconception(s) in your wording: '),
      o.mis.map((m) => h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: m.keep, onchange: (e) => { m.keep = e.target.checked; } }), m.label))) : null,
    whyBox(r.why, 'Why these tags? (the evidence the rules used)', true),
    r.questions && r.questions.length ? h('div', {}, h('h3', { style: 'margin-top:.8rem' }, 'Questions you could ask the child now'),
      h('ol', {}, r.questions.map((q) => h('li', {}, q.text, h('div', { class: 'small muted' }, 'Why: ' + q.why))))) : null,
    h('hr'),
    h('label', { class: 'inline' }, chk, 'I have checked the wording and the tags above. (Dictated text is not a verbatim record until you confirm it.)'),
    h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'obs-save', onclick: guard(saveObs) }, 'Save observation'))));
}
async function saveObs() {
  const o = ui.obs;
  await api('POST', '/api/observations', { studentId: o.studentId, conceptId: o.conceptId || null, signal: o.signal, text: o.text, reviewed: o.reviewed, misconceptions: o.mis.filter((m) => m.keep) });
  toast('Observation saved to ' + studentName(o.studentId) + "'s picture");
  ui.pictureStudent = o.studentId; ui.obs = null;
  await refresh();
}
function recentObservations() {
  const list = [...S.observations].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 8);
  return h('div', { class: 'card' }, h('h3', {}, 'Recent observations'),
    list.length ? h('ul', { class: 'tl' }, list.map((o) => h('li', {}, h('strong', {}, studentName(o.studentId)), ' · ', fmtDate(o.createdAt), ' ', demoBadge(o.demo), ' ', h('span', { class: 'badge' }, conceptName(o.conceptId)), ' ', h('span', { class: 'badge' }, o.signal), h('div', {}, o.text)))) : h('p', { class: 'muted' }, 'None yet.'));
}

/* ------------------------------------------------------------------ 3. Oral check */
function overallPreview(done) {
  const latest = {};
  done.filter((d) => d.kind !== 'probe').forEach((d) => { latest[d.stepId] = d; });
  let n = 0, den = 0;
  for (const [sid, d] of Object.entries(latest)) { const w = (S.config.steps.find((s) => s.id === sid) || { weight: 1 }).weight; n += w * LEVEL_VALUE[d.level]; den += w; }
  return den ? Math.round((n / den) * 100) / 100 : null;
}
function renderOral() {
  if (!S.students.length) return mount('oral', h('div', { class: 'card' }, h('h2', {}, 'Oral check'), h('p', {}, 'Add students or load the demo class first (Class tab).')));
  const O = ui.oral || (ui.oral = {});
  if (!O.running) return renderOralSetup();
  renderOralRun();
}
function renderOralSetup() {
  const O = ui.oral;
  const stu = h('select', { id: 'oral-student' }, optionList(studentOptions(), O.studentId || S.students[0].id));
  const con = h('select', { id: 'oral-concept' }, optionList(conceptOptions(), O.conceptId || 'add_unlike'));
  const cfg = S.config;
  mount('oral', h('div', { class: 'card' },
    h('h2', {}, 'Oral check'),
    h('p', { class: 'muted' }, 'You ask the questions aloud; the app never speaks to the child. For each step it suggests a question, you enter the child\'s answer, it drafts an assessment with its evidence, and you correct and confirm it.'),
    h('div', { class: 'grid2' }, h('label', {}, 'Child', stu), h('label', {}, 'Concept', con)),
    h('p', { class: 'small muted' }, `Rubric: ${cfg.steps.filter((s) => s.enabled).map((s) => s.label).join(' → ')} · Marking: ${S.strictness[cfg.strictness].name} · Question variety: ${cfg.variety}. Change these in "Rubric & rules".`),
    h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'oral-start', onclick: guard(async () => {
      ui.oral = { running: true, studentId: stu.value, conceptId: con.value, done: [], skipped: [], shuffle: 0, current: null, draft: null, answer: '', level: '', note: '', reviewed: false, saved: null, finished: false };
      await loadSuggestion(); renderOral();
    }) }, 'Start oral check'))));
}
async function loadSuggestion() {
  const O = ui.oral;
  const r = await api('POST', '/api/oral/suggest', { studentId: O.studentId, conceptId: O.conceptId, done: O.done, skipped: O.skipped, shuffle: O.shuffle });
  if (r.done) { O.current = null; O.finished = true; } else { O.current = r; O.finished = false; }
  O.draft = null; O.answer = ''; O.level = ''; O.note = ''; O.reviewed = false;
}
function renderOralRun() {
  const O = ui.oral, cfg = S.config;
  const student = S.students.find((s) => s.id === O.studentId);
  const hist = historyPanel();
  const stepsBar = h('div', { class: 'steps-bar' }, cfg.steps.map((s) => {
    const done = O.done.some((d) => d.stepId === s.id && d.kind !== 'probe');
    const cur = O.current && O.current.stepId === s.id;
    return h('span', { class: 'pill' + (!s.enabled ? ' off' : done ? ' done' : cur ? ' current' : '') }, (done ? '✓ ' : '') + s.label);
  }));
  const main = [];
  if (O.saved) {
    main.push(savedPanel());
  } else if (O.finished || (!O.current)) {
    main.push(summaryPanel());
  } else {
    main.push(questionPanel());
    if (O.done.length) main.push(confirmedLog());
  }
  mount('oral',
    h('div', { class: 'card' }, h('h2', {}, `Oral check: ${student ? student.name : '?'} · ${conceptName(O.conceptId)}`), stepsBar,
      h('div', { class: 'actions', style: 'margin:0' }, h('button', { class: 'btn secondary small', onclick: () => { ui.oral = { studentId: O.studentId, conceptId: O.conceptId }; renderOral(); } }, 'Cancel / start over'))),
    h('div', { class: 'grid2' }, h('div', {}, main), hist));
}
function historyPanel() {
  const O = ui.oral;
  const obs = S.observations.filter((o) => o.studentId === O.studentId && o.conceptId === O.conceptId).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const checks = S.checks.filter((k) => k.studentId === O.studentId && k.conceptId === O.conceptId);
  return h('div', { class: 'card', id: 'history' }, h('h3', {}, 'What you already know about this child on this concept'),
    obs.length || checks.length ? h('ul', { class: 'tl' }, [
      ...obs.slice(0, 4).map((o) => h('li', {}, fmtDate(o.createdAt), ' ', demoBadge(o.demo), ' ', h('span', { class: 'badge' }, o.signal), h('div', {}, o.text))),
      ...checks.slice(-2).map((k) => h('li', {}, fmtDate(k.createdAt), ' ', demoBadge(k.demo), ' ', h('span', { class: 'badge' }, 'oral check'), ' overall ', pct(k.overall))),
    ]) : h('p', { class: 'muted' }, 'No earlier evidence: the app starts with the core question.'),
    h('p', { class: 'small muted' }, 'This history decides whether the first question is easy or core, and which misconceptions to watch for.'));
}
function questionPanel() {
  const O = ui.oral, c = O.current, cfg = S.config;
  const stepLabel = (cfg.steps.find((s) => s.id === c.stepId) || {}).label || c.stepId;
  const kindLabel = { step: 'Rubric step: ' + stepLabel, easier: 'Easier retry of: ' + stepLabel, probe: 'Follow-up probe (not scored)' }[c.kind];
  const ans = h('textarea', { id: 'oral-answer', class: 'big', placeholder: "Dictate (Wispr Flow) or type what the child said.", value: O.answer, 'aria-label': 'Child\'s answer' });
  ans.addEventListener('input', () => { O.answer = ans.value; O.draft = null; O.reviewed = false; document.getElementById('draft-box').replaceChildren(); });
  return h('div', {},
    h('div', { class: 'card q-card' },
      h('span', { class: 'badge' }, kindLabel),
      h('p', { class: 'q-text', id: 'oral-question' }, c.question.text),
      h('p', { class: 'small muted' }, 'Ask this yourself, in your own words if you like.'),
      whyBox(c.why, 'Why this question?', true),
      c.kind !== 'probe' ? h('div', { class: 'actions' }, h('button', { class: 'btn secondary small', id: 'oral-another', onclick: guard(async () => { O.skipped.push(c.question.id); O.shuffle++; await loadSuggestion(); renderOral(); }) }, 'Suggest a different question')) : null),
    h('div', { class: 'card' },
      voiceNote("the child's answer"),
      h('label', { for: 'oral-answer' }, "Child's answer (as you heard it, edit if the dictation is wrong)"), ans,
      h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'oral-draft', onclick: guard(draftAssessment) }, 'Draft assessment')),
      h('div', { id: 'draft-box' })));
}
async function draftAssessment() {
  const O = ui.oral, c = O.current;
  const d = await api('POST', '/api/oral/analyze', { conceptId: O.conceptId, stepId: c.stepId, questionId: c.question.id, answer: O.answer });
  if (d.error) throw new Error(d.error);
  O.draft = { ...d, mis: (d.misconceptions || []).map((m) => ({ ...m, keep: true })) };
  O.level = d.level || ''; O.reviewed = false;
  drawDraft();
}
function drawDraft() {
  const O = ui.oral, d = O.draft, c = O.current; if (!d) return;
  const box = document.getElementById('draft-box');
  const lv = h('div', { class: 'levels', role: 'radiogroup', 'aria-label': 'Level' }, LEVELS.map(([v, l]) => h('label', { class: O.level === v ? 'sel' : '' },
    h('input', { type: 'radio', name: 'lvl', value: v, checked: O.level === v, onchange: () => { O.level = v; drawDraft(); } }), l)));
  const note = h('input', { type: 'text', id: 'oral-note', placeholder: 'Optional note', value: O.note, maxLength: 400, 'aria-label': 'Your note', oninput: (e) => { O.note = e.target.value; } });
  box.replaceChildren(h('div', { style: 'margin-top:1rem' },
    h('h3', {}, 'Draft assessment ', h('span', { class: 'badge' }, 'prototype rules, not an AI model')),
    d.unsupported ? h('div', { class: 'note bad' }, d.flags[0]) : null,
    d.flags.filter((f) => !d.unsupported).map((f) => h('div', { class: 'note warn' }, f)),
    d.level ? h('p', {}, 'Draft level: ', h('span', { class: 'badge ' + d.level }, LEVEL_NAME[d.level]), ` (score ${pct(d.score)}, ${d.strictness} marking)`) : null,
    h('h4', {}, 'Evidence used'),
    h('ul', { class: 'ev' }, [
      ...d.matched.map((m) => h('li', { class: 'ok' }, m.label, ' ', h('span', { class: 'snip' }, m.snippet))),
      ...d.missing.map((m) => h('li', { class: 'miss' }, 'Not heard: ' + m)),
      ...d.mis.map((m) => h('li', { class: 'warn' }, h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: m.keep, onchange: (e) => { m.keep = e.target.checked; } }), h('span', {}, 'Possible misconception: ' + m.label + ' ', m.snippet ? h('span', { class: 'snip' }, m.snippet) : null)))),
    ]),
    whyBox(d.why, 'How the draft level was worked out'),
    h('h4', { style: 'margin-top:.8rem' }, 'Your assessment (you decide)'), lv,
    h('label', { style: 'margin-top:.6rem' }, 'Note', note),
    h('label', { class: 'inline', style: 'margin-top:.6rem' }, h('input', { type: 'checkbox', id: 'oral-reviewed', checked: O.reviewed, onchange: (e) => { O.reviewed = e.target.checked; } }), "I have checked the child's words and the level."),
    h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'oral-confirm', onclick: guard(confirmStep) }, c.kind === 'probe' ? 'Confirm follow-up' : 'Confirm this step'))));
}
async function confirmStep() {
  const O = ui.oral, c = O.current, d = O.draft;
  if (!O.reviewed) throw new Error('Please tick that you have checked the child\'s words and the level.');
  if (!O.level) throw new Error('Choose a level first.');
  const stepLabel = c.kind === 'probe' ? 'Follow-up probe' : (S.config.steps.find((s) => s.id === c.stepId) || {}).label;
  O.done.push({ stepId: c.stepId, stepLabel, kind: c.kind, questionId: c.question.id, question: c.question.text, answer: O.answer, level: O.level, draftLevel: d.level || null,
    evidence: d.matched.map((m) => ({ label: m.label, snippet: m.snippet })), misconceptions: d.mis.filter((m) => m.keep).map((m) => ({ id: m.id, label: m.label })), teacherNote: O.note });
  await loadSuggestion(); renderOral();
}
function confirmedLog() {
  return h('div', { class: 'card' }, h('h3', {}, 'Confirmed so far'), h('ul', { class: 'tl' }, ui.oral.done.map((d) => h('li', {}, h('strong', {}, d.stepLabel), ' ', h('span', { class: 'badge ' + d.level }, LEVEL_NAME[d.level]), d.draftLevel && d.draftLevel !== d.level ? h('span', { class: 'small muted' }, ` (draft was ${LEVEL_NAME[d.draftLevel]}; you changed it)`) : null, h('div', { class: 'small' }, '"' + d.answer + '"')))));
}
function summaryPanel() {
  const O = ui.oral;
  const scored = O.done.filter((d) => d.kind !== 'probe');
  const overall = overallPreview(O.done);
  const note = h('input', { type: 'text', id: 'oral-final-note', placeholder: 'Optional overall note', value: O.finalNote || '', maxLength: 500, 'aria-label': 'Overall note', oninput: (e) => { O.finalNote = e.target.value; } });
  return h('div', {},
    h('div', { class: 'card' }, h('h2', {}, O.finished ? 'All rubric steps covered' : 'Finish'),
      scored.length ? h('p', {}, 'Overall for this check: ', h('strong', {}, pct(overall)), h('span', { class: 'small muted' }, ' (weighted by your rubric: Secure = 100%, Developing = 55%, Not yet = 15%)')) : h('p', { class: 'muted' }, 'Confirm at least one rubric step to save.'),
      h('label', {}, 'Note', note),
      h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'oral-save', disabled: !scored.length, onclick: guard(saveCheck) }, 'Save oral check to student picture'))),
    O.done.length ? confirmedLog() : null);
}
async function saveCheck() {
  const O = ui.oral;
  const r = await api('POST', '/api/checks', { studentId: O.studentId, conceptId: O.conceptId, steps: O.done, note: O.finalNote || '' });
  O.saved = r; ui.pictureStudent = O.studentId; ui.pictureConcept = O.conceptId;
  S = await api('GET', '/api/state'); renderOral();
}
function savedPanel() {
  const O = ui.oral, p = O.saved.picture, last = p.trail[p.trail.length - 1];
  return h('div', { class: 'card' }, h('h2', {}, 'Saved'),
    h('div', { class: 'note ok', id: 'oral-saved' }, `${conceptName(O.conceptId)}: score moved ${pct(last.before)} → ${pct(last.after)} (${p.band}).`),
    h('p', { class: 'small muted' }, `Oral checks move a score by half the distance towards the check's result (${pct(last.value)}).`),
    h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'see-picture', onclick: () => showTab('picture') }, 'See the updated student picture'),
      h('button', { class: 'btn secondary', onclick: () => { ui.oral = { studentId: O.studentId }; renderOral(); } }, 'Another check')));
}

/* ------------------------------------------------------------------ 4. Student picture */
async function renderPicture() {
  if (!S.students.length) return mount('picture', h('div', { class: 'card' }, h('h2', {}, 'Student picture'), h('p', {}, 'Add students or load the demo class first (Class tab).')));
  if (!S.students.find((s) => s.id === ui.pictureStudent)) ui.pictureStudent = S.students[0].id;
  const sel = h('select', { id: 'pic-student', 'aria-label': 'Child', onchange: (e) => { ui.pictureStudent = e.target.value; ui.pictureConcept = ''; renderPicture(); } }, optionList(studentOptions(), ui.pictureStudent));
  const P = await api('GET', '/api/students/' + ui.pictureStudent + '/picture');
  const ins = await api('GET', '/api/insights');
  const assessed = P.concepts.filter((c) => c.score !== null);
  const focus = P.concepts.find((c) => c.conceptId === ui.pictureConcept);
  mount('picture',
    h('div', { class: 'card' }, h('h2', {}, 'Student picture'), h('label', {}, 'Child', sel)),
    h('div', { class: 'card' }, h('h3', {}, `${P.student.name}: concept scores `, demoBadge(P.student.demo)),
      h('p', { class: 'small muted' }, 'Scores start at 50% (no evidence). Each observation or oral check nudges the score; click a concept to see every piece of evidence behind it.'),
      h('div', { class: 'grid3' }, P.concepts.map((c) => h('div', { class: 'card concept-card' + (focus && focus.conceptId === c.conceptId ? ' sel' : ''), style: 'margin:0', tabindex: 0, role: 'button', 'data-concept': c.conceptId,
        onclick: () => { ui.pictureConcept = c.conceptId; renderPicture(); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ui.pictureConcept = c.conceptId; renderPicture(); } } },
        h('h4', {}, c.name), bar(c.score), h('div', {}, h('strong', {}, pct(c.score)), ' ', h('span', { class: 'badge ' + bandClass(c.band) }, c.band)), h('div', { class: 'small muted' }, plural(c.evidenceCount, 'piece') + ' of evidence'))))),
    focus ? trailCard(focus) : null,
    h('div', { class: 'card' }, h('h3', {}, 'Next question to ask ' + P.student.name),
      P.next ? h('div', {}, h('p', { class: 'q-text', id: 'next-q' }, P.next.question), h('p', { class: 'small muted' }, 'Concept: ' + P.next.conceptName), whyBox(P.next.why, 'Why this question?', true))
        : h('p', { class: 'muted' }, 'No evidence yet, so there is nothing to base a suggestion on. Save an observation or run an oral check first.')),
    h('div', { class: 'card' }, h('h3', {}, 'Timeline'), P.timeline.length ? h('ul', { class: 'tl' }, P.timeline.map((t) => h('li', {}, fmtDate(t.at), ' ', demoBadge(t.demo), ' ', h('span', { class: 'badge' }, t.kind === 'oral' ? 'Oral check' : 'Observation'), ' ', h('span', { class: 'badge' }, conceptName(t.conceptId)), ' ',
      t.kind === 'observation' ? [h('span', { class: 'badge' }, t.signal), h('div', {}, t.text)] : [h('span', { class: 'badge' }, 'overall ' + pct(t.overall)), h('ul', {}, t.steps.map((s) => h('li', { class: 'small' }, `${s.stepLabel || s.stepId}: `, s.level ? LEVEL_NAME[s.level] : '–', s.answer ? ` - "${s.answer}"` : '')))]))) : h('p', { class: 'muted' }, 'No evidence yet.')),
    insightCards(ins));
}
function trailCard(c) {
  return h('div', { class: 'card', id: 'trail-card' }, h('h3', {}, `Why is "${c.name}" ${pct(c.score)}?`),
    c.trail.length ? [h('p', { class: 'small muted' }, 'Starts at 50%. Each line below moved the score. Oral checks weigh 50%, observations 25%.'),
      c.trail.map((t) => { const d = Math.round((t.after - t.before) * 100); return h('div', { class: 'trail' },
        h('div', {}, fmtDate(t.at), ' ', demoBadge(t.demo), ' ', h('span', { class: 'badge' }, t.kind === 'oral' ? 'Oral check' : 'Observation'), ' ', pct(t.before), ' → ', h('span', { class: 'delta ' + (d >= 0 ? 'up' : 'down') }, pct(t.after), ` (${d >= 0 ? '+' : ''}${d})`)),
        h('div', { class: 'small' }, t.summary),
        t.kind === 'oral' ? h('details', {}, h('summary', {}, 'Answers and evidence'), h('ul', {}, t.ref.steps.map((s) => h('li', {}, h('strong', {}, s.stepLabel || s.stepId), ' → ', s.level ? LEVEL_NAME[s.level] : '–', s.question ? h('div', { class: 'small' }, 'Q: ' + s.question) : null, s.answer ? h('div', { class: 'small' }, 'A: "' + s.answer + '"') : null, (s.evidence || []).map((e) => h('div', { class: 'small' }, '✓ ' + e.label)), (s.misconceptions || []).map((m) => h('div', { class: 'small' }, '⚠ ' + m.label)))))) : null); })]
      : h('p', { class: 'muted' }, 'No evidence for this concept yet.'));
}

/* ------------------------------------------------------------------ 5. Rubric & rules */
async function renderRubric() {
  if (!KB) KB = (await api('GET', '/api/kb')).concepts;
  const cfg = JSON.parse(JSON.stringify(S.config));
  const rows = cfg.steps.map((s, i) => h('tr', {},
    h('td', {}, h('input', { type: 'checkbox', checked: s.enabled, 'aria-label': 'Use step ' + s.label, onchange: (e) => { s.enabled = e.target.checked; } })),
    h('td', {}, h('input', { type: 'text', value: s.label, maxLength: 60, 'aria-label': 'Step name', oninput: (e) => { s.label = e.target.value; } }), h('div', { class: 'small muted' }, s.hint)),
    h('td', {}, h('input', { type: 'number', min: 0.5, max: 5, step: 0.5, value: s.weight, 'aria-label': 'Weight', oninput: (e) => { s.weight = Number(e.target.value); } })),
    h('td', {}, h('button', { class: 'btn small secondary', disabled: i === 0, 'aria-label': 'Move up', onclick: () => { cfg.steps.splice(i - 1, 0, cfg.steps.splice(i, 1)[0]); saveCfg(cfg); } }, '↑'), ' ',
      h('button', { class: 'btn small secondary', disabled: i === cfg.steps.length - 1, 'aria-label': 'Move down', onclick: () => { cfg.steps.splice(i + 1, 0, cfg.steps.splice(i, 1)[0]); saveCfg(cfg); } }, '↓'))));
  const radio = (name, val, cur, label, desc, set) => h('label', { class: 'inline' }, h('input', { type: 'radio', name, value: val, checked: cur === val, onchange: () => set(val) }), h('span', {}, h('strong', {}, label), h('div', { class: 'small muted' }, desc)));
  mount('rubric',
    h('div', { class: 'card' }, h('h2', {}, 'What is prototype logic and what is real?'),
      h('ul', {}, h('li', {}, h('strong', {}, 'Real: '), 'the notebook itself: students, observations, oral checks, evidence trail, score arithmetic, rubric controls, saving to a file.'),
        h('li', {}, h('strong', {}, 'Prototype logic (rules, not an AI model): '), 'tagging, question choice and answer assessment use the keyword and pattern rules in the knowledge base below. They can be fooled by unusual wording, which is why you review everything.'),
        h('li', {}, h('strong', {}, 'Not in this app: '), 'speech recognition. Voice comes from Wispr Flow dictating into the text boxes, outside this app.'),
        h('li', {}, h('strong', {}, 'Coverage: '), 'English (and a few Roman-script Hinglish words) for a Class 5 fractions unit only. Other languages, scripts or topics are flagged rather than guessed.'))),
    h('div', { class: 'card' }, h('h2', {}, 'Rubric steps'),
      h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Use', 'Step', 'Weight', 'Order'].map((x) => h('th', {}, x)))), h('tbody', {}, rows))),
      h('div', { class: 'grid2', style: 'margin-top:1rem' },
        h('div', {}, h('h3', {}, 'Strictness of marking'), h('p', { class: 'small muted' }, 'How much of the expected answer must be heard for each level. Does not change which questions are asked.'),
          [1, 2, 3].map((n) => radio('strict', n, cfg.strictness, S.strictness[n].name, `Secure at ${Math.round(S.strictness[n].secure * 100)}%+, Developing at ${Math.round(S.strictness[n].developing * 100)}%+`, (v) => { cfg.strictness = v; }))),
        h('div', {}, h('h3', {}, 'Variety of questions'), h('p', { class: 'small muted' }, 'How many different questions the app rotates through per step. Does not change marking.'),
          [[1, 'Same question each time'], [2, 'Some variety'], [3, 'High variety']].map(([n, l]) => radio('variety', n, cfg.variety, l, `Picks from the first ${n} unused question(s) of the step.`, (v) => { cfg.variety = v; })))),
      h('div', { class: 'actions' }, h('button', { class: 'btn', id: 'save-rubric', onclick: () => saveCfg(cfg, true) }, 'Save rubric settings'))),
    h('div', { class: 'card' }, h('h2', {}, 'Knowledge base you can inspect'),
      h('p', { class: 'muted small' }, 'Everything the prototype "knows", exactly as the rules read it. Patterns are regular expressions matched against the normalised text (dictated forms like "one half" or "1 by 2" are turned into "1/2" first).'),
      KB.map((c) => h('details', {}, h('summary', {}, c.name),
        h('p', { class: 'small' }, h('strong', {}, 'Tagging words: '), c.aliases.map((a) => h('code', {}, a)).flatMap((x) => [x, ' ']), c.weakAliases.length ? [' weak: ', c.weakAliases.map((a) => h('code', {}, a)).flatMap((x) => [x, ' '])] : null),
        Object.entries(c.steps).map(([sid, s]) => h('div', {}, h('h4', {}, sid),
          h('ul', {}, s.questions.map((q) => h('li', {}, h('span', { class: 'badge' }, q.level), ' ', q.text,
            (q.ideas.length ? q.ideas : s.defaultIdeas).map((i) => h('div', { class: 'small' }, `look for (×${i.weight}): ${i.label} `, h('code', {}, i.pattern))),
            q.wrong.map((w) => h('div', { class: 'small' }, 'wrong-answer pattern: ' + w.id + ' ', h('code', {}, w.pattern)))))))),
        h('h4', {}, 'Misconceptions'),
        h('ul', {}, c.misconceptions.map((m) => h('li', {}, h('strong', {}, m.label), h('div', { class: 'small' }, 'Pattern: ', h('code', {}, m.pattern)), h('div', { class: 'small' }, m.probe), h('div', { class: 'small' }, 'Reteach: ' + m.reteach))))))));
}
async function saveCfg(cfg, notify) {
  try { await api('PUT', '/api/config', cfg); S = await api('GET', '/api/state'); renderRubric(); if (notify) toast('Rubric saved'); } catch (e) { toast(e.message, true); }
}

/* ------------------------------------------------------------------ start */
if (location.protocol === 'file:') {
  document.querySelector('main').prepend(h('div', { class: 'note bad', id: 'server-help' }, h('strong', {}, 'This page was opened as a file. '), SERVER_HELP));
}
refresh().catch((e) => { toast(e.message, true); if (!document.getElementById('server-help')) document.querySelector('main').prepend(h('div', { class: 'note bad', id: 'server-help' }, e.message)); });
