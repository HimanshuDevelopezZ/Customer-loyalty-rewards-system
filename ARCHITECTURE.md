# System Architecture (`ARCHITECTURE.md`)

## 1. Tech Stack & Rationale
| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Backend** | Node.js + Express | Lightweight REST API with clean middleware separation for JWT auth and role guards (`customer` vs `owner`). |
| **Database** | SQLite (`node:sqlite`) | Built into Node 22 with zero external DB setup or C++ native build dependencies; supports `BEGIN IMMEDIATE` atomic transactions to prevent double-claim race conditions. |
| **Anti-Fraud** | HMAC-SHA256 + Audit Log | Every box code (`BP-XXXX-XXXX-CCCC`) carries a 4-char HMAC check segment verified with `crypto.timingSafeEqual`, paired with IP/user rate limiting. |
| **Frontend** | React + Vite | Fast SPA with a custom **Neumorphism** CSS design system, smooth spring transitions, and `Plus Jakarta Sans` + `JetBrains Mono` typography. |
| **Testing** | `node --test` | Zero-dependency automated API & security test suite running against an isolated `:memory:` SQLite database. |

## 2. Data Model

- **`users`**: `id`, `name`, `email` (unique), `password_hash`, `role` (`customer` | `owner`), `points_balance`, `created_at`
- **`batches`**: `id`, `batch_code` (unique), `product_name`, `sku`, `points_per_box`, `quantity`, `is_active`, `created_by`, `created_at`
- **`box_codes`**: `id`, `code` (unique), `batch_id` (FK), `status` (`unclaimed` | `redeemed` | `revoked`), `claimed_by` (FK), `claimed_at`, `created_at`
- **`rewards`**: `id`, `title`, `description`, `points_cost`, `stock`, `category`, `is_active`, `created_at`
- **`redemptions`**: `id`, `user_id` (FK), `reward_id` (FK), `points_spent`, `status` (`pending` | `approved` | `fulfilled` | `cancelled`), `fulfillment_code`, `created_at`, `updated_at`
- **`audit_logs`**: `id`, `user_id`, `ip_address`, `action`, `code_attempted`, `success`, `details`, `created_at`

## 3. System Flow Diagram

```mermaid
flowchart LR
  Owner[Factory Owner] -->|1. Create Batch| API[Express API]
  API -->|2. Generate HMAC Codes| DB[(SQLite DB)]
  API -->|3. Printable Codes| Owner
  Owner -->|4. Print inside Boxes| Box[Physical Product Box]
  Box -->|5. Customer Buys & Opens| Customer[Customer]
  Customer -->|6. Submit Box Code| API
  API -->|7. Rate-Limit + HMAC + Atomic Claim| DB
  API -->|8. Credit Points| Customer
  Customer -->|9. Redeem Reward| API
  Owner -->|10. Approve / Fulfill / Revoke| API
```
