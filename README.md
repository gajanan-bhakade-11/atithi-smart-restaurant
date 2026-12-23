# Atithi Smart Restaurant Platform
**QR Ordering, Online Payments, Kitchen Display System, Admin Dashboard & AI Hospitality Assistant**  
Built for **Atithi Restaurant, Latur, Maharashtra, India**.

---

## Architecture Overview

Atithi Smart Restaurant connects four integrated modules over a unified Node.js/Express + Socket.IO + MongoDB backend:

1. **Customer-Facing Website & Digital Dining App** (`frontend/` — Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons):
   - Luxury editorial homepage with configurable restaurant profile, featured dishes, 11 dynamic food categories, active offers, verified reviews, gallery, and reservation/banquet enquiry form.
   - Dynamic Digital Food Menu with search, Veg filter, category filter, price sorting, add-ons, customizations, and server-validated persistent cart.
   - Verified QR Table Ordering (`/order/[tableNumber]?token=...`) with cryptographic backend table token validation.
   - Checkout supporting Razorpay Online Payments (UPI, Cards, Netbanking + safe Test-Mode simulation) and Pay at Counter.
   - Real-Time Order Tracking (`/track/[orderNumber]`) via Socket.IO and honest post-meal Review submission (`/feedback/[orderNumber]`).
   - Grounded Gemini AI Hospitality Concierge widget backed strictly by live MongoDB data.

2. **Restaurant Admin Dashboard** (`/admin`):
   - Live metrics (Today's orders, total sales, pending/completed/cancelled orders, AOV, best-selling dishes, recent transactions).
   - Order lifecycle management, Menu/Category/Add-on CRUD with Cloudinary/local image upload, Table & QR Code generator/printer/rotator, Payment & Refund tracking, Customer profiles, Review moderation & replies, Coupons, Inventory stock & low-stock alerts, Banquet enquiries, Sales reports & CSV export, Automation logs, and Configurable Restaurant Settings.

3. **Kitchen Display System (KDS)** (`/kitchen`):
   - Dedicated real-time kitchen queue over Socket.IO with Web Audio chime alerts, color-coded order cards, ticking elapsed preparation timers, priority badges (`NORMAL`, `HIGH`, `RUSH`), and strict role isolation (no access to financial or admin settings).

4. **Automation & Notification Engine** (`backend/src/integrations/`, `n8n/`):
   - WhatsApp Business Cloud API template notifications (with built-in Development Notification Adapter logging every alert cleanly when live WhatsApp credentials are absent).
   - Signed n8n webhook dispatcher for external workflows (order confirmation, payment receipt/failure, kitchen ready, feedback link, low-stock alerts, daily sales summaries).

---

## Project Directory Structure

```text
atithi-smart-restaurant/
├── shared/                 # Shared TypeScript enums, DTOs, Socket event names & status transitions
├── backend/
│   ├── src/
│   │   ├── config/         # Environment loader & MongoDB / in-memory DB connection
│   │   ├── models/         # 19 Mongoose schemas with indexes and snapshots
│   │   ├── controllers/    # Request handlers grouped by API domain
│   │   ├── routes/         # Express REST routes (/api/*)
│   │   ├── middleware/     # JWT auth, RBAC, Zod validation, sanitization, rate limiting, Multer upload
│   │   ├── services/       # Pricing, QR verification, order lifecycle, notifications, analytics, audit
│   │   ├── integrations/   # Razorpay, WhatsApp Cloud API, n8n, Gemini AI, Cloudinary
│   │   ├── sockets/        # Socket.IO server & rooms (kitchen, admin, order, table)
│   │   ├── seed/           # Idempotent sample seed data (clearly flagged isSampleData)
│   │   └── utilities/      # Logger, crypto/HMAC, pagination, CSV export, sanitization
│   └── tests/              # Supertest + Vitest + mongodb-memory-server E2E & security suite
├── frontend/
│   ├── public/images/      # Curated culinary & restaurant photography + custom illustrations
│   ├── src/app/            # Next.js App Router pages (/, /menu, /order/[table], /checkout, /track/[id], /feedback/[id], /kitchen, /admin, /staff-login)
│   ├── src/components/     # Navbar, Footer, CartDrawer, DishCard, DishDetailModal, AIChatWidget, Admin tabs
│   ├── src/context/        # AuthContext & CartContext
│   └── src/lib/            # API client, Socket.IO hook, INR & status formatters
├── n8n/                    # Exportable n8n automation workflow JSON
├── documentation/          # API, Database, Local Dev, Deployment, and Admin guides
├── .env.example            # Complete environment variable template
└── render.yaml             # Render backend deployment blueprint
```

---

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   - Copy `.env.example` to `backend/.env` and `frontend/.env.local`.
   - For zero-setup offline evaluation, set `USE_IN_MEMORY_DB=true` in `backend/.env` (or provide your MongoDB Atlas `MONGODB_URI`).
3. **Build shared types & run development servers**:
   ```bash
   npm run build:shared
   npm run dev:backend
   npm run dev:frontend
   ```
4. **Run automated test suites**:
   ```bash
   npm run test:backend
   npm run test:frontend
   ```

See the `documentation/` directory for full setup, API reference, database architecture, admin setup, and Vercel/Render deployment guides.
