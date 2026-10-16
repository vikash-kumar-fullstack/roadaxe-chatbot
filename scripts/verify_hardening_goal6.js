// scripts/verify_hardening_goal6.js
require("dotenv").config();
const assert = require("assert");
const mongoose = require("mongoose");
const axios = require("axios");
const fs = require("fs");
const path = require("path");

process.env.PORT = "3002";
process.env.ADMIN_USER = "testadmin";
process.env.ADMIN_PASS = "testpass123!";
process.env.VERIFY_TOKEN = "test_verify_token";
process.env.INDIAMART_SECRET = "test_indiamart_secret";
process.env.APP_SECRET = "test_app_secret";
process.env.GEMINI_API_KEY = "test_gemini_key";

if (!process.env.MONGO_URI) {
  process.env.MONGO_URI = "mongodb://127.0.0.1:27017/roadxbot_test_hardening";
}

let totalAssertions = 0;
let passedAssertions = 0;

function check(val, msg) {
  totalAssertions++;
  try {
    assert.ok(val, msg);
    passedAssertions++;
    console.log(`  ✅ Assert passed: ${msg}`);
  } catch (err) {
    console.error(`  ❌ Assert failed: ${msg}`);
    throw err;
  }
}

function checkEqual(a, b, msg) {
  totalAssertions++;
  try {
    assert.strictEqual(a, b, msg);
    passedAssertions++;
    console.log(`  ✅ Assert passed: ${msg}`);
  } catch (err) {
    console.error(`  ❌ Assert failed: ${msg} (Expected: ${b}, Got: ${a})`);
    throw err;
  }
}

async function run() {
  console.log("🎬 STARTING GOAL 6 HARDENING & REVIEW VERIFICATION SUITE...");

  // Mock Redis if it's not running/available to test dashboard caching
  const queueService = require("../services/queue");
  console.log("ℹ️ Injecting mock Redis client for analytics caching check.");
  const cacheMap = new Map();
  const mockRedis = {
    get: async (key) => {
      console.log(`[MockRedis] GET key=${key}`);
      return cacheMap.get(key) || null;
    },
    set: async (key, val, mode, ttl) => {
      console.log(`[MockRedis] SET key=${key}`);
      cacheMap.set(key, val);
      return "OK";
    }
  };
  queueService.getRedisClient = () => mockRedis;

  // Boot server
  console.log("\n⚙️ Booting bot server on port 3002...");
  require("../index.js");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const Lead = require("../models/Lead");
  const CompanySettings = require("../models/CompanySettings");
  const MessageLog = require("../models/MessageLog");
  const Product = require("../models/Product");

  const baseUrl = "http://localhost:3002";
  const authHeader = "Basic " + Buffer.from("testadmin:testpass123!").toString("base64");
  const config = { headers: { Authorization: authHeader } };

  // Clear test DB records
  await Lead.deleteMany({});
  await CompanySettings.deleteMany({});
  await MessageLog.deleteMany({});
  await Product.deleteMany({});

  // Seed default settings
  await CompanySettings.create({
    companyName: "Indoor Axe Metal Pvt. Ltd.",
    company: { name: "Indoor Axe Metal Pvt. Ltd." },
    followUpTimings: { first: 2, second: 24, third: 72 },
    services: ["Fire Rated Doors"],
    ai: { enabled: true },
    featureFlags: {
      botEnabled: true,
      aiEnabled: true,
      followupsEnabled: true,
      maintenanceMode: false,
      dashboardEnabled: true
    },
    catalog: {
      version: 1,
      path: "seeded_v1.pdf",
      uploadedAt: new Date(),
      mediaId: "mock_media_id_v0",
      status: "ACTIVE"
    },
    catalogs: [
      {
        version: 1,
        path: "seeded_v1.pdf",
        uploadedAt: new Date(),
        mediaId: "mock_media_id_v0",
        status: "ACTIVE"
      }
    ]
  });

  const { loadCompanySettings } = require("../services/companyConfig");
  await loadCompanySettings(true);

  // ----------------------------------------------------
  // CHECK 1: dashboardEnabled flag blocks /admin and /admin-panel
  // ----------------------------------------------------
  console.log("\n🔒 CHECK 1: dashboardEnabled Feature Flag");
  
  // Set dashboardEnabled to false
  await axios.patch(`${baseUrl}/admin/settings`, {
    featureFlags: {
      botEnabled: true,
      aiEnabled: true,
      followupsEnabled: true,
      maintenanceMode: false,
      dashboardEnabled: false
    }
  }, config);
  await loadCompanySettings(true);

  // Try requesting settings
  try {
    await axios.get(`${baseUrl}/admin/settings`, config);
    check(false, "Should have thrown 403 Forbidden");
  } catch (err) {
    checkEqual(err.response?.status, 403, "GET /admin/settings returns 403 when dashboardEnabled is false");
  }

  // Restore dashboardEnabled via API (verifying lockout recovery)
  await axios.patch(`${baseUrl}/admin/settings`, {
    featureFlags: {
      botEnabled: true,
      aiEnabled: true,
      followupsEnabled: true,
      maintenanceMode: false,
      dashboardEnabled: true
    }
  }, config);
  await loadCompanySettings(true);

  let res = await axios.get(`${baseUrl}/admin/settings`, config);
  checkEqual(res.status, 200, "GET /admin/settings returns 200 after restoring dashboardEnabled to true");

  // ----------------------------------------------------
  // CHECK 2: botEnabled=false pauses message queue
  // ----------------------------------------------------
  console.log("\n⏸ CHECK 2: botEnabled Queue Pausing");

  // Disable bot
  await axios.patch(`${baseUrl}/admin/settings`, {
    featureFlags: {
      botEnabled: false,
      aiEnabled: true,
      followupsEnabled: true,
      maintenanceMode: false,
      dashboardEnabled: true
    }
  }, config);

  // Send message job to queue
  const { addJob } = require("../services/queue");
  const phoneNum = "919999999990";
  
  // Wait a moment for queue update
  await new Promise((resolve) => setTimeout(resolve, 500));

  // The queue should now be paused.
  // Let's add a job and check if it is NOT processed immediately
  await addJob("messageQueue", "whatsapp-message", {
    type: "whatsapp-message",
    message: { id: "test_msg_paused", from: phoneNum, text: { body: "hi" } },
    userName: "Paused User",
    correlationId: "test_paused"
  }, { jobId: "job_paused_1" });

  await new Promise((resolve) => setTimeout(resolve, 1500));

  // Let's check if the lead was NOT created/updated (or menu was not processed/outbound message not sent)
  let lead = await Lead.findOne({ phone: phoneNum });
  check(lead === null, "Lead is not created because messageQueue is paused");

  // Re-enable bot
  await axios.patch(`${baseUrl}/admin/settings`, {
    featureFlags: {
      botEnabled: true,
      aiEnabled: true,
      followupsEnabled: true,
      maintenanceMode: false,
      dashboardEnabled: true
    }
  }, config);

  // Wait for worker to resume and process job
  await new Promise((resolve) => setTimeout(resolve, 2000));

  lead = await Lead.findOne({ phone: phoneNum });
  check(lead !== null, "Lead is processed and created after resuming messageQueue");
  checkEqual(lead.status, "RESPONDED", "Lead status is RESPONDED after message queue processing");

  // ----------------------------------------------------
  // CHECK 3: Catalog Rollback Lifecycle
  // ----------------------------------------------------
  console.log("\n📚 CHECK 3: Catalog Rollback Lifecycle");

  // Mock upload media function to avoid real WhatsApp requests
  const mediaStore = require("../services/mediaStore");
  const originalUpload = mediaStore.uploadMediaFile;
  let uploadCounter = 1;
  mediaStore.uploadMediaFile = async (filePath) => {
    return `mock_media_id_v${uploadCounter++}`;
  };

  try {
    // Create a dummy file for multer upload
    const dummyPdf = path.join(__dirname, "dummy.pdf");
    fs.writeFileSync(dummyPdf, "%PDF-1.4 dummy catalog file", "utf8");

    // Helper to perform multipart upload
    const FormData = require("form-data");
    
    // Upload v2
    let form = new FormData();
    form.append("catalog", fs.createReadStream(dummyPdf));
    let uploadRes = await axios.post(`${baseUrl}/admin/catalog`, form, {
      headers: {
        ...config.headers,
        ...form.getHeaders()
      }
    });
    checkEqual(uploadRes.data.catalog.version, 2, "Successfully uploaded catalog v2");
    checkEqual(uploadRes.data.catalog.mediaId, "mock_media_id_v1", "Catalog v2 has correct mediaId");

    // Upload v3
    form = new FormData();
    form.append("catalog", fs.createReadStream(dummyPdf));
    uploadRes = await axios.post(`${baseUrl}/admin/catalog`, form, {
      headers: {
        ...config.headers,
        ...form.getHeaders()
      }
    });
    checkEqual(uploadRes.data.catalog.version, 3, "Successfully uploaded catalog v3");
    checkEqual(uploadRes.data.catalog.mediaId, "mock_media_id_v2", "Catalog v3 has correct mediaId");

    // Retrieve settings and check history
    let settingsDoc = await CompanySettings.findOne();
    checkEqual(settingsDoc.catalogs.length, 3, "catalogs history array contains 3 entries");
    
    // v2 should be ARCHIVED, v3 should be ACTIVE
    const v2Hist = settingsDoc.catalogs.find(c => c.version === 2);
    const v3Hist = settingsDoc.catalogs.find(c => c.version === 3);
    checkEqual(v2Hist.status, "ARCHIVED", "Version 2 is status ARCHIVED");
    checkEqual(v3Hist.status, "ACTIVE", "Version 3 is status ACTIVE");

    // Rollback to version 2
    let rollbackRes = await axios.post(`${baseUrl}/admin/catalog/rollback`, { version: 2 }, config);
    checkEqual(rollbackRes.data.catalog.version, 2, "Rollback API returns version 2");
    checkEqual(rollbackRes.data.catalog.mediaId, "mock_media_id_v1", "Active catalog rolled back to mock_media_id_v1");

    settingsDoc = await CompanySettings.findOne();
    checkEqual(settingsDoc.catalog.version, 2, "DB active catalog is version 2");
    checkEqual(settingsDoc.catalogs.find(c => c.version === 2).status, "ACTIVE", "Version 2 catalog status is now ACTIVE in history");
    checkEqual(settingsDoc.catalogs.find(c => c.version === 3).status, "ARCHIVED", "Version 3 catalog status is now ARCHIVED in history");

    // Clean up dummy pdf
    fs.unlinkSync(dummyPdf);
  } finally {
    mediaStore.uploadMediaFile = originalUpload;
  }

  // ----------------------------------------------------
  // CHECK 4: Redis Analytics Cache
  // ----------------------------------------------------
  console.log("\n⚡ CHECK 4: Redis Analytics Cache");
  
  // Make 10 consecutive dashboard calls
  const start = Date.now();
  for (let i = 0; i < 10; i++) {
    await axios.get(`${baseUrl}/admin/dashboard`, config);
  }
  const duration = Date.now() - start;
  console.log(`  ⏱ 10 dashboard requests resolved in ${duration}ms`);
  check(duration < 2500, "10 consecutive dashboard requests resolved extremely fast (cached)");

  // ----------------------------------------------------
  // CHECK 5: Audit logs immutability
  // ----------------------------------------------------
  console.log("\n🔒 CHECK 5: Audit Logs Immutability");

  // Get audit logs
  let auditRes = await axios.get(`${baseUrl}/admin/audit-logs`, config);
  checkEqual(auditRes.status, 200, "GET /admin/audit-logs works successfully");
  check(auditRes.data.logs.length > 0, "Audit logs list has entries recorded from settings update/catalog upload");

  // Send DELETE to /admin/audit-logs
  try {
    await axios.delete(`${baseUrl}/admin/audit-logs`, config);
    check(false, "DELETE /admin/audit-logs should have failed with 403");
  } catch (err) {
    checkEqual(err.response?.status, 403, "DELETE /admin/audit-logs returns 403 Forbidden");
  }

  // ----------------------------------------------------
  // CHECK 6: Product Soft Delete
  // ----------------------------------------------------
  console.log("\n🗑 CHECK 6: Product Soft Delete");

  // Create a product
  const prodRes = await axios.post(`${baseUrl}/admin/products`, {
    name: "Standard Safety Door",
    priceText: "₹8,000 / unit",
    description: "Strong wooden general safety door",
    priority: 10
  }, config);
  const prodId = prodRes.data.product._id;
  check(prodId, "Product created successfully");

  // Delete product
  const delRes = await axios.delete(`${baseUrl}/admin/products/${prodId}`, config);
  checkEqual(delRes.data.success, true, "DELETE /admin/products/:id returns success: true");

  // Check GET products
  const getProdsRes = await axios.get(`${baseUrl}/admin/products`, config);
  const found = getProdsRes.data.some(p => p._id === prodId);
  check(!found, "Product is not returned in active products GET list");

  // Verify in MongoDB
  const prodInDb = await Product.findById(prodId);
  check(prodInDb, "Product document still exists in MongoDB");
  checkEqual(prodInDb.isDeleted, true, "Product has isDeleted=true");
  check(prodInDb.deletedAt instanceof Date, "Product has deletedAt date set");

  console.log("\n=======================================================");
  console.log(`🏁 GOAL 6 HARDENING COMPLETED: ${passedAssertions} / ${totalAssertions} ASSERTIONS PASSED.`);
  console.log("=======================================================");

  await mongoose.connection.close();
  process.exit(0);
}

run().catch((err) => {
  console.error("❌ GOAL 6 HARDENING FAILED:", err);
  process.exit(1);
});
