import crypto from 'node:crypto';
import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { generateBoxCode } from '../utils/codes.js';

export function createOwnerRouter(db) {
  const router = Router();
  const authOwner = [authenticate(db), requireRole('owner')];

  router.get('/analytics', ...authOwner, (_req, res) => {
    const batchStats = db
      .prepare(
        `SELECT COUNT(*) AS totalBatches,
                COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END), 0) AS activeBatches
         FROM batches`
      )
      .get();

    const codeStats = db
      .prepare(
        `SELECT COUNT(*) AS totalCodes,
                COALESCE(SUM(CASE WHEN status = 'unclaimed' THEN 1 ELSE 0 END), 0) AS unclaimedCodes,
                COALESCE(SUM(CASE WHEN status = 'redeemed' THEN 1 ELSE 0 END), 0) AS redeemedCodes,
                COALESCE(SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END), 0) AS revokedCodes
         FROM box_codes`
      )
      .get();

    const customerStats = db
      .prepare(
        `SELECT COUNT(*) AS totalCustomers,
                COALESCE(SUM(points_balance), 0) AS activePointsBalance
         FROM users WHERE role = 'customer'`
      )
      .get();

    const pointsIssued = db
      .prepare(
        `SELECT COALESCE(SUM(b.points_per_box), 0) AS total
         FROM box_codes bc
         JOIN batches b ON b.id = bc.batch_id
         WHERE bc.status = 'redeemed'`
      )
      .get().total;

    const pendingRedemptions = db
      .prepare(`SELECT COUNT(*) AS count FROM redemptions WHERE status IN ('pending', 'approved')`)
      .get().count;

    const failedClaimAttempts24h = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM audit_logs
         WHERE action = 'CLAIM_CODE'
           AND success = 0
           AND created_at >= datetime('now', '-24 hours')`
      )
      .get().count;

    const recentAuditLogs = db
      .prepare(
        `SELECT a.id, a.action, a.code_attempted, a.success, a.details, a.ip_address, a.created_at,
                u.email AS user_email
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.user_id
         ORDER BY a.id DESC
         LIMIT 20`
      )
      .all();

    return res.json({
      summary: {
        ...batchStats,
        ...codeStats,
        ...customerStats,
        totalPointsIssued: pointsIssued,
        pendingRedemptions,
        failedClaimAttempts24h,
      },
      recentAuditLogs,
    });
  });

  router.get('/batches', ...authOwner, (_req, res) => {
    const batches = db
      .prepare(
        `SELECT b.id, b.batch_code, b.product_name, b.sku, b.points_per_box, b.quantity, b.is_active, b.created_at,
                COALESCE(SUM(CASE WHEN bc.status = 'unclaimed' THEN 1 ELSE 0 END), 0) AS unclaimed_count,
                COALESCE(SUM(CASE WHEN bc.status = 'redeemed' THEN 1 ELSE 0 END), 0) AS redeemed_count,
                COALESCE(SUM(CASE WHEN bc.status = 'revoked' THEN 1 ELSE 0 END), 0) AS revoked_count
         FROM batches b
         LEFT JOIN box_codes bc ON bc.batch_id = b.id
         GROUP BY b.id
         ORDER BY b.id DESC`
      )
      .all();

    return res.json({ batches });
  });

  router.post('/batches', ...authOwner, (req, res) => {
    const productName = String(req.body?.productName || '').trim();
    const sku = String(req.body?.sku || '').trim().toUpperCase();
    const pointsPerBox = Number(req.body?.pointsPerBox);
    const quantity = Number(req.body?.quantity);

    if (productName.length < 2) {
      return res.status(400).json({ error: 'Product name is required.' });
    }
    if (sku.length < 2) {
      return res.status(400).json({ error: 'SKU is required.' });
    }
    if (!Number.isInteger(pointsPerBox) || pointsPerBox <= 0) {
      return res.status(400).json({ error: 'Points per box must be a positive integer.' });
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
      return res.status(400).json({ error: 'Quantity must be an integer between 1 and 500.' });
    }

    const batchSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const batchCode = `BATCH-${new Date().getFullYear()}-${batchSuffix}`;
    const generatedCodes = [];

    db.exec('BEGIN IMMEDIATE');
    try {
      const batchRes = db
        .prepare(
          `INSERT INTO batches (batch_code, product_name, sku, points_per_box, quantity, is_active, created_by)
           VALUES (?, ?, ?, ?, ?, 1, ?)`
        )
        .run(batchCode, productName, sku, pointsPerBox, quantity, req.user.id);

      const batchId = Number(batchRes.lastInsertRowid);
      const insertCode = db.prepare(
        `INSERT INTO box_codes (code, batch_id, status) VALUES (?, ?, 'unclaimed')`
      );

      for (let i = 0; i < quantity; i += 1) {
        const code = generateBoxCode();
        insertCode.run(code, batchId);
        generatedCodes.push(code);
      }

      db.prepare(
        `INSERT INTO audit_logs (user_id, ip_address, action, success, details)
         VALUES (?, ?, 'CREATE_BATCH', 1, ?)`
      ).run(
        req.user.id,
        req.ip || 'unknown',
        `Created ${batchCode} (${quantity} codes @ ${pointsPerBox} pts each)`
      );

      db.exec('COMMIT');

      const batch = db.prepare('SELECT * FROM batches WHERE id = ?').get(batchId);
      return res.status(201).json({ batch, codes: generatedCodes });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  router.patch('/batches/:id/toggle', ...authOwner, (req, res) => {
    const batchId = Number(req.params.id);
    const batch = db.prepare('SELECT * FROM batches WHERE id = ?').get(batchId);
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found.' });
    }

    const nextActive = batch.is_active ? 0 : 1;
    db.prepare('UPDATE batches SET is_active = ? WHERE id = ?').run(nextActive, batchId);
    db.prepare(
      `INSERT INTO audit_logs (user_id, ip_address, action, success, details)
       VALUES (?, ?, 'TOGGLE_BATCH', 1, ?)`
    ).run(
      req.user.id,
      req.ip || 'unknown',
      `${nextActive ? 'Activated' : 'Deactivated'} batch ${batch.batch_code}`
    );

    return res.json({ batch: { ...batch, is_active: nextActive } });
  });

  router.get('/codes', ...authOwner, (req, res) => {
    const { batchId, status, q } = req.query;
    const conditions = [];
    const params = [];

    if (batchId) {
      conditions.push('bc.batch_id = ?');
      params.push(Number(batchId));
    }
    if (status && ['unclaimed', 'redeemed', 'revoked'].includes(String(status))) {
      conditions.push('bc.status = ?');
      params.push(String(status));
    }
    if (q) {
      conditions.push('bc.code LIKE ?');
      params.push(`%${String(q).trim().toUpperCase()}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const codes = db
      .prepare(
        `SELECT bc.id, bc.code, bc.status, bc.claimed_at, bc.created_at,
                b.batch_code, b.product_name, b.points_per_box, b.is_active AS batch_active,
                u.email AS claimed_by_email
         FROM box_codes bc
         JOIN batches b ON b.id = bc.batch_id
         LEFT JOIN users u ON u.id = bc.claimed_by
         ${whereClause}
         ORDER BY bc.id DESC
         LIMIT 100`
      )
      .all(...params);

    return res.json({ codes });
  });

  router.patch('/codes/:id/revoke', ...authOwner, (req, res) => {
    const codeId = Number(req.params.id);
    const box = db.prepare('SELECT * FROM box_codes WHERE id = ?').get(codeId);

    if (!box) {
      return res.status(404).json({ error: 'Box code not found.' });
    }
    if (box.status === 'redeemed') {
      return res.status(409).json({ error: 'Cannot revoke a code that has already been redeemed.' });
    }
    if (box.status === 'revoked') {
      return res.status(400).json({ error: 'Box code is already revoked.' });
    }

    db.prepare(`UPDATE box_codes SET status = 'revoked' WHERE id = ?`).run(codeId);
    db.prepare(
      `INSERT INTO audit_logs (user_id, ip_address, action, code_attempted, success, details)
       VALUES (?, ?, 'REVOKE_CODE', ?, 1, 'Manually revoked by factory owner')`
    ).run(req.user.id, req.ip || 'unknown', box.code);

    return res.json({ message: `Code ${box.code} revoked.`, id: codeId, status: 'revoked' });
  });

  router.get('/rewards', ...authOwner, (_req, res) => {
    const rewards = db.prepare('SELECT * FROM rewards ORDER BY id DESC').all();
    return res.json({ rewards });
  });

  router.post('/rewards', ...authOwner, (req, res) => {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const pointsCost = Number(req.body?.pointsCost);
    const stock = Number(req.body?.stock);
    const category = String(req.body?.category || 'Merchandise').trim();

    if (title.length < 2 || description.length < 4) {
      return res.status(400).json({ error: 'Reward title and description are required.' });
    }
    if (!Number.isInteger(pointsCost) || pointsCost <= 0) {
      return res.status(400).json({ error: 'Points cost must be a positive integer.' });
    }
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ error: 'Stock must be 0 or greater.' });
    }

    const result = db
      .prepare(
        `INSERT INTO rewards (title, description, points_cost, stock, category, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`
      )
      .run(title, description, pointsCost, stock, category);

    const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(Number(result.lastInsertRowid));
    return res.status(201).json({ reward });
  });

  router.patch('/rewards/:id/toggle', ...authOwner, (req, res) => {
    const rewardId = Number(req.params.id);
    const reward = db.prepare('SELECT * FROM rewards WHERE id = ?').get(rewardId);
    if (!reward) {
      return res.status(404).json({ error: 'Reward not found.' });
    }
    const nextActive = reward.is_active ? 0 : 1;
    db.prepare('UPDATE rewards SET is_active = ? WHERE id = ?').run(nextActive, rewardId);
    return res.json({ reward: { ...reward, is_active: nextActive } });
  });

  router.get('/redemptions', ...authOwner, (_req, res) => {
    const redemptions = db
      .prepare(
        `SELECT r.id, r.points_spent, r.status, r.fulfillment_code, r.created_at, r.updated_at,
                u.name AS customer_name, u.email AS customer_email,
                rw.title AS reward_title, rw.category
         FROM redemptions r
         JOIN users u ON u.id = r.user_id
         JOIN rewards rw ON rw.id = r.reward_id
         ORDER BY r.id DESC`
      )
      .all();

    return res.json({ redemptions });
  });

  router.patch('/redemptions/:id/status', ...authOwner, (req, res) => {
    const redemptionId = Number(req.params.id);
    const nextStatus = String(req.body?.status || '').trim();

    if (!['approved', 'fulfilled', 'cancelled'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid status. Use approved, fulfilled, or cancelled.' });
    }

    const existing = db.prepare('SELECT * FROM redemptions WHERE id = ?').get(redemptionId);
    if (!existing) {
      return res.status(404).json({ error: 'Redemption not found.' });
    }
    if (existing.status === 'cancelled') {
      return res.status(400).json({ error: 'Cancelled redemptions cannot be modified.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `UPDATE redemptions SET status = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(nextStatus, redemptionId);

      if (nextStatus === 'cancelled') {
        db.prepare('UPDATE users SET points_balance = points_balance + ? WHERE id = ?').run(
          existing.points_spent,
          existing.user_id
        );
        db.prepare('UPDATE rewards SET stock = stock + 1 WHERE id = ?').run(existing.reward_id);
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = db.prepare('SELECT * FROM redemptions WHERE id = ?').get(redemptionId);
    return res.json({ redemption: updated });
  });

  return router;
}
