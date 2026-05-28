#!/usr/bin/env tsx
// scripts/init-db.ts
import Database from 'better-sqlite3';
import { nanoid } from 'nanoid';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, mkdirSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbDir = join(__dirname, '../db');
const dbPath = join(dbDir, 'token-zhongzhuan.db');

if (!existsSync(dbDir)) mkdirSync(dbDir, { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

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
`);

// Seed test user
const userId = nanoid();
const apiKey = 'tz_' + nanoid(24);
const now = Date.now();
db.prepare(`
  INSERT OR IGNORE INTO users (id, api_key, balance, rpm, created_at, updated_at, is_active)
  VALUES (?, ?, ?, 60, ?, ?, 1)
`).run(userId, apiKey, 500, now, now);

console.log(`\n✅ DB initialized: ${dbPath}`);
console.log(`\n👤 测试用户 API Key:\n   ${apiKey}`);
console.log(`   余额: $5.00`);
console.log(`\n📌 .env.local 追加:\n   UPSTREAM_API_KEY=your_upstream_key`);
db.close();