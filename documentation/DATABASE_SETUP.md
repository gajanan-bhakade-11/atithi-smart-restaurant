# Database Setup & Schema Guide (MongoDB Atlas + Mongoose)

## 1. MongoDB Atlas Setup
1. Create a free or dedicated cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with `readWrite` privileges on database `atithi_restaurant`.
3. Configure **Network Access** to allow your Render backend outbound IPs (or `0.0.0.0/0` during initial testing, tightened for production).
4. Copy the SRV connection string into `MONGODB_URI` in `backend/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/atithi_restaurant?retryWrites=true&w=majority
   USE_IN_MEMORY_DB=false
   ```

---

## 2. Implemented Mongoose Models (19 Collections)
1. `Role` — RBAC roles (`SUPER_ADMIN`, `RESTAURANT_ADMIN`, `MANAGER`, `KITCHEN_STAFF`, `CUSTOMER`).
2. `User` — Staff & optional customer accounts (`bcryptjs` password hashes, indexed by email/phone/role).
3. `Restaurant` — Configurable Atithi Restaurant details (address, phone, email, opening hours, GST %, service charge %).
4. `Table` — Dining tables (`T01`..`T08`+) with zone, capacity, status (`AVAILABLE`, `OCCUPIED`, `RESERVED`, `DISABLED`), and `activeOrderId`.
5. `QRToken` — Cryptographically signed table QR tokens stored via HMAC-SHA256 `tokenHash`, status (`ACTIVE`, `REVOKED`, `EXPIRED`), and scan telemetry.
6. `Category` — Menu categories (11 seeded sample categories ordered by `displayOrder`).
7. `AddOn` — Optional dish extras with independent availability and INR pricing.
8. `FoodItem` — Menu items with text search index (`name`, `description`, `tags`), price in INR, veg flag, prep time, add-ons, and customization option groups.
9. `Cart` — Persistent session carts with 24h TTL index (`expiresAt`) and server-calculated subtotal, discount, tax, and grand total.
10. `Order` — Dine-in orders with atomic sequential `orderNumber` (`AT-YYYYMMDD-0001`), `trackingToken`, status transition history, and payment tracking.
11. `OrderItem` — **Immutable price snapshots** (`nameSnapshot`, `unitPriceSnapshotInr`, `selectedAddOnsSnapshot`, `lineTotalInr`) so historical bills never change if menu prices are edited later.
12. `Payment` — Razorpay & Counter transactions, `webhookEvents` array for duplicate-webhook idempotency, and `refunds` ledger.
13. `Coupon` — Promotional discount rules (`PERCENTAGE` / `FIXED`, `minOrderAmountInr`, date range, usage limits).
14. `Review` — Post-meal verified reviews (5 rating categories: `foodQuality`, `taste`, `service`, `cleanliness`, `overall`), moderation status, and admin replies.
15. `Notification` — Persistent log of WhatsApp Cloud API & n8n webhook dispatches (live or development adapter mode).
16. `InventoryItem` — Ingredient stock tracking with pre-save `isLowStock` threshold detection.
17. `StockTransaction` — Audit ledger for `RESTOCK`, `USAGE`, `ADJUSTMENT`, and `WASTE`.
18. `BanquetEnquiry` — Customer table reservations and group banquet requests.
19. `AuditLog` — Security and admin activity trail (logins, menu edits, QR rotations, refunds, status updates).

---

## 3. Running the Seed Script
To populate initial roles, staff accounts, configurable restaurant profile, tables `T01`–`T08` with active QR tokens, 11 sample categories, 24 sample dishes, sample coupons, and inventory staples:
```bash
npm run seed
```
To reset and re-seed sample collections cleanly:
```bash
npm --workspace=backend run seed -- --reset
```
