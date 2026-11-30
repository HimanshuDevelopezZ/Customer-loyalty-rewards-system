import bcrypt from 'bcryptjs';
import { getDb } from './database.js';
import { generateBoxCode } from '../utils/codes.js';

/**
 * Populate initial demo data if the database is empty.
 */
export function seedDatabase(db = getDb()) {
  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existingUsers.count > 0) {
    return { seeded: false, message: 'Database already contains data.' };
  }

  const ownerHash = bcrypt.hashSync('OwnerPass123!', 10);
  const customerHash = bcrypt.hashSync('Customer123!', 10);

  db.exec('BEGIN');
  try {
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, role, points_balance) VALUES (?, ?, ?, ?, ?)'
    );
    const ownerRes = insertUser.run('Aarav Mehta (Factory Owner)', 'owner@boxperk.io', ownerHash, 'owner', 0);
    const customerRes = insertUser.run('Priya Sharma', 'customer@boxperk.io', customerHash, 'customer', 150);

    const ownerId = Number(ownerRes.lastInsertRowid);
    const customerId = Number(customerRes.lastInsertRowid);

    const insertBatch = db.prepare(
      'INSERT INTO batches (batch_code, product_name, sku, points_per_box, quantity, is_active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const batch1 = insertBatch.run('BATCH-2026-A1', 'Artisan Coffee Beans (500g Box)', 'COF-500', 100, 8, 1, ownerId);
    const batch2 = insertBatch.run('BATCH-2026-B2', 'Organic Matcha Tin (250g Box)', 'MAT-250', 150, 6, 1, ownerId);

    const insertCode = db.prepare(
      'INSERT INTO box_codes (code, batch_id, status, claimed_by, claimed_at) VALUES (?, ?, ?, ?, ?)'
    );

    const sampleCodes = [];
    for (let i = 0; i < 8; i += 1) {
      const code = generateBoxCode();
      const isClaimed = i === 0;
      const isRevoked = i === 7;
      insertCode.run(
        code,
        Number(batch1.lastInsertRowid),
        isClaimed ? 'redeemed' : isRevoked ? 'revoked' : 'unclaimed',
        isClaimed ? customerId : null,
        isClaimed ? new Date().toISOString() : null
      );
      sampleCodes.push({ code, status: isClaimed ? 'redeemed' : isRevoked ? 'revoked' : 'unclaimed' });
    }

    for (let i = 0; i < 6; i += 1) {
      const code = generateBoxCode();
      insertCode.run(code, Number(batch2.lastInsertRowid), 'unclaimed', null, null);
      sampleCodes.push({ code, status: 'unclaimed' });
    }

    const insertReward = db.prepare(
      'INSERT INTO rewards (title, description, points_cost, stock, category, is_active) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertReward.run('15% Off Next Factory Order', 'Instant discount voucher valid on any box order.', 150, 200, 'Voucher', 1);
    insertReward.run('Insulated Ceramic Travel Mug', 'Matte-finish double-wall mug with BoxPerk emblem.', 300, 45, 'Merchandise', 1);
    insertReward.run('Free Artisan Coffee 500g Box', 'Complimentary full-size product shipped to your door.', 500, 25, 'Free Product', 1);
    insertReward.run('VIP Factory Tasting Tour Pass', 'Behind-the-scenes tour for two with tasting kit.', 900, 10, 'Experience', 1);

    db.exec('COMMIT');
    return { seeded: true, sampleCodes };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Run directly via `npm --prefix server run seed`
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  const result = seedDatabase();
  console.log(result.seeded ? 'Seeded BoxPerk database successfully.' : result.message);
  if (result.sampleCodes) {
    console.log('Sample unclaimed box codes for testing:');
    console.log(result.sampleCodes.filter((c) => c.status === 'unclaimed').slice(0, 4));
  }
}
