'use strict';
/*
 * ClassEcho (working title) - zero-dependency Node server.
 * Serves the static UI from /public and a small JSON API under /api.
 * There is NO speech code here: voice arrives as ordinary typed text (dictated with Wispr Flow outside the app).
 * No API keys are read or needed.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const { concepts, byId, DEFAULT_STEPS, inspectable } = require('./engine/kb');
const { tagObservation, analyzeAnswer, suggestNext, STRICTNESS } = require('./engine/analyze');
const { studentPicture, insights, overallFromSteps, conceptPicture, LEVEL_LABEL } = require('./engine/scoring');
const { demoRows } = require('./demo');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
const MAX_BODY = 200 * 1024;

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new HttpError(413, 'Request too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new HttpError(400, 'Invalid JSON')); } });
    req.on('error', reject);
  });
}

const str = (v, max = 2000) => String(v == null ? '' : v).slice(0, max);
const send = (res, code, obj) => { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); };

function conceptList() {
  return concepts.map((c) => ({ id: c.id, name: c.name }));
}

function sanitizeConfig(inp, cur) {
  const out = { steps: cur.steps.map((s) => ({ ...s })), strictness: cur.strictness, variety: cur.variety };
  if (Array.isArray(inp.steps)) {
    const known = new Map(DEFAULT_STEPS.map((s) => [s.id, s]));
    const next = [];
    for (const s of inp.steps) {
      const d = known.get(s.id); if (!d || next.find((x) => x.id === s.id)) continue;
      next.push({ ...d, label: str(s.label || d.label, 60), hint: str(s.hint || d.hint, 200), enabled: s.enabled !== false, weight: Math.min(5, Math.max(0.5, Number(s.weight) || d.weight)) });
    }
    if (next.length) out.steps = next;
  }
  if (inp.strictness !== undefined) out.strictness = [1, 2, 3].includes(Number(inp.strictness)) ? Number(inp.strictness) : 2;
  if (inp.variety !== undefined) out.variety = Math.min(3, Math.max(1, Math.round(Number(inp.variety)) || 1));
  return out;
}

const routes = {
  'GET /api/state': () => {
    const db = store.load();
    return { students: db.students, observations: db.observations, checks: db.checks, config: db.config, concepts: conceptList(), strictness: STRICTNESS };
  },
  'GET /api/kb': () => ({ concepts: concepts.map(inspectable) }),
  'GET /api/insights': () => insights(store.load()),

  'POST /api/class/demo': () => {
    const db = store.load();
    if (db.students.some((s) => s.demo)) return { loaded: false, message: 'Demo class is already loaded.' };
    const rows = demoRows(store.uid);
    db.students.push(...rows.students); db.observations.push(...rows.observations); db.checks.push(...rows.checks);
    store.save();
    return { loaded: true, students: rows.students.length };
  },
  'POST /api/reset': () => { store.reset(); return { ok: true }; },
  'POST /api/students': ({ body }) => {
    const db = store.load();
    const name = str(body.name, 60).trim();
    if (!name) throw new HttpError(400, 'Please enter the child\'s name (fictional names only in this prototype demo).');
    const s = { id: store.uid('stu'), name, cls: str(body.cls, 30).trim() || '5', subject: str(body.subject, 30).trim() || 'Maths', demo: false };
    db.students.push(s); store.save();
    return s;
  },
  'DELETE /api/students/:id': ({ params }) => {
    const db = store.load();
    db.students = db.students.filter((s) => s.id !== params.id);
    db.observations = db.observations.filter((o) => o.studentId !== params.id);
    db.checks = db.checks.filter((k) => k.studentId !== params.id);
    store.save();
    return { ok: true };
  },

  'POST /api/observe/analyze': ({ body }) => tagObservation(str(body.text, 4000), store.load().students),
  'POST /api/observations': ({ body }) => {
    const db = store.load();
    if (body.reviewed !== true) throw new HttpError(400, 'Please confirm you have reviewed the wording before saving.');
    const text = str(body.text, 4000).trim();
    if (!text) throw new HttpError(400, 'The observation text is empty.');
    if (!db.students.find((s) => s.id === body.studentId)) throw new HttpError(400, 'Choose which child this observation is about.');
    if (body.conceptId && !byId[body.conceptId]) throw new HttpError(400, 'Unknown concept.');
    const signal = ['succeeded', 'struggled', 'mixed', 'unclear'].includes(body.signal) ? body.signal : 'unclear';
    const mis = Array.isArray(body.misconceptions) ? body.misconceptions.filter((m) => m && typeof m.id === 'string').map((m) => ({ id: m.id })) : [];
    const o = { id: store.uid('obs'), studentId: body.studentId, conceptId: body.conceptId || null, signal, text, misconceptions: mis, reviewed: true, demo: false, createdAt: new Date().toISOString() };
    db.observations.push(o); store.save();
    return o;
  },
  'DELETE /api/observations/:id': ({ params }) => { const db = store.load(); db.observations = db.observations.filter((o) => o.id !== params.id); store.save(); return { ok: true }; },

  'POST /api/oral/suggest': ({ body }) => {
    const db = store.load();
    const concept = byId[body.conceptId];
    if (!concept) throw new HttpError(400, 'Unknown concept. This prototype only covers the Class 5 fractions concepts in the Rubric tab.');
    const pic = conceptPicture(db, body.studentId, body.conceptId);
    const session = { studentId: str(body.studentId, 80), conceptId: body.conceptId, history: { score: pic.score, misconceptions: pic.misconceptions }, done: Array.isArray(body.done) ? body.done : [], skipped: Array.isArray(body.skipped) ? body.skipped : [], shuffle: Number(body.shuffle) || 0 };
    return suggestNext(session, db.config);
  },
  'POST /api/oral/analyze': ({ body }) => {
    const db = store.load();
    if (String(body.questionId || '').startsWith('probe:')) {
      // Probes use the step's default ideas for evidence, but are never scored into the overall.
      return analyzeAnswer({ conceptId: body.conceptId, stepId: body.stepId, questionId: null, answer: str(body.answer, 4000), strictness: db.config.strictness });
    }
    return analyzeAnswer({ conceptId: body.conceptId, stepId: body.stepId, questionId: body.questionId, answer: str(body.answer, 4000), strictness: db.config.strictness });
  },
  'POST /api/checks': ({ body }) => {
    const db = store.load();
    if (!db.students.find((s) => s.id === body.studentId)) throw new HttpError(400, 'Unknown student.');
    if (!byId[body.conceptId]) throw new HttpError(400, 'Unknown concept.');
    if (!Array.isArray(body.steps) || !body.steps.length) throw new HttpError(400, 'Confirm at least one step before saving the oral check.');
    const steps = body.steps.slice(0, 20).map((s) => ({
      stepId: str(s.stepId, 30), stepLabel: str(s.stepLabel, 60), kind: ['step', 'probe', 'easier'].includes(s.kind) ? s.kind : 'step',
      questionId: str(s.questionId, 80), question: str(s.question, 600), answer: str(s.answer, 4000),
      level: ['secure', 'developing', 'notyet'].includes(s.level) ? s.level : null,
      draftLevel: ['secure', 'developing', 'notyet', null].includes(s.draftLevel) ? s.draftLevel : null,
      evidence: Array.isArray(s.evidence) ? s.evidence.slice(0, 10).map((e) => ({ label: str(e.label, 200), snippet: str(e.snippet, 300) })) : [],
      misconceptions: Array.isArray(s.misconceptions) ? s.misconceptions.slice(0, 5).map((m) => ({ id: str(m.id, 60), label: str(m.label, 200) })) : [],
      teacherNote: str(s.teacherNote, 500),
    }));
    if (steps.some((s) => s.kind !== 'probe' && !s.level)) throw new HttpError(400, 'Every step needs a level you have confirmed (Secure / Developing / Not yet).');
    const overall = overallFromSteps(steps, db.config.steps);
    if (overall === null) throw new HttpError(400, 'Confirm at least one rubric step (not only a probe).');
    const c = { id: store.uid('chk'), studentId: body.studentId, conceptId: body.conceptId, steps, overall, note: str(body.note, 1000), demo: false, createdAt: new Date().toISOString() };
    db.checks.push(c); store.save();
    return { check: c, picture: conceptPicture(db, c.studentId, c.conceptId), levelLabels: LEVEL_LABEL };
  },
  'GET /api/students/:id/picture': ({ params }) => {
    const p = studentPicture(store.load(), params.id);
    if (!p) throw new HttpError(404, 'Student not found');
    return p;
  },
  'PUT /api/config': ({ body }) => {
    const db = store.load();
    db.config = sanitizeConfig(body, db.config); store.save();
    return db.config;
  },
};

function matchRoute(method, urlPath) {
  for (const key of Object.keys(routes)) {
    const [m, pattern] = key.split(' ');
    if (m !== method) continue;
    const pp = pattern.split('/'), up = urlPath.split('/');
    if (pp.length !== up.length) continue;
    const params = {};
    if (pp.every((seg, i) => (seg.startsWith(':') ? (params[seg.slice(1)] = decodeURIComponent(up[i]), true) : seg === up[i]))) return { fn: routes[key], params };
  }
  return null;
}

function serveStatic(req, res, urlPath) {
  const rel = urlPath === '/' ? '/index.html' : urlPath;
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep) && file !== PUBLIC) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) {
      const m = matchRoute(req.method, url.pathname);
      if (!m) return send(res, 404, { error: 'Unknown API route' });
      const body = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : {};
      return send(res, 200, m.fn({ body, params: m.params, query: url.searchParams }));
    }
    if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
    serveStatic(req, res, decodeURIComponent(url.pathname));
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.code, { error: e.message });
    console.error(e);
    send(res, 500, { error: 'Something went wrong on the server.' });
  }
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => console.log(`ClassEcho (working title) running on http://localhost:${PORT}`));
}
module.exports = { server };
