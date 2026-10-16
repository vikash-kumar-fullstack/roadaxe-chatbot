// config/envCheck.js

function checkEnv() {
  const required = [
    "MONGO_URI",
    "WHATSAPP_TOKEN",
    "VERIFY_TOKEN",
    "GEMINI_API_KEY",
    "APP_SECRET",
    "INDIAMART_SECRET",
    "ADMIN_USER",
    "ADMIN_PASS"
  ];

  // WHATSAPP_PHONE_ID or PHONE_NUMBER_ID is required
  const phoneId = process.env.WHATSAPP_PHONE_ID || process.env.PHONE_NUMBER_ID;
  const missing = [];

  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key);
    }
  }

  if (!phoneId) {
    missing.push("WHATSAPP_PHONE_ID (or PHONE_NUMBER_ID)");
  }

  if (missing.length > 0) {
    console.error("❌ Startup blocked");
    missing.forEach(key => console.error(`Missing ${key}`));
    process.exit(1);
  }

  // Set defaults for optional environment variables
  process.env.PORT = process.env.PORT || "3000";
  process.env.EXECUTIVE_NUMBER = process.env.EXECUTIVE_NUMBER || "+919999999999";
  process.env.AI_PROVIDER = process.env.AI_PROVIDER || "gemini";
  process.env.WHATSAPP_MODE = process.env.WHATSAPP_MODE || "real";
  process.env.APP_BASE_URL = process.env.APP_BASE_URL || `http://localhost:${process.env.PORT}`;

  if (process.env.APP_SECRET === "mock_app_secret_99") {
    console.warn("⚠️ WARNING: APP_SECRET is set to the default placeholder 'mock_app_secret_99'. Real WhatsApp webhooks will fail signature verification.");
  }
  if (process.env.INDIAMART_SECRET === "mock_indiamart_secret_88") {
    console.warn("⚠️ WARNING: INDIAMART_SECRET is set to the default placeholder 'mock_indiamart_secret_88'. IndiaMART webhooks will fail signature verification.");
  }

  console.log("✅ Environment validation check passed.");
}

module.exports = checkEnv;
