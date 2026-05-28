import Database, { type Database as DbType } from 'better-sqlite3';
import { nanoid } from 'nanoid';

let _db: DbType | null = null;

export function getDb(): DbType {
  if (_db) return _db;
  const dbPath = process.env.DB_PATH ?? './db/token-zhongzhuan.db';
  _db = new Database(dbPath);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  migrate(_db);
  return _db;
}

function migrate(db: DbType) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      api_key     TEXT UNIQUE NOT NULL,
      balance     INTEGER NOT NULL DEFAULT 500,
      rpm         INTEGER NOT NULL DEFAULT 60,
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL,
      is_active   INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS api_keys (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      name        TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      last_used_at INTEGER,
      is_active   INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS usage_logs (
      id                  TEXT PRIMARY KEY,
      user_id             TEXT NOT NULL,
      api_key_id          TEXT NOT NULL,
      model               TEXT NOT NULL,
      provider            TEXT NOT NULL,
      prompt_tokens       INTEGER NOT NULL,
      completion_tokens   INTEGER NOT NULL,
      total_tokens        INTEGER NOT NULL,
      cost_cents          INTEGER NOT NULL,
      latency_ms          INTEGER NOT NULL,
      status_code         INTEGER NOT NULL,
      created_at          INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_api_key ON users(api_key);
    CREATE INDEX IF NOT EXISTS idx_api_keys_user   ON api_keys(user_id);
    CREATE INDEX IF NOT EXISTS idx_logs_user       ON usage_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_logs_created     ON usage_logs(created_at);
  `);
}

export interface DbUser { id: string; api_key: string; balance: number; rpm: number; created_at: number; updated_at: number; is_active: number; }
export interface DbApiKey { id: string; user_id: string; name: string; created_at: number; last_used_at: number | null; is_active: number; }
export interface DbUsageLog { id: string; user_id: string; api_key_id: string; model: string; provider: string; prompt_tokens: number; completion_tokens: number; total_tokens: number; cost_cents: number; latency_ms: number; status_code: number; created_at: number; }

export function getUserByApiKey(apiKey: string) {
  return getDb().prepare('SELECT * FROM users WHERE api_key = ? AND is_active = 1').get(apiKey) as DbUser | null;
}

export function getUserById(id: string) {
  return getDb().prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(id) as DbUser | null;
}

export function createUser(balanceCents = 500) {
  const db = getDb();
  const id = nanoid();
  const apiKey = 'tz_' + nanoid(24);
  const now = Date.now();
  db.prepare(`INSERT INTO users (id, api_key, balance, rpm, created_at, updated_at, is_active) VALUES (?, ?, ?, 60, ?, ?, 1)`).run(id, apiKey, balanceCents, now, now);
  return { id, apiKey, balance: balanceCents, rpm: 60, createdAt: now, updatedAt: now, isActive: true };
}

export function deductBalance(userId: string, cents: number): boolean {
  const r = getDb().prepare('UPDATE users SET balance = balance - ?, updated_at = ? WHERE id = ? AND is_active = 1 AND balance >= ?').run(cents, Date.now(), userId, cents);
  return r.changes > 0;
}

export function addBalance(userId: string, cents: number) {
  getDb().prepare('UPDATE users SET balance = balance + ?, updated_at = ? WHERE id = ?').run(cents, Date.now(), userId);
}

export function createApiKey(userId: string, name: string) {
  const db = getDb();
  const id = nanoid();
  const now = Date.now();
  db.prepare('INSERT INTO api_keys (id, user_id, name, created_at, is_active) VALUES (?, ?, ?, ?, 1)').run(id, userId, name, now);
  return { id, userId, name, createdAt: now, lastUsedAt: null, isActive: true };
}

export function getApiKeysByUser(userId: string) {
  return getDb().prepare('SELECT * FROM api_keys WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC').all(userId) as DbApiKey[];
}

export function updateApiKeyLastUsed(id: string) {
  getDb().prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?').run(Date.now(), id);
}

export function logUsage(log: Omit<DbUsageLog, 'id' | 'created_at'>) {
  const db = getDb();
  const id = nanoid();
  const now = Date.now();
  db.prepare(`INSERT INTO usage_logs (id, user_id, api_key_id, model, provider, prompt_tokens, completion_tokens, total_tokens, cost_cents, latency_ms, status_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, log.user_id, log.api_key_id, log.model, log.provider, log.prompt_tokens, log.completion_tokens, log.total_tokens, log.cost_cents, log.latency_ms, log.status_code, now);
}

export function getUsageLogs(userId: string, limit = 100) {
  return getDb().prepare('SELECT * FROM usage_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?').all(userId, limit) as DbUsageLog[];
}