'use strict';
/*
 * Concept scores are a simple, inspectable running average (an exponential moving average):
 *   start at 0.50 ("no evidence yet"), then for each piece of evidence in time order
 *   new = old + weight × (evidence value − old)
 * Oral checks weigh 0.50, observations 0.25. Observations that are "unclear" do not move the score.
 * Every step is stored in a trail so the teacher can see WHY the score moved.
 */
const { concepts, byId } = require('./kb');
const { suggestNext } = require('./analyze');

const START = 0.5;
const W = { oral: 0.5, observation: 0.25 };
const OBS_VALUE = { succeeded: 0.8, struggled: 0.3, mixed: 0.5 };
const LEVEL_VALUE = { secure: 1, developing: 0.55, notyet: 0.15 };
const LEVEL_LABEL = { secure: 'Secure', developing: 'Developing', notyet: 'Not yet' };

const bandOf = (s) => (s === null || s === undefined ? 'No evidence' : s >= 0.75 ? 'Secure' : s >= 0.45 ? 'Developing' : 'Needs support');
const r2 = (x) => Math.round(x * 100) / 100;

function overallFromSteps(steps, configSteps) {
  // Latest non-probe entry per step; weights come from the rubric.
  const latest = {};
  for (const s of steps) if (s.kind !== 'probe' && s.level) latest[s.stepId] = s;
  let num = 0, den = 0;
  for (const [sid, s] of Object.entries(latest)) {
    const w = (configSteps.find((c) => c.id === sid) || { weight: 1 }).weight;
    num += w * LEVEL_VALUE[s.level]; den += w;
  }
  return den ? r2(num / den) : null;
}

function evidenceFor(db, studentId, conceptId) {
  const items = [];
  for (const o of db.observations) if (o.studentId === studentId && o.conceptId === conceptId && OBS_VALUE[o.signal] !== undefined) items.push({ kind: 'observation', at: o.createdAt, id: o.id, value: OBS_VALUE[o.signal], ref: o });
  for (const k of db.checks) if (k.studentId === studentId && k.conceptId === conceptId && typeof k.overall === 'number') items.push({ kind: 'oral', at: k.createdAt, id: k.id, value: k.overall, ref: k });
  return items.sort((a, b) => (a.at < b.at ? -1 : 1));
}

function conceptPicture(db, studentId, conceptId) {
  const ev = evidenceFor(db, studentId, conceptId);
  let score = START;
  const trail = [];
  const miscSeen = new Set();
  for (const e of ev) {
    const before = score;
    score = score + W[e.kind] * (e.value - score);
    let summary;
    if (e.kind === 'observation') summary = `Observation (${e.ref.signal}): "${e.ref.text}"`;
    else {
      summary = 'Oral check: ' + e.ref.steps.filter((s) => s.kind !== 'probe').map((s) => `${s.stepLabel || s.stepId} → ${LEVEL_LABEL[s.level] || '-'}`).join(', ');
      for (const s of e.ref.steps) for (const m of s.misconceptions || []) miscSeen.add(m.id);
    }
    trail.push({ kind: e.kind, id: e.id, at: e.at, demo: !!e.ref.demo, value: r2(e.value), before: r2(before), after: r2(score), weight: W[e.kind], summary, ref: e.ref });
  }
  for (const o of db.observations) if (o.studentId === studentId && o.conceptId === conceptId) for (const m of o.misconceptions || []) miscSeen.add(m.id || m);
  return { conceptId, name: byId[conceptId].name, score: ev.length ? r2(score) : null, band: bandOf(ev.length ? score : null), evidenceCount: ev.length, trail, misconceptions: [...miscSeen] };
}

function studentPicture(db, studentId) {
  const student = db.students.find((s) => s.id === studentId);
  if (!student) return null;
  const concs = concepts.map((c) => conceptPicture(db, studentId, c.id));
  const timeline = [
    ...db.observations.filter((o) => o.studentId === studentId).map((o) => ({ kind: 'observation', at: o.createdAt, id: o.id, conceptId: o.conceptId, demo: !!o.demo, text: o.text, signal: o.signal })),
    ...db.checks.filter((k) => k.studentId === studentId).map((k) => ({ kind: 'oral', at: k.createdAt, id: k.id, conceptId: k.conceptId, demo: !!k.demo, overall: k.overall, steps: k.steps, note: k.note })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));
  const assessed = concs.filter((c) => c.score !== null).sort((a, b) => a.score - b.score);
  let next = null;
  if (assessed.length) {
    const weakest = assessed[0];
    const s = suggestNext({ studentId, conceptId: weakest.conceptId, history: { score: weakest.score, misconceptions: weakest.misconceptions }, done: [], skipped: [], shuffle: 0 }, db.config);
    const probe = weakest.misconceptions.length ? byId[weakest.conceptId].misconceptions.find((m) => m.id === weakest.misconceptions[0]) : null;
    next = {
      conceptId: weakest.conceptId, conceptName: weakest.name,
      question: probe && probe.probe ? probe.probe : s.question && s.question.text,
      why: [`Lowest score for ${student.name}: "${weakest.name}" at ${Math.round(weakest.score * 100)}% (${weakest.band}).`, ...(probe ? [`Evidence of the misconception "${probe.label}" is in the trail, so the suggestion probes it.`] : [])],
    };
  }
  return { student, concepts: concs, timeline, next };
}

function insights(db) {
  const rows = db.students.map((s) => ({ s, pics: concepts.map((c) => conceptPicture(db, s.id, c.id)) }));
  const groups = [], reteach = [];
  for (const c of concepts) {
    const have = rows.map((r) => ({ s: r.s, p: r.pics.find((p) => p.conceptId === c.id) })).filter((x) => x.p.score !== null);
    const low = have.filter((x) => x.p.score < 0.5);
    if (low.length >= 2) {
      const mis = {};
      for (const x of low) for (const m of x.p.misconceptions) mis[m] = (mis[m] || 0) + 1;
      const top = Object.entries(mis).sort((a, b) => b[1] - a[1])[0];
      const m = top && c.misconceptions.find((m) => m.id === top[0]);
      groups.push({ conceptId: c.id, concept: c.name, students: low.map((x) => ({ id: x.s.id, name: x.s.name, score: x.p.score })), why: `${low.length} children have a score below 50% on this concept (${low.map((x) => `${x.s.name} ${Math.round(x.p.score * 100)}%`).join(', ')}).`, shared: m ? m.label : null, practice: m ? m.reteach : 'Short small-group practice using the concept\'s easier questions.' });
    }
    if (have.length >= 2) {
      const mean = have.reduce((a, x) => a + x.p.score, 0) / have.length;
      reteach.push({ conceptId: c.id, concept: c.name, mean: r2(mean), lowCount: low.length, evidenced: have.length });
    }
  }
  reteach.sort((a, b) => b.lowCount - a.lowCount || a.mean - b.mean);
  const top = reteach[0] && reteach[0].lowCount >= 2 ? reteach[0] : null;
  return { groups, reteach: top ? { ...top, why: `${top.lowCount} of ${top.evidenced} children with evidence are below 50% (class average ${Math.round(top.mean * 100)}%). It is the concept with the most children needing support.` } : null };
}

module.exports = { conceptPicture, studentPicture, insights, overallFromSteps, bandOf, LEVEL_VALUE, LEVEL_LABEL, START, W, OBS_VALUE };
