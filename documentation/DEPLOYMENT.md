# Production Deployment Guide (Vercel + Render + MongoDB Atlas)

## 1. Database: MongoDB Atlas
1. Create a production cluster in Mumbai (`ap-south-1`) for lowest latency to Latur, Maharashtra.
2. Copy the SRV `MONGODB_URI` connection string.
3. Run the initial seed once from local or a one-off job against the production URI (`USE_IN_MEMORY_DB=false`), then immediately change the default seeded staff passwords.

## 2. Backend: Render
1. Push this repository to GitHub/GitLab.
2. In Render, select **New Blueprint** (uses `render.yaml`) or **New Web Service**:
   - **Root Directory**: `.`
   - **Build Command**: `npm install && npm run build:shared && npm run build:backend`
   - **Start Command**: `npm --workspace=backend run start`
3. Set all required Environment Variables in Render:
   - `NODE_ENV=production`
   - `USE_IN_MEMORY_DB=false`
   - `MONGODB_URI`
   - `FRONTEND_URL=https://<your-vercel-domain>`
   - `ALLOWED_ORIGINS=https://<your-vercel-domain>`
   - `JWT_SECRET` (64+ random hex chars)
   - `QR_HMAC_SECRET` (64+ random hex chars)
   - `COOKIE_SECURE=true`
   - `RAZORPAY_MODE=test` (switch to `live` only after testing live checkout & webhooks)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_ADMIN_PHONE`
   - `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`
   - `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

## 3. Frontend: Vercel
1. Import repository in Vercel and set **Root Directory** to `frontend`.
   *(Ensure `shared/` is accessible via monorepo root install or set Root Directory to `.` with Build Command `npm run build:shared && npm run build:frontend` and Output Directory `frontend/.next`.)*
   Recommended Vercel monorepo config:
   - **Root Directory**: `.`
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build:shared && cd frontend && npm run build`
   - **Output Directory**: `frontend/.next`
2. Add Environment Variables in Vercel:
   - `NEXT_PUBLIC_API_URL=https://<your-render-backend>.onrender.com/api`
   - `NEXT_PUBLIC_SOCKET_URL=https://<your-render-backend>.onrender.com`
   - `NEXT_PUBLIC_SITE_URL=https://<your-vercel-domain>`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID=<your-razorpay-key-id>`

## 4. Razorpay Webhook Setup
1. In Razorpay Dashboard → **Developers → Webhooks**, add:
   - **Webhook URL**: `https://<your-render-backend>.onrender.com/api/payments/webhook`
   - **Secret**: Same value as `RAZORPAY_WEBHOOK_SECRET`
   - **Events**: `payment.captured`, `payment.failed`, `order.paid`
2. Test thoroughly in Razorpay Test Mode before flipping `RAZORPAY_MODE=live`.
