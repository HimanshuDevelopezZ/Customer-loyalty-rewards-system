/**
 * Initialize all SQLite tables and indexes for BoxPerk.
 * @param {import('node:sqlite').DatabaseSync} db
 */
export function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('customer', 'owner')) DEFAULT 'customer',
      points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_code TEXT NOT NULL UNIQUE,
      product_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      points_per_box INTEGER NOT NULL CHECK (points_per_box > 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS box_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('unclaimed', 'redeemed', 'revoked')) DEFAULT 'unclaimed',
      claimed_by INTEGER REFERENCES users(id),
      claimed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      points_cost INTEGER NOT NULL CHECK (points_cost > 0),
      stock INTEGER NOT NULL DEFAULT 100 CHECK (stock >= 0),
      category TEXT NOT NULL DEFAULT 'Merchandise',
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      reward_id INTEGER NOT NULL REFERENCES rewards(id),
      points_spent INTEGER NOT NULL CHECK (points_spent > 0),
      status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'fulfilled', 'cancelled')) DEFAULT 'pending',
      fulfillment_code TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      ip_address TEXT,
      action TEXT NOT NULL,
      code_attempted TEXT,
      success INTEGER NOT NULL CHECK (success IN (0, 1)),
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_box_codes_code ON box_codes(code);
    CREATE INDEX IF NOT EXISTS idx_box_codes_batch_status ON box_codes(batch_id, status);
    CREATE INDEX IF NOT EXISTS idx_audit_ip_time ON audit_logs(ip_address, created_at);
    CREATE INDEX IF NOT EXISTS idx_audit_user_time ON audit_logs(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_redemptions_user ON redemptions(user_id);
  `);
}
