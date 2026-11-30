# AI Collaboration Log (`AI_LOG.md`)

This log documents key prompts, architectural decisions, and instances where AI output was corrected during development.

## Key Prompts & Interactions

1. **Step 1 — Project Scaffolding & Assumptions**
   - *Prompt*: Initialize the repository structure, `.env.example`, and document all requirement gaps in `ASSUMPTIONS.md` so each milestone can be committed cleanly.
   - *Outcome*: Established clear separation between `server/` and `client/` and defined single-use in-box codes as proof of purchase.

2. **Step 2 — Database Schema & Tamper-Resistant Codes**
   - *Prompt*: Design the SQLite schema (`users`, `batches`, `box_codes`, `rewards`, `redemptions`, `audit_logs`) and an HMAC-signed box code generator.
   - *Outcome*: Built `BP-XXXX-XXXX-CCCC` generator using an unambiguous Crockford-style alphabet (excluding `0/O`, `1/I/L`) and `crypto.timingSafeEqual`.

3. **Step 3 — Customer Auth & Anti-Fraud Redemption API**
   - *Prompt*: Implement JWT authentication and `POST /api/customer/claim-code` with brute-force lockout, duplicate claim protection, and atomic points updates.
   - *Outcome*: Added `BEGIN IMMEDIATE` SQLite transactions with `WHERE status = 'unclaimed'` guards and 15-minute lockout after 5 failed attempts.

4. **Step 4 — Factory Owner Management API**
   - *Prompt*: Build owner-only endpoints for batch generation, code/batch revocation, reward catalog management, and redemption fulfillment.
   - *Outcome*: Added `/api/owner/*` routes protected by `requireRole('owner')`.

5. **Step 5 & 6 — Neumorphism UI, Smooth Motions & Customer Portal**
   - *Prompt*: Create a Neumorphism design system with smooth spring transitions, `Plus Jakarta Sans` + `JetBrains Mono` typography, and the customer portal.
   - *Outcome*: Built `neumorphism.css`, `AuthView.jsx`, and `CustomerPortal.jsx`.

6. **Step 7 — Factory Owner Dashboard**
   - *Prompt*: Build the owner console with KPI cards, batch code generator with clipboard copy, code revocation search, fulfillment queue, and security audit feed.
   - *Outcome*: Implemented `OwnerDashboard.jsx` and wired role-based routing in `App.jsx`.

---

## Cases Where AI Was Wrong (How Noticed & Fixed)

### Case 1: Native SQLite Driver & Windows Build Friction
- **What went wrong**: Initially considered `better-sqlite3` for SQLite access, which often requires Visual Studio C++ build tools on Windows when prebuilt binaries don't match the local Node ABI.
- **How I noticed**: Checked the local environment (`Node v22.16.0` on Windows) and recognized native addon compilation could fail or block anyone cloning the repo.
- **How it was fixed**: Switched to Node 22's built-in `node:sqlite` (`DatabaseSync`), eliminating native compilation completely while keeping synchronous atomic transactions (`BEGIN IMMEDIATE`).

### Case 2: Missing Stock & Points Refund on Cancelled Redemptions
- **What went wrong**: The initial owner status update endpoint only updated `redemptions.status` when marking a redemption as `cancelled`, which would have left the customer's points deducted and reward stock decremented.
- **How I noticed**: Reviewed the state transitions (`pending -> cancelled`) and noticed customers would lose points if the factory owner cancelled an out-of-stock or invalid reward order.
- **How it was fixed**: Wrapped the cancellation path in a `BEGIN IMMEDIATE` transaction that atomically restores `users.points_balance` and increments `rewards.stock`, and prevents modifying an already-cancelled redemption.
