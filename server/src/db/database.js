import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';
import { initializeSchema } from './schema.js';

/**
 * Create and initialize a SQLite database connection.
 * Supports ':memory:' for isolated automated tests.
 */
export function createDatabase(dbPath = config.dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  initializeSchema(db);
  return db;
}

let defaultDb = null;

export function getDb() {
  if (!defaultDb) {
    defaultDb = createDatabase();
  }
  return defaultDb;
}
