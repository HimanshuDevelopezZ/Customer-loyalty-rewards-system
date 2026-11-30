# Himanshu — Customer Loyalty Rewards System

A full-stack loyalty rewards platform for a factory that sells physical products in boxes. Customers prove purchase using unique, HMAC-signed single-use codes printed inside each box, earn loyalty points, and redeem rewards—while the factory owner generates batches, monitors redemptions, revokes compromised codes, and prevents fraud.

## Key Features
- **Proof of Purchase**: Unique `BP-XXXX-XXXX-CCCC` codes generated per factory batch with an HMAC-SHA256 verification segment.
- **Anti-Fraud & Code Reuse Prevention**:
  - Atomic single-use redemption (`BEGIN IMMEDIATE` + `WHERE status = 'unclaimed'`).
  - Brute-force rate limiting (5 failed attempts trigger a 15-minute lockout).
  - Batch activation/deactivation and individual code revocation.
  - Full security audit log (`audit_logs`).
- **Factory Owner Console**: Live KPIs, batch & printable code generator, code search/revocation, reward catalog manager, and redemption fulfillment queue.
- **Neumorphism UI**: Soft tactile surfaces, smooth spring motions, and `Plus Jakarta Sans` + `JetBrains Mono` typography.

## Tech Stack
- **Backend**: Node.js 22, Express, `node:sqlite`, JWT, bcryptjs
- **Frontend**: React 19, Vite 6, Lucide Icons, Custom Neumorphism CSS
- **Testing**: Node.js built-in test runner (`node --test`)

## Setup & Run Instructions

1. **Configure environment**
   ```bash
   cp .env.example .env
   ```
2. **Install dependencies**
   ```bash
   npm --prefix server install
   npm --prefix client install
   ```
3. **Seed demo data (optional — server also auto-seeds an empty DB)**
   ```bash
   npm --prefix server run seed
   ```
4. **Start backend & frontend (in two terminals)**
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Open `http://localhost:5173` in your browser.

5. **Run automated tests**
   ```bash
   npm test
   ```

## Demo Accounts
- **Factory Owner**: `owner@boxperk.io` / `OwnerPass123!`
- **Customer**: `customer@boxperk.io` / `Customer123!`
