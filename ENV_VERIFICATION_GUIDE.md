# 📋 RoadXBot Environment Variables Verification Guide

This guide provides step-by-step verification procedures for each environment variable configured in your `.env` file. Following this checklist ensures that all external integrations—**Meta WhatsApp Business API**, **IndiaMART Seller Panel**, **Google Gemini AI**, and your **MongoDB Database**—are authenticated and functioning correctly.

---

## 🛠️ Verification Checklist Dashboard

| Variable Name | Category | Primary Source Portal | Verification Status Check |
| :--- | :--- | :--- | :--- |
| `MONGO_URI` | Database | [MongoDB Atlas](https://cloud.mongodb.com) | Server log: `✅ MongoDB connected` |
| `WHATSAPP_TOKEN` | Meta API | [Meta Business Settings](https://business.facebook.com) | HTTP `GET /me` test via Curl |
| `WHATSAPP_PHONE_ID` | Meta API | [Meta Developer App Console](https://developers.facebook.com) | Outbound test message Curl |
| `VERIFY_TOKEN` | Meta Hook | Developer's Choice (Matched in Meta Console) | Successful Webhook Registration handshake |
| `APP_SECRET` | Security | [Meta Developer App Console](https://developers.facebook.com) | Incoming message signature check (`X-Hub-Signature-256`) |
| `INDIAMART_SECRET`| IndiaMART | [IndiaMART Seller Panel](https://seller.indiamart.com) | Push webhook payload test with key |
| `GEMINI_API_KEY` | AI Engine | [Google AI Studio](https://aistudio.google.com) | Text generation completion test via API Curl |
| `AI_PROVIDER` | AI Engine | Setting (default `gemini`) | Server initialization check |
| `WHATSAPP_MODE` | Bot Config | Setting (default `real`) | Server initialization check |
| `APP_BASE_URL` | Routing | Ngrok URL / Public URL (e.g. `https://xxx.ngrok-free.dev`) | Catalog download link accessibility |
| `PORT` | Routing | Server configuration | Port listening check |
| `EXECUTIVE_NUMBER`| Sales Config | Representative Contact Number | Verification of call/sales handoff notification routing |
| `ADMIN_USER` | Dashboard | Web admin username (basic auth) | Verification of dashboard/admin routes access |
| `ADMIN_PASS` | Dashboard | Web admin password (basic auth) | Verification of dashboard/admin routes access |

---

## 🔑 Detailed Verification Procedures

### 1. Meta WhatsApp Business API Credentials

#### 🟢 `WHATSAPP_TOKEN`
* **Role:** A permanent System User Access Token generated to authenticate outbound requests to the Meta Graph API.
* **How to Find/Retrieve It:**
  1. Open the [Meta Business Suite Settings](https://business.facebook.com/settings/).
  2. In the left panel, under **Users**, click **System Users**.
  3. Select the system user dedicated to this bot. *Ensure the System User has the "Admin" role.*
  4. Under **Assigned Assets**, confirm that your WhatsApp Business Account is assigned with full control access.
  5. Click **Generate New Token**, select your application from the dropdown.
  6. Check the permissions: `whatsapp_business_messaging` and `whatsapp_business_management`.
  7. Click **Generate Token**. **Copy and save this token immediately**; Meta will not display it again.
* **How to Verify:**
  Run the following terminal command (replace `YOUR_WHATSAPP_TOKEN` with the token):
  ```bash
  curl -X GET "https://graph.facebook.com/v20.0/me?access_token=YOUR_WHATSAPP_TOKEN"
  ```
  * **Success Criteria:** If the token is valid, Meta returns a JSON structure containing the application name, ID, and user profile metadata.
  * **Troubleshooting:** If it returns `401 Unauthorized` or an expired token error, re-generate a new permanent token using the steps above.

---

#### 🟢 `WHATSAPP_PHONE_ID`
* **Role:** The specific API identifier for the phone number sending messages.
* **How to Find/Retrieve It:**
  1. Log into the [Meta Developer Console](https://developers.facebook.com/).
  2. Click on your WhatsApp Integration App.
  3. On the left sidebar menu, expand **WhatsApp** and click **API Setup**.
  4. In the main panel, under **Send and receive messages**, locate the **Phone number ID** (this is a long string of numbers, different from your physical phone number).
* **How to Verify:**
  Send a manual raw WhatsApp message from the console, or run this curl command in your terminal:
  ```bash
  curl -X POST "https://graph.facebook.com/v20.0/YOUR_WHATSAPP_PHONE_ID/messages" \
    -H "Authorization: Bearer YOUR_WHATSAPP_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"messaging_product\": \"whatsapp\", \"to\": \"YOUR_MOBILE_NUMBER_WITH_COUNTRY_CODE\", \"type\": \"text\", \"text\": {\"body\": \"Hello from RoadXBot setup!\"}}"
  ```
  *(Example: Send to `919999999999` for India)*
  * **Success Criteria:** Your target phone number receives the message, and the terminal output displays `{"messaging_product": "whatsapp", "contacts": [...], "messages": [{"id": "wamid.HB..."}]}`.
  * **Troubleshooting:** Make sure you use the Phone Number ID, not the WhatsApp Business Account ID.

---

#### 🟢 `VERIFY_TOKEN`
* **Role:** A secret verification string you define so that Meta can trust your server's endpoint callback when setting up Webhooks.
* **How to Find/Retrieve It:**
  * This is an arbitrary value that you create yourself and set in your `.env` file (e.g., `verify_wa_123`).
* **How to Match in Meta:**
  1. In the [Meta Developer Console](https://developers.facebook.com/), navigate to **WhatsApp** ➔ **Configuration**.
  2. Click **Edit** next to Webhook configuration.
  3. Under **Callback URL**, input: `https://your-ngrok-domain.ngrok-free.dev/webhook` (matching your active ngrok/public server path).
  4. Under **Verify Token**, paste the exact token string you set in your `.env`.
  5. Click **Verify and Save**.
  * **Success Criteria:** Meta sends a verification request to your server, your server replies with the challenge parameter, and the configuration is successfully saved in the Meta Developer Console.
  * **Troubleshooting:** Ensure your backend server is active and the Ngrok tunnel is open and running on the port configured in `.env`.

---

#### 🟢 `APP_SECRET`
* **Role:** The cryptographic secret key of your Facebook App, used by your server to compute the expected SHA256 HMAC of incoming webhook payloads to verify they originate from Meta.
* **How to Find/Retrieve It:**
  1. In the [Meta Developer Console](https://developers.facebook.com/), open your application dashboard.
  2. On the left sidebar menu, click **App Settings** ➔ **Basic**.
  3. Find the **App Secret** field and click **Show** (you will be prompted to enter your Facebook account password).
  4. Copy this string and paste it into your `.env` file.
* **How to Verify:**
  When a webhook payload is received, the server logs should execute without signature warnings.
  * **Failure Behavior:** If the server prints `Unauthorized: WhatsApp Signature mismatch` or ignores incoming WhatsApp user messages, the `APP_SECRET` is wrong.
  * **Troubleshooting:** Copy-paste the exact string from the App settings basic page without trailing or leading whitespaces.

---

### 2. IndiaMART Webhook Credentials

#### 🟢 `INDIAMART_SECRET`
* **Role:** An authorization key passed in IndiaMART push webhook queries to verify that the lead data pushed to your endpoint is coming from your IndiaMART Seller panel.
* **How to Find/Retrieve It:**
  1. Log into your [IndiaMART Seller Panel](https://seller.indiamart.com/).
  2. Go to **Lead Manager** ➔ **Settings** ➔ **Webhooks** or API Integration settings.
  3. Read or generate the **Secret Key / Webhook Token** from the integration panel.
  4. Paste this secret in your `.env` file under `INDIAMART_SECRET`.
* **How to Verify:**
  Send a mock HTTP POST request to your running server via terminal:
  ```bash
  curl -X POST "http://localhost:3000/indiamart-lead?secret=YOUR_INDIAMART_SECRET" \
    -H "Content-Type: application/json" \
    -d "{\"SENDER_MOBILE\": \"919999900000\", \"SENDER_NAME\": \"Test Client\", \"QUERY_TIME\": \"2026-06-21 12:00:00\"}"
  ```
  *(Adjust the port and domain if you are testing on Ngrok or a different port)*
  * **Success Criteria:** The server responds with `{"success":true,"queued":true}`.
  * **Failure Behavior:** If you get a `401 Unauthorized: Invalid IndiaMART secret` error, the secret key in the request query does not match the key in `.env`.

---

### 3. Google Gemini AI Engine Settings

#### 🟢 `GEMINI_API_KEY`
* **Role:** The credential key to access Google AI Studio and run conversational queries using Google Gemini LLM models.
* **How to Find/Retrieve It:**
  1. Open the [Google AI Studio Console](https://aistudio.google.com/).
  2. Click on **Get API Key** on the left menu.
  3. Click **Create API Key**.
  4. Copy this key into your `.env` file under `GEMINI_API_KEY`.
* **How to Verify:**
  Submit a direct command line test query using Curl:
  ```bash
  curl -H "Content-Type: application/json" \
    -d "{\"contents\":[{\"parts\":[{\"text\":\"Test check. Output OK.\"}]}]}" \
    -X POST "https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=YOUR_GEMINI_API_KEY"
  ```
  * **Success Criteria:** The response JSON returns text candidates representing the output generated by the Gemini model.
  * **Failure Behavior:** If it returns `400 Bad Request` or an Invalid Key error, verify that the API Key has not been deleted or restricted.

#### 🟢 `AI_PROVIDER`
* **Role:** Configures the engine to route calls to Google Gemini.
* **Values:** `gemini`.

---

### 4. Database & Server Custom Settings

#### 🟢 `MONGO_URI`
* **Role:** The MongoDB connection string used by Mongoose to connect your application to your database database/cluster.
* **How to Find/Retrieve It:**
  1. Log into your [MongoDB Atlas Console](https://cloud.mongodb.com/).
  2. Select your Project and go to **Database** under the Deployment menu.
  3. Click the **Connect** button next to your database cluster.
  4. Click on **Drivers** (usually under Node.js option).
  5. Copy the connection string.
  6. **Crucial:** Replace `<password>` inside the connection string with the password of your database user (configured under *Database Access* in MongoDB Atlas, not your login password).
* **How to Verify:**
  Start your application (`npm start` or equivalent).
  * **Success Criteria:** The logs should print: `✅ MongoDB connected`.
  * **Troubleshooting:**
    * If the server hangs or logs network errors, check if your current IP address is whitelisted in **Network Access** in the MongoDB Atlas Console (allow all IPs `0.0.0.0/0` if testing from dynamic connections).
    * Double check that special characters in passwords (like `@`, `#`, `/`) are properly URI-encoded, or create a password containing only alphanumeric characters.

#### 🟢 `PORT`
* **Role:** The TCP port configuration on which the backend server hosts the bot and dashboard APIs.
* **Default:** `3000` (can be changed to `5000` or others if port 3000 is occupied).
* **How to Verify:** Look for `server listening on port XXX` in startup logs.

#### 🟢 `APP_BASE_URL`
* **Role:** The base public URL of your server. This URL is used to build absolute links for WhatsApp documents and assets (such as catalogue PDFs).
* **How to Match:**
  * For local development, copy the active Ngrok URL (e.g. `https://xxxx-xxxx.ngrok-free.dev`).
  * For production, enter your public domain (e.g. `https://bot.indooraxemetal.com`).
  * Do **not** include a trailing slash `/` at the end of the URL.

#### 🟢 `EXECUTIVE_NUMBER`
* **Role:** The phone number of your representative receiving lead alerts when customers ask for human support.
* **Formatting:** Write with country code and leading `+` prefix (e.g. `+919999999999`).

#### 🟢 `ADMIN_USER` & `ADMIN_PASS`
* **Role:** Credentials for securing access to your dashboard administration panels (`/admin-panel` and `/admin/*` routes) via HTTP Basic Access Authentication.
* **How to Verify:** Open your browser to `/admin-panel`. A browser dialog will prompt you for a username and password. Enter `ADMIN_USER` and `ADMIN_PASS` to gain access.
