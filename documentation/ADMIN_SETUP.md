# Admin Setup & Operations Guide

## 1. Initial Seeded Staff Accounts
When the seed script runs (`npm run seed`), the following development/onboarding accounts are created if absent:

| Role | Email | Default Password (Change Immediately!) |
| :--- | :--- | :--- |
| **Super Admin** | `admin@atithi.local` | `AtithiAdmin@2026` *(or `SEED_ADMIN_PASSWORD`)* |
| **Manager** | `manager@atithi.local` | `AtithiAdmin@2026` *(or `SEED_ADMIN_PASSWORD`)* |
| **Kitchen Staff** | `kitchen@atithi.local` | `AtithiKitchen@2026` *(or `SEED_KITCHEN_PASSWORD`)* |

> **Security Requirement:** Sign in at `/staff-login` and change these passwords immediately via `POST /api/auth/change-password` before deploying publicly.

---

## 2. Configure Real Restaurant Details (Latur)
The seeded restaurant profile intentionally marks business contact info and menu prices as sample/configurable placeholders (`isContactConfigured: false`, `isSampleData: true`):
1. Open `/admin` → **Restaurant Settings**.
2. Enter the official Latur street address, verified restaurant phone number, contact email, GST percentage (e.g. `5%`), and store timings.
3. Save Settings — this updates the customer website footer, location card, and AI Concierge live context immediately.

---

## 3. Replace Sample Menu & Print Table QR Standees
1. Go to `/admin` → **Menu & Categories** to customize or replace sample dishes, upload real food photos (stored in Cloudinary when configured), and configure add-ons.
2. Go to `/admin` → **Tables & QR Codes**:
   - Create additional dining tables if needed (`T09`, `T10`, etc.).
   - Click **View QR** → **Print Standee** or **Download PNG** to place QR codes on physical tables.
   - If a QR standee is damaged or needs invalidation, click **Regenerate Token** — the old QR link is immediately revoked.

---

## 4. Enabling Live Integrations
- **Razorpay**: Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, test end-to-end with `RAZORPAY_MODE=test`, then switch to `RAZORPAY_MODE=live`.
- **WhatsApp Cloud API**: Set `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_ADMIN_PHONE` and create approved Meta message templates matching `atithi_order_confirmation`, `atithi_payment_receipt`, `atithi_order_preparing`, `atithi_order_ready`, `atithi_feedback_request`, `atithi_admin_new_order`, `atithi_admin_payment_failed`, `atithi_low_stock_alert`, and `atithi_daily_sales_summary`.
- **n8n**: Import `n8n/atithi-workflows.json` into your n8n instance and paste its webhook URL into `N8N_WEBHOOK_URL`.
- **Gemini AI**: Set `GEMINI_API_KEY` in `backend/.env` to activate live Gemini responses grounded in your MongoDB menu and store details.
