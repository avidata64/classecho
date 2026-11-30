'use strict';
/* Tiny JSON-file store. One file, written atomically. No database server needed. */
const fs = require('fs');
const path = require('path');
const { DEFAULT_STEPS } = require('./engine/kb');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');

const fresh = () => ({
  students: [], observations: [], checks: [],
  config: { steps: DEFAULT_STEPS.map((s) => ({ ...s })), strictness: 2, variety: 2 },
});

let db = null;

function load() {
  if (db) return db;
  try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { db = fresh(); }
  const f = fresh();
  for (const k of Object.keys(f)) if (!(k in db)) db[k] = f[k];
  return db;
}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

function reset() { db = fresh(); save(); return db; }

let n = 0;
const uid = (p) => `${p}_${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

module.exports = { load, save, reset, uid, FILE };
