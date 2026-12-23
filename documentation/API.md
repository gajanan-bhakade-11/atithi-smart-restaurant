# Atithi Smart Restaurant — REST API & Socket.IO Reference

Base URL: `http://localhost:5000/api` (Development) | `https://<your-render-service>/api` (Production)

All responses follow a consistent envelope:
```json
{ "success": true, "data": ... }
```
Errors return HTTP `4xx`/`5xx` with:
```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable explanation" } }
```

---

## 1. Authentication (`/api/auth`)
- `POST /api/auth/login` — Sign in with email/phone + password (`{ identifier, password }`). Returns JWT & sets `atithi_token` httpOnly cookie.
- `POST /api/auth/register` — Optional customer registration (`{ name, email?, phone, password }`). Always assigns `CUSTOMER` role.
- `GET /api/auth/me` — Authenticated user profile.
- `POST /api/auth/logout` — Clears auth cookie.
- `POST /api/auth/change-password` — Update password for logged-in user.

## 2. Restaurant Config (`/api/restaurant`)
- `GET /api/restaurant` — Public configurable restaurant metadata, opening hours, GST rate, and integration mode flags.
- `PUT /api/restaurant` — `[Admin]` Update restaurant address, phone, email, opening hours, GST %, service charge %, and gallery.

## 3. Users & Customers (`/api/users`)
- `GET /api/users` — `[Admin]` List staff/user accounts.
- `POST /api/users` — `[Super Admin / Restaurant Admin]` Create staff member (`RESTAURANT_ADMIN`, `MANAGER`, `KITCHEN_STAFF`).
- `PATCH /api/users/:id` — `[Super Admin / Restaurant Admin]` Activate/deactivate user or change role.
- `GET /api/users/customers` — `[Admin]` Aggregated customer profiles with order count, spend, order history, and review history.

## 4. Categories (`/api/categories`)
- `GET /api/categories` — List active food categories (`?includeInactive=true` for Admin).
- `POST /api/categories` — `[Admin]` Create category.
- `PUT /api/categories/:id` — `[Admin]` Update category.
- `DELETE /api/categories/:id` — `[Admin]` Delete category (when no dishes are assigned).

## 5. Digital Menu (`/api/menu`)
- `GET /api/menu` — Filter & paginate menu (`?q=&category=&isVeg=true&popular=true&recommended=true&availableOnly=true&sort=price_asc|price_desc`).
- `GET /api/menu/:id` — Dish details with populated category and add-ons.
- `POST /api/menu` — `[Admin]` Add dish.
- `PUT /api/menu/:id` — `[Admin]` Edit dish.
- `PATCH /api/menu/:id/availability` — `[Admin / Kitchen Staff]` Toggle dish availability.
- `DELETE /api/menu/:id` — `[Admin]` Remove dish.
- `POST /api/menu/upload-image` — `[Admin]` Upload JPEG/PNG/WebP image (`multipart/form-data`, field `image`) to Cloudinary (or local `/uploads/` fallback).
- `GET /api/menu/addons` | `POST /api/menu/addons` | `PUT /api/menu/addons/:id` | `DELETE /api/menu/addons/:id` — Manage add-ons.

## 6. Tables & QR System (`/api/tables`, `/api/qr`)
- `GET /api/tables` — `[Kitchen / Admin]` List tables with status, active order, and QR scan stats.
- `POST /api/tables` — `[Admin]` Create dining table & generate initial signed QR token.
- `PUT /api/tables/:id` — `[Admin]` Update capacity, zone, status, or disable/enable table.
- `GET /api/tables/:id/orders` — `[Admin]` View table-wise order history.
- `DELETE /api/tables/:id` — `[Admin]` Disable table and revoke its active QR tokens.
- `GET /api/qr/resolve?table=T01&token=<raw>` — Public QR landing verification endpoint (validates HMAC token hash, table active status, increments scan count).
- `GET /api/qr/table/:tableId` — `[Admin]` Retrieve QR PNG DataURL, SVG, and URL.
- `POST /api/qr/table/:tableId/regenerate` — `[Admin]` Revoke previous tokens and mint a new QR token.
- `POST /api/qr/table/:tableId/revoke` — `[Admin]` Revoke active tokens for a table.

## 7. Shopping Cart (`/api/cart`)
Requires `x-session-id` header (or `sessionId` param/body). All prices, add-ons, discounts, and GST are calculated exclusively server-side.
- `GET /api/cart` — Fetch and recalculate cart totals.
- `POST /api/cart/items` — Add dish (verifies dish availability and optional table QR token).
- `PATCH /api/cart/items/:itemId` — Update quantity or special instructions.
- `DELETE /api/cart/items/:itemId` — Remove item.
- `POST /api/cart/coupon` — Apply or clear promotional coupon (`{ couponCode: string | null }`).
- `DELETE /api/cart` — Clear cart.

## 8. Orders (`/api/orders`)
- `POST /api/orders` — Create order from verified cart + verified QR token + guest contact (`ONLINE` or `PAY_AT_COUNTER`). Creates immutable `OrderItem` price snapshots.
- `GET /api/orders/track/:orderNumber?t=<trackingToken>` — Read-only customer order status & journey endpoint.
- `GET /api/orders` — `[Kitchen / Admin]` Search & filter orders (`status`, `tableNumber`, `q`, `from`, `to`, pagination).
- `GET /api/orders/:id` — `[Kitchen / Admin]` Full order + payment details.
- `PATCH /api/orders/:id/status` — `[Kitchen / Admin]` Enforce valid state machine transitions (`NEW` → `ACCEPTED`/`REJECTED` → `PREPARING` → `READY` → `SERVED` / `CANCELLED`) and update priority.

## 9. Payments & Webhooks (`/api/payments`)
- `POST /api/payments/create-order` — Create Razorpay payment order for pending online order (idempotent).
- `POST /api/payments/verify` — Verify Razorpay HMAC-SHA256 payment signature on server and confirm order.
- `POST /api/payments/test-complete` — Test-mode only verification helper when Razorpay API credentials are unconfigured.
- `POST /api/payments/failed` — Record failed/cancelled checkout attempt & alert admin.
- `POST /api/payments/webhook` — Raw-body Razorpay webhook verifying `x-razorpay-signature` with duplicate `eventId` idempotency protection.
- `GET /api/payments` — `[Admin]` List transactions.
- `POST /api/payments/:paymentId/mark-counter-paid` — `[Admin]` Settle Pay-at-Counter transaction.
- `POST /api/payments/:paymentId/refund` — `[Admin]` Initiate/record full or partial refund.

## 10. Reviews (`/api/reviews`), Coupons (`/api/coupons`), Inventory (`/api/inventory`), Analytics (`/api/analytics`), Notifications (`/api/notifications`), Banquet (`/api/banquet`), AI (`/api/ai`)
- `GET /api/reviews/public` | `GET /api/reviews/eligibility/:orderNumber?t=...` | `POST /api/reviews` | `GET /api/reviews` `[Admin]` | `PATCH /api/reviews/:id/moderate` `[Admin]`
- `GET /api/coupons/active` | `POST /api/coupons/validate` | `GET/POST/PUT/DELETE /api/coupons` `[Admin]`
- `GET/POST /api/inventory` `[Admin]` | `POST /api/inventory/:id/transaction` `[Admin]` | `GET /api/inventory/:id/transactions` `[Admin]`
- `GET /api/analytics/overview` `[Admin]` | `GET /api/analytics/reports` `[Admin]` | `GET /api/analytics/export` `[Admin CSV]`
- `GET /api/notifications` `[Admin]` | `POST /api/notifications/daily-summary` `[Admin]`
- `POST /api/banquet` | `GET/PATCH /api/banquet` `[Admin]`
- `POST /api/ai/chat` — Live DB-grounded Gemini AI assistant.

---

## Socket.IO Events
- Client emit: `join:kitchen`, `join:admin`, `join:order` (`orderNumber`), `join:table` (`tableNumber`)
- Server emit: `order:created`, `order:status_changed`, `payment:updated`, `table:updated`, `inventory:low_stock`, `review:created`
