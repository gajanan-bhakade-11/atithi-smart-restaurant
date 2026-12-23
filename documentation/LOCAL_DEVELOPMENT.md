# Local Development Guide

## Prerequisites
- **Node.js** v20+ (tested on Node v26.13.1)
- **npm** v10+ (on Windows PowerShell with restricted script policies, use `npm.cmd`)
- **MongoDB Atlas URI** *or* use built-in `USE_IN_MEMORY_DB=true` for instant zero-dependency local runs

---

## 1. Install Workspace Dependencies
From the repository root (`atithi-smart-restaurant/`):
```powershell
npm.cmd install
npm.cmd run build:shared
```

## 2. Configure Local `.env` Files
Create `backend/.env` from `backend/.env.example`:
```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000
ALLOWED_ORIGINS=http://localhost:3000
USE_IN_MEMORY_DB=true
JWT_SECRET=local_dev_jwt_secret_change_before_prod
QR_HMAC_SECRET=local_dev_qr_secret_change_before_prod
RAZORPAY_MODE=test
```
Create `frontend/.env.local` from `frontend/.env.example`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

## 3. Start Backend & Frontend
Terminal 1 (Backend + Socket.IO on `:5000`):
```powershell
npm.cmd run dev:backend
```
*(When `USE_IN_MEMORY_DB=true` or DB is empty, the server automatically seeds initial roles, tables, QR tokens, and sample menu data.)*

Terminal 2 (Frontend Next.js on `:3000`):
```powershell
npm.cmd run dev:frontend
```

## 4. Test the Complete Flow Locally
1. Open `http://localhost:3000` to view the customer website.
2. Open `http://localhost:3000/staff-login` and sign in as Admin (`admin@atithi.local` — see `ADMIN_SETUP.md`).
3. Go to **Tables & QR Codes**, click **View QR** on `Table 01`, and click **Test QR Link** to simulate scanning Table 01's QR code!
4. Add dishes to the cart, proceed to `/checkout`, test **Pay Online (Razorpay Test Mode)** or **Pay at Counter**, and watch the order appear live with a chime on `http://localhost:3000/kitchen`!
5. Update order status in `/kitchen` (`Accept` → `Preparing` → `Ready` → `Served`) and watch `/track/[orderNumber]` update in real time!
6. Once `Served`, click **Rate Your Experience** to submit honest feedback, then moderate & approve it inside `/admin`!

## 5. Automated Test Commands
```powershell
npm.cmd run test:backend
npm.cmd run test:frontend
```
