# Design Assumptions (`ASSUMPTIONS.md`)

This document records every requirement gap in the project brief and the design decision chosen to address it.

## 1. Proof of Purchase Mechanism
- **Gap**: The prompt states the factory produces physical products in boxes, without specifying how a customer proves they bought a box.
- **Assumption**: Each physical box contains a **unique, single-use alphanumeric code** (e.g. `BP-XXXX-XXXX-XXXX`) printed on an internal insert or under a scratch-off label, paired with a QR code encoding the claim URL.
- **Why**: Unlike receipt OCR (which is easy to forge or blurry) or retail POS integration (which a factory does not control across third-party stores), an in-box sealed code works across all retail channels and directly ties one physical box to one claim.

## 2. Fraud & Code Reuse Prevention
- **Gap**: No specific security or anti-abuse rules were prescribed.
- **Assumption**:
  1. **High-entropy + HMAC check digit**: Codes are generated with `crypto.randomBytes` and an HMAC-derived suffix so attackers cannot guess sequential codes.
  2. **Atomic single-use redemption**: Claiming a code updates its status from `unclaimed` to `redeemed` inside a database transaction (`WHERE status = 'unclaimed'`), preventing race-condition double claims.
  3. **Brute-force rate limiting**: Repeated invalid code attempts lock out the user/IP temporarily and are logged to an audit table.
  4. **Batch & code revocation**: The factory owner can deactivate a lost/stolen batch or individual code at any time.

## 3. Customer Identity & Wallet
- **Gap**: Whether customers need accounts or claim anonymously.
- **Assumption**: Customers register/sign in with email and password so their accumulated points and reward redemptions persist across multiple box purchases.

## 4. Factory Owner Controls & Reward Fulfillment
- **Gap**: What rewards exist and how the owner manages them.
- **Assumption**: The owner can create/toggle rewards (discounts, merchandise, gift vouchers), generate new box-code batches by product SKU, monitor live redemption stats and suspicious attempts, and mark customer reward redemptions as `approved` or `fulfilled`.

## 5. Database & Deployment Simplicity
- **Gap**: No database engine was mandated.
- **Assumption**: SQLite (via Node 22's built-in `node:sqlite`) is used so the repository runs locally with zero external database setup.
