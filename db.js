'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'jitek.db');
const DEFAULT_FILE = path.join(DATA_DIR, 'content.default.json');
const LEGACY_CONTENT_FILE = path.join(DATA_DIR, 'content.json');
const LEGACY_MSG_FILE = path.join(DATA_DIR, 'messages.json');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const readJSON = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};

const DEFAULTS = readJSON(DEFAULT_FILE, {});
const SECTION_KEYS = Object.keys(DEFAULTS);

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;

  CREATE TABLE IF NOT EXISTS sections (
    key        TEXT PRIMARY KEY,
    data       TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS messages (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL,
    phone      TEXT NOT NULL DEFAULT '',
    message    TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages (created_at DESC);
`);

const stmtUpsertSection = db.prepare(
  `INSERT INTO sections (key, data, updated_at)
   VALUES (?, ?, datetime('now'))
   ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`
);
const stmtAllSections = db.prepare('SELECT key, data FROM sections');
const stmtCountSections = db.prepare('SELECT COUNT(*) AS n FROM sections');
const stmtInsertMsg = db.prepare(
  'INSERT INTO messages (id, name, email, phone, message, created_at) VALUES (?, ?, ?, ?, ?, ?)'
);
const stmtListMsg = db.prepare(
  'SELECT id, created_at AS date, name, email, phone, message FROM messages ORDER BY created_at DESC LIMIT 1000'
);
const stmtDeleteMsg = db.prepare('DELETE FROM messages WHERE id = ?');
const stmtTrimMsg = db.prepare(
  'DELETE FROM messages WHERE id NOT IN (SELECT id FROM messages ORDER BY created_at DESC LIMIT 1000)'
);
const stmtCountMsg = db.prepare('SELECT COUNT(*) AS n FROM messages');

function seedIfEmpty() {
  if (stmtCountSections.get().n === 0) {
    const initial = fs.existsSync(LEGACY_CONTENT_FILE)
      ? readJSON(LEGACY_CONTENT_FILE, DEFAULTS)
      : DEFAULTS;
    db.exec('BEGIN');
    try {
      for (const key of SECTION_KEYS) {
        const value = key in initial ? initial[key] : DEFAULTS[key];
        stmtUpsertSection.run(key, JSON.stringify(value));
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  if (stmtCountMsg.get().n === 0 && fs.existsSync(LEGACY_MSG_FILE)) {
    const legacy = readJSON(LEGACY_MSG_FILE, []);
    if (Array.isArray(legacy) && legacy.length > 0) {
      db.exec('BEGIN');
      try {
        for (const m of legacy.slice(0, 1000)) {
          if (!m || !m.id || !m.name || !m.email || !m.message) continue;
          stmtInsertMsg.run(
            String(m.id),
            String(m.name),
            String(m.email),
            String(m.phone || ''),
            String(m.message),
            String(m.date || new Date().toISOString())
          );
        }
        db.exec('COMMIT');
      } catch {
        db.exec('ROLLBACK');
      }
    }
  }
}

seedIfEmpty();

let contentCache = null;

function getContent() {
  if (contentCache) return contentCache;
  const result = structuredClone(DEFAULTS);
  for (const row of stmtAllSections.all()) {
    try {
      result[row.key] = JSON.parse(row.data);
    } catch {
      // Keep default section if stored JSON is invalid
    }
  }
  contentCache = result;
  return contentCache;
}

function saveContent(content) {
  db.exec('BEGIN');
  try {
    for (const key of SECTION_KEYS) {
      stmtUpsertSection.run(key, JSON.stringify(content[key]));
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  contentCache = null;
  return getContent();
}

function addMessage(msg) {
  stmtInsertMsg.run(msg.id, msg.name, msg.email, msg.phone, msg.message, msg.date);
  stmtTrimMsg.run();
}

function listMessages() {
  return stmtListMsg.all();
}

function deleteMessage(id) {
  stmtDeleteMsg.run(id);
}

module.exports = {
  DB_PATH,
  DEFAULTS,
  SECTION_KEYS,
  getContent,
  saveContent,
  addMessage,
  listMessages,
  deleteMessage
};
