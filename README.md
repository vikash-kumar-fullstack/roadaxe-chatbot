# RoadxBot: WhatsApp Automation + IndiaMART CRM System

This repository contains the backend and dashboard single-page application for the Indoor Axe Metal Bot.

## 🚀 Production Quick Start (Docker Compose)

The setup is fully containerized and builds all backend and frontend React components automatically without manual host-side compilation.

### Step 1: Prepare Environment Settings
Create a `.env` file in the root directory and populate it with required production secrets:
```ini
MONGO_URI=mongodb+srv://...
WHATSAPP_TOKEN=EAAL...
WHATSAPP_PHONE_ID=...
VERIFY_TOKEN=...
GEMINI_API_KEY=...
ADMIN_USER=admin
ADMIN_PASS=secure_admin_password_here
EXECUTIVE_NUMBER=+91...
PORT=3000
AI_PROVIDER=gemini
APP_BASE_URL=https://...
APP_SECRET=...
INDIAMART_SECRET=...
```

### Step 2: Spin Up the Stack
Run:
```bash
docker compose up -d --build
```
This builds and launches:
1. **app:** The Node.js production service listening on port `3000` (serving `/health` and `/admin-panel`).
2. **db:** A containerized MongoDB database with volume persistence.
3. **redis:** A Redis caching server with volume persistence.

---

## ⚡ Operations Checklist

### 1. Build Verification
To test and rebuild the React dashboard static assets manually outside Docker:
```bash
rm -rf dashboard/dist
cd dashboard
npm install
npm run build
cd ..
npm start
```
Check:
* Health Status: `GET http://localhost:3000/health` (Returns `200 OK`)
* Control Panel: `GET http://localhost:3000/admin-panel` (Log in with your basic auth credentials)

### 2. Secrets Rotation (Zero-Downtime)
To rotate credentials (such as `ADMIN_PASS`, `WHATSAPP_TOKEN`, or `GEMINI_API_KEY`):
1. Update the values in `.env`.
2. Reload/recreate the application container without affecting MongoDB or Redis volumes:
   ```bash
   docker compose up -d --no-deps --build app
   ```
The system will rebuild with the updated credentials and resume operations immediately.

### 3. Catalog Rollbacks
The admin settings panel under `/admin-panel` keeps a history list of all uploaded catalog version states.
To rollback:
1. Navigate to the **Company Settings** tab on the dashboard panel.
2. Select the target catalog version from the **Rollback Catalog Version** select list.
3. Click **Rollback**. The active version updates immediately, forcing all customer catalog downloads to point to the selected historical version (fully bypassing cache).

### 4. Admin Lockout Recovery
If you disable the dashboard (`featureFlags.dashboardEnabled = false`), accessing `/admin` or `/admin-panel` is blocked.
To re-enable it and prevent lockout, you can send an authorized configuration PATCH request directly via curl or postman:
```bash
curl -X PATCH http://localhost:3000/admin/settings \
  -u admin:your_admin_password \
  -H "Content-Type: application/json" \
  -d '{"featureFlags": {"dashboardEnabled": true}}'
```
This bypasses the disabled block for settings updates and restores control panel access.
