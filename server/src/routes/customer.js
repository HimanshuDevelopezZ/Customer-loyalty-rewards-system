import { Router } from 'express';
import { config } from '../config.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  generateFulfillmentCode,
  normalizeBoxCode,
  verifyBoxCodeSignature,
} from '../utils/codes.js';

function logAudit(db, { userId, ip, action, codeAttempted = null, success, details }) {
  db.prepare(
    'INSERT INTO audit_logs (user_id, ip_address, action, code_attempted, success, details) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(userId, ip, action, codeAttempted, success ? 1 : 0, details);
}

export function createCustomerRouter(db) {
  const router = Router();
  const authCustomer = [authenticate(db), requireRole('customer')];

  router.post('/claim-code', ...authCustomer, (req, res) => {
    const code = normalizeBoxCode(req.body?.code);
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const userId = req.user.id;

    // 1. Brute-force lockout check
    const windowSpec = `-${config.lockoutMinutes} minutes`;
    const recentFailures = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM audit_logs
         WHERE action = 'CLAIM_CODE'
           AND success = 0
           AND (user_id = ? OR ip_address = ?)
           AND created_at >= datetime('now', ?)`
      )
      .get(userId, ip, windowSpec);

    if (recentFailures.count >= config.maxFailedAttempts) {
      return res.status(429).json({
        error: `Too many invalid code attempts. Please wait ${config.lockoutMinutes} minutes before trying again.`,
      });
    }

    if (!code) {
      return res.status(400).json({ error: 'Please enter a box code.' });
    }

    // 2. Cryptographic format & HMAC signature check
    if (!verifyBoxCodeSignature(code)) {
      logAudit(db, {
        userId,
        ip,
        action: 'CLAIM_CODE',
        codeAttempted: code,
        success: false,
        details: 'Invalid code format or HMAC signature mismatch',
      });
      return res.status(400).json({
        error: 'Invalid box code format or verification signature. Check the card inside your box.',
      });
    }

    // 3. Look up code and its batch
    const box = db
      .prepare(
        `SELECT bc.id, bc.code, bc.status, bc.claimed_by, bc.claimed_at,
                b.batch_code, b.product_name, b.points_per_box, b.is_active AS batch_active
         FROM box_codes bc
         JOIN batches b ON b.id = bc.batch_id
         WHERE bc.code = ?`
      )
      .get(code);

    if (!box) {
      logAudit(db, {
        userId,
        ip,
        action: 'CLAIM_CODE',
        codeAttempted: code,
        success: false,
        details: 'Code not found in factory registry',
      });
      return res.status(404).json({ error: 'Box code not recognized by the factory registry.' });
    }

    if (!box.batch_active || box.status === 'revoked') {
      logAudit(db, {
        userId,
        ip,
        action: 'CLAIM_CODE',
        codeAttempted: code,
        success: false,
        details: 'Attempted claim on revoked code or deactivated batch',
      });
      return res.status(403).json({ error: 'This box code has been revoked by the factory.' });
    }

    if (box.status === 'redeemed') {
      logAudit(db, {
        userId,
        ip,
        action: 'CLAIM_CODE',
        codeAttempted: code,
        success: false,
        details: `Duplicate claim attempt (already claimed by user #${box.claimed_by})`,
      });
      return res.status(409).json({
        error: 'This box code has already been redeemed and cannot be reused.',
      });
    }

    // 4. Atomic single-use claim transaction
    const now = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      const updateCode = db
        .prepare(
          `UPDATE box_codes
           SET status = 'redeemed', claimed_by = ?, claimed_at = ?
           WHERE id = ? AND status = 'unclaimed'`
        )
        .run(userId, now, box.id);

      if (updateCode.changes !== 1) {
        db.exec('ROLLBACK');
        return res.status(409).json({ error: 'This box code was just claimed.' });
      }

      db.prepare('UPDATE users SET points_balance = points_balance + ? WHERE id = ?').run(
        box.points_per_box,
        userId
      );

      logAudit(db, {
        userId,
        ip,
        action: 'CLAIM_CODE',
        codeAttempted: code,
        success: true,
        details: `Claimed ${box.points_per_box} pts from ${box.product_name} (${box.batch_code})`,
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updatedUser = db.prepare('SELECT points_balance FROM users WHERE id = ?').get(userId);

    return res.json({
      message: `Verified! +${box.points_per_box} points added for ${box.product_name}.`,
      pointsAwarded: box.points_per_box,
      pointsBalance: updatedUser.points_balance,
      productName: box.product_name,
      batchCode: box.batch_code,
    });
  });

  router.get('/claims', ...authCustomer, (req, res) => {
    const claims = db
      .prepare(
        `SELECT bc.code, bc.claimed_at, b.product_name, b.sku, b.batch_code, b.points_per_box
         FROM box_codes bc
         JOIN batches b ON b.id = bc.batch_id
         WHERE bc.claimed_by = ?
         ORDER BY bc.claimed_at DESC`
      )
      .all(req.user.id);

    return res.json({ claims });
  });

  router.get('/rewards', ...authCustomer, (req, res) => {
    const rewards = db
      .prepare(
        `SELECT id, title, description, points_cost, stock, category
         FROM rewards
         WHERE is_active = 1
         ORDER BY points_cost ASC`
      )
      .all();

    return res.json({ rewards });
  });

  router.post('/redeem-reward', ...authCustomer, (req, res) => {
    const rewardId = Number(req.body?.rewardId);
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const userId = req.user.id;

    if (!Number.isInteger(rewardId) || rewardId <= 0) {
      return res.status(400).json({ error: 'Valid rewardId is required.' });
    }

    const reward = db
      .prepare('SELECT * FROM rewards WHERE id = ? AND is_active = 1')
      .get(rewardId);

    if (!reward) {
      return res.status(404).json({ error: 'Reward not found or currently unavailable.' });
    }
    if (reward.stock <= 0) {
      return res.status(409).json({ error: 'This reward is currently out of stock.' });
    }

    const fulfillmentCode = generateFulfillmentCode();
    let redemptionId;

    db.exec('BEGIN IMMEDIATE');
    try {
      const deductUser = db
        .prepare(
          'UPDATE users SET points_balance = points_balance - ? WHERE id = ? AND points_balance >= ?'
        )
        .run(reward.points_cost, userId, reward.points_cost);

      if (deductUser.changes !== 1) {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Insufficient points balance for this reward.' });
      }

      const deductStock = db
        .prepare('UPDATE rewards SET stock = stock - 1 WHERE id = ? AND stock > 0')
        .run(reward.id);

      if (deductStock.changes !== 1) {
        db.exec('ROLLBACK');
        return res.status(409).json({ error: 'Reward just went out of stock.' });
      }

      const insertRes = db
        .prepare(
          `INSERT INTO redemptions (user_id, reward_id, points_spent, status, fulfillment_code)
           VALUES (?, ?, ?, 'pending', ?)`
        )
        .run(userId, reward.id, reward.points_cost, fulfillmentCode);

      redemptionId = Number(insertRes.lastInsertRowid);

      logAudit(db, {
        userId,
        ip,
        action: 'REDEEM_REWARD',
        success: true,
        details: `Redeemed "${reward.title}" for ${reward.points_cost} pts (${fulfillmentCode})`,
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const redemption = db
      .prepare(
        `SELECT r.id, r.points_spent, r.status, r.fulfillment_code, r.created_at,
                rw.title AS reward_title, rw.category
         FROM redemptions r
         JOIN rewards rw ON rw.id = r.reward_id
         WHERE r.id = ?`
      )
      .get(redemptionId);

    const updatedUser = db.prepare('SELECT points_balance FROM users WHERE id = ?').get(userId);

    return res.status(201).json({
      message: `Reward redeemed! Your voucher code is ${fulfillmentCode}.`,
      redemption,
      pointsBalance: updatedUser.points_balance,
    });
  });

  router.get('/redemptions', ...authCustomer, (req, res) => {
    const redemptions = db
      .prepare(
        `SELECT r.id, r.points_spent, r.status, r.fulfillment_code, r.created_at, r.updated_at,
                rw.title AS reward_title, rw.category
         FROM redemptions r
         JOIN rewards rw ON rw.id = r.reward_id
         WHERE r.user_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(req.user.id);

    return res.json({ redemptions });
  });

  return router;
}
