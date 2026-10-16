// test_suite.js
require("dotenv").config();
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");
const axios = require("axios");

// Setup test environment ports and secrets
process.env.PORT = "3001";
process.env.ADMIN_USER = "testadmin";
process.env.ADMIN_PASS = "testpass123!";
process.env.VERIFY_TOKEN = "test_verify_token";
process.env.INDIAMART_SECRET = "test_indiamart_secret";
process.env.APP_SECRET = "test_app_secret";
process.env.GEMINI_API_KEY = "test_gemini_key";

// Use a local database name if possible, or fallback to the env check URI
if (!process.env.MONGO_URI) {
  process.env.MONGO_URI = "mongodb://127.0.0.1:27017/roadxbot_test_suite";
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

// Global intercepts for axios.post
const whatsappCalls = [];
const geminiCalls = [];

axios.post = async (url, data, config) => {
  if (url.includes("graph.facebook.com")) {
    whatsappCalls.push({ url, data, config });
    return { data: { success: true } };
  }
  if (url.includes("generativelanguage.googleapis.com")) {
    geminiCalls.push({ url, data, config });
    return {
      data: {
        candidates: [
          {
            content: {
              parts: [
                { text: "This is a mock response from Gemini AI. 🔥 *Mock Specs*." }
              ]
            }
          }
        ]
      }
    };
  }
  return { data: { success: true } };
};

// Helper for generating signatures
function generateSignature(bodyString) {
  const hash = crypto
    .createHmac("sha256", process.env.APP_SECRET)
    .update(bodyString)
    .digest("hex");
  return `sha256=${hash}`;
}

async function run() {
  console.log("🎬 STARTING COMPREHENSIVE REGRESSION SUITE (50+ ASSERTIONS)...");

  // ----------------------------------------------------
  // GROUP 1: Environment Variables Validation (5 assertions)
  // ----------------------------------------------------
  console.log("\n📁 GROUP 1: Environment Variables Validation");
  const checkEnv = require("./config/envCheck");
  
  // Test missing keys fails boot
  let exitCalled = false;
  let exitCode = null;
  const originalExit = process.exit;
  process.exit = (code) => {
    exitCalled = true;
    exitCode = code;
  };

  const oldMongo = process.env.MONGO_URI;
  delete process.env.MONGO_URI;
  checkEnv();
  checkEqual(exitCalled, true, "1. Fail startup if MONGO_URI is missing");
  checkEqual(exitCode, 1, "2. Exit code is 1 on environment check failure");
  process.env.MONGO_URI = oldMongo;

  // Restore exit
  exitCalled = false;
  process.exit = originalExit;

  // Test optional fallback assignments
  const oldPort = process.env.PORT;
  delete process.env.PORT;
  const oldExec = process.env.EXECUTIVE_NUMBER;
  delete process.env.EXECUTIVE_NUMBER;
  
  checkEnv();
  checkEqual(exitCalled, false, "3. Succeed verification when required keys present");
  checkEqual(process.env.PORT, "3000", "4. Fallback default PORT set to 3000");
  checkEqual(process.env.EXECUTIVE_NUMBER, "+919999999999", "5. Fallback default EXECUTIVE_NUMBER set to +919999999999");

  // Restore env
  process.env.PORT = "3001";
  process.env.EXECUTIVE_NUMBER = oldExec;

  // ----------------------------------------------------
  // BOOT SERVER
  // ----------------------------------------------------
  console.log("\n⚙️ Booting bot server for E2E integrations...");

  // Delete local fallback DBs before startup to ensure a clean state
  {
    const fallbackDbPath = path.join(__dirname, "services", "queue_fallback_db.json");
    if (fs.existsSync(fallbackDbPath)) fs.unlinkSync(fallbackDbPath);
    const lockDbPath = path.join(__dirname, "services", "lock_fallback_db.json");
    if (fs.existsSync(lockDbPath)) fs.unlinkSync(lockDbPath);
  }

  require("./index.js");
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const Lead = require("./models/Lead");
  const CompanySettings = require("./models/CompanySettings");

  // Clear test DB records
  await Lead.deleteMany({});
  await CompanySettings.deleteMany({});

  // Seed default settings
  await CompanySettings.create({
    companyName: "Indoor Axe Metal Pvt. Ltd.",
    company: { name: "Indoor Axe Metal Pvt. Ltd." },
    followUpTimings: { first: 0.1, second: 0.2, third: 0.5 },
    services: ["Fire Rated Doors", "Scientific Doors"],
    ai: { enabled: true }
  });

  const { loadCompanySettings } = require("./services/companyConfig");
  await loadCompanySettings(true); // force refresh company settings cache

  const baseUrl = "http://localhost:3001";
  const authHeader = "Basic " + Buffer.from("testadmin:testpass123!").toString("base64");

  // ----------------------------------------------------
  // GROUP 2: Basic Authentication and Access Control (5 assertions)
  // ----------------------------------------------------
  console.log("\n🛡️ GROUP 2: Basic Authentication and Access Control");

  // 1. Missing Auth
  let res = await fetch(`${baseUrl}/admin/settings`);
  checkEqual(res.status, 401, "6. GET /admin/settings returns 401 on missing auth");
  check(res.headers.get("www-authenticate"), "7. WWW-Authenticate header is sent on missing auth");

  // 2. Malformed Auth
  res = await fetch(`${baseUrl}/admin/settings`, {
    headers: { Authorization: "Bearer badtoken" }
  });
  checkEqual(res.status, 401, "8. GET /admin/settings returns 401 on bad auth header format");

  // 3. Invalid credentials
  res = await fetch(`${baseUrl}/admin/settings`, {
    headers: { Authorization: "Basic " + Buffer.from("admin:wrongpass").toString("base64") }
  });
  checkEqual(res.status, 401, "9. GET /admin/settings returns 401 on wrong credentials");

  // 4. Valid credentials
  res = await fetch(`${baseUrl}/admin/settings`, {
    headers: { Authorization: authHeader }
  });
  checkEqual(res.status, 200, "10. GET /admin/settings returns 200 with valid credentials");

  // ----------------------------------------------------
  // GROUP 3: Lead Schema & Validation (8 assertions)
  // ----------------------------------------------------
  console.log("\n📦 GROUP 3: Lead Schema & Validation");

  // 1. Successful creation
  let lead = await Lead.create({ phone: "919999900001", name: "Test User 1" });
  checkEqual(lead.phone, "919999900001", "11. Phone number saved correctly");
  checkEqual(lead.name, "Test User 1", "12. Name field saved correctly");

  // 2. Default values
  checkEqual(lead.isPaused, false, "13. Default isPaused should be false");
  checkEqual(lead.conversationState, "ACTIVE", "14. Default conversationState is ACTIVE");
  checkEqual(lead.followupCount, 0, "15. Default followupCount is 0");
  checkEqual(lead.templateSent, false, "16. Default templateSent is false");

  // 3. Unique constraint
  try {
    await Lead.create({ phone: "919999900001", name: "Duplicate" });
    check(false, "17. Unique phone constraint did not trigger error");
  } catch (err) {
    check(err.code === 11000 || err.message.includes("duplicate"), "17. Unique index on phone number works");
  }

  // 4. Enum validation
  try {
    await Lead.create({ phone: "919999900002", status: "INVALID_STATUS" });
    check(false, "18. Invalid status enum allowed database insert");
  } catch (err) {
    check(err.errors && err.errors.status, "18. Lead schema status enums validated correctly");
  }

  // ----------------------------------------------------
  // GROUP 4: IndiaMART Webhook Routing & Decoupling (6 assertions)
  // ----------------------------------------------------
  console.log("\n🔌 GROUP 4: IndiaMART Webhook Routing & Decoupling");

  const indiamartPayload = {
    RESPONSE: {
      SENDER_MOBILE: "+919999912345",
      SENDER_NAME: "IndiaMART User",
      QUERY_TIME: new Date().toISOString()
    }
  };

  // 1. Missing secret
  res = await fetch(`${baseUrl}/indiamart-lead`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(indiamartPayload)
  });
  checkEqual(res.status, 401, "19. Reject IndiaMART webhook without secret");

  // 2. Wrong secret
  res = await fetch(`${baseUrl}/indiamart-lead?secret=wrong`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(indiamartPayload)
  });
  checkEqual(res.status, 401, "20. Reject IndiaMART webhook with wrong secret");

  // 3. Decoupling Speed
  const startTime = Date.now();
  res = await fetch(`${baseUrl}/indiamart-lead?secret=test_indiamart_secret`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(indiamartPayload)
  });
  const duration = Date.now() - startTime;
  checkEqual(res.status, 200, "21. Return 200 OK on valid IndiaMART webhook");
  check(duration < 250, `22. Decoupled response returns quickly (${duration}ms < 250ms)`);

  const respData = await res.json();
  checkEqual(respData.queued, true, "23. Webhook returns queued=true status");

  // Wait a brief moment for worker to ingest it
  await new Promise((resolve) => setTimeout(resolve, 800));

  // 4. Skips invalid phone number
  res = await fetch(`${baseUrl}/indiamart-lead?secret=test_indiamart_secret`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ SENDER_MOBILE: "short", SENDER_NAME: "Bad User" })
  });
  const skippedResp = await res.json();
  checkEqual(skippedResp.skipped, true, "24. Skip webhook lead ingestion for invalid phone formats");

  // ----------------------------------------------------
  // GROUP 5: WhatsApp Webhook Signatures & Replay (6 assertions)
  // ----------------------------------------------------
  console.log("\n💬 GROUP 5: WhatsApp Webhook Signatures & Replay");

  const messagePayload = {
    entry: [{
      changes: [{
        value: {
          messages: [{
            id: "wamid.test_unique_id_101",
            from: "919999900003",
            text: { body: "Hi" }
          }],
          contacts: [{ profile: { name: "WA User" } }]
        }
      }]
    }]
  };
  const messageBodyStr = JSON.stringify(messagePayload);

  // 1. Missing signature
  res = await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: messageBodyStr
  });
  checkEqual(res.status, 401, "25. Reject WhatsApp webhook if X-Hub-Signature-256 header missing");

  // 2. Wrong signature
  res = await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": "sha256=invalid" },
    body: messageBodyStr
  });
  checkEqual(res.status, 401, "26. Reject WhatsApp webhook on signature hash mismatch");

  // 3. Valid signature
  whatsappCalls.length = 0;
  res = await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": generateSignature(messageBodyStr)
    },
    body: messageBodyStr
  });
  checkEqual(res.status, 200, "27. Accept WhatsApp webhook with valid cryptographic signature");

  // Wait for worker processing
  await new Promise((resolve) => setTimeout(resolve, 1500));
  check(whatsappCalls.length > 0, "28. Trigger WhatsApp automated reply on valid webhook ingestion");

  // 4. Replay protection (Same message ID)
  const previousCallsCount = whatsappCalls.length;
  res = await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": generateSignature(messageBodyStr)
    },
    body: messageBodyStr
  });
  checkEqual(res.status, 200, "29. Return 200 OK for replayed WhatsApp message webhook");

  await new Promise((resolve) => setTimeout(resolve, 500));
  checkEqual(whatsappCalls.length, previousCallsCount, "30. Do not process message or trigger replies on replayed message IDs");

  // 5. WhatsApp Delivery Status Callback verification
  const statusPayload = {
    entry: [{
      changes: [{
        value: {
          messaging_product: "whatsapp",
          statuses: [{
            id: "wamid.status_test_101",
            status: "delivered",
            recipient_id: "919999900003"
          }]
        }
      }]
    }]
  };
  const statusPayloadStr = JSON.stringify(statusPayload);
  res = await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": generateSignature(statusPayloadStr)
    },
    body: statusPayloadStr
  });
  checkEqual(res.status, 200, "30a. Return 200 OK for WhatsApp status webhook callback");
  
  // Wait a moment for DB update
  await new Promise((resolve) => setTimeout(resolve, 300));
  const leadWithStatus = await Lead.findOne({ phone: "919999900003" });
  checkEqual(leadWithStatus.messageStatus, "DELIVERED", "30b. Status callback updates messageStatus in DB to DELIVERED");

  // ----------------------------------------------------
  // GROUP 6: Queue Services and Workers (6 assertions)
  // ----------------------------------------------------
  console.log("\n⏳ GROUP 6: Queue Services and Workers");

  const queueService = require("./services/queue");
  checkEqual(typeof queueService.addJob, "function", "31. Queue service exports addJob");
  checkEqual(typeof queueService.registerWorker, "function", "32. Queue service exports registerWorker");

  // Enqueue a direct manual job in local mode
  const manualJobId = "manual_test_job_99";
  let jobProcessed = false;
  queueService.registerWorker("testQueue", async (job) => {
    checkEqual(job.data.param, "val", "33. Worker receives enqueued job parameters successfully");
    jobProcessed = true;
  }, { concurrency: 1 });

  await queueService.addJob("testQueue", "test-job", { param: "val" }, { jobId: manualJobId });
  await new Promise((resolve) => setTimeout(resolve, 500));
  checkEqual(jobProcessed, true, "34. Worker triggers callback to process job asynchronously");

  // Assert local queue file persistence exists
  const fallbackDbPath = path.join(__dirname, "services", "queue_fallback_db.json");
  check(fs.existsSync(fallbackDbPath), "35. Queue fallback databases are created in local dev mode");

  const queueData = JSON.parse(fs.readFileSync(fallbackDbPath, "utf8"));
  checkEqual(queueData.testQueue.length, 0, "36. Completed jobs are pruned from the persisted queue file");

  // ----------------------------------------------------
  // GROUP 7: Distributed Mutex Locking (6 assertions)
  // ----------------------------------------------------
  console.log("\n🔒 GROUP 7: Distributed Mutex Locking");

  const { acquireLock, releaseLock } = require("./services/queue");
  const lockKey = "lock:regression_test";

  // Cleanup old locks
  await releaseLock(lockKey);

  // 1. Acquire
  let gotLock = await acquireLock(lockKey, 1000);
  checkEqual(gotLock, true, "37. Acquire lock when free");

  // 2. Reject
  gotLock = await acquireLock(lockKey, 1000);
  checkEqual(gotLock, false, "38. Reject lock acquisition if already locked");

  // 3. Release and re-acquire
  await releaseLock(lockKey);
  gotLock = await acquireLock(lockKey, 1000);
  checkEqual(gotLock, true, "39. Able to acquire lock after manual releaseLock");

  // 4. Persistence check
  const lockDbPath = path.join(__dirname, "services", "lock_fallback_db.json");
  check(fs.existsSync(lockDbPath), "40. Locks are persisted locally in lock_fallback_db.json");
  
  const locksMap = JSON.parse(fs.readFileSync(lockDbPath, "utf8"));
  check(locksMap[lockKey] > Date.now(), "41. Persisted lock expiry timestamp is set in the future");

  // 5. TTL automatic recovery
  await releaseLock(lockKey);
  await acquireLock(lockKey, 400); // 400ms TTL
  await new Promise((resolve) => setTimeout(resolve, 600)); // wait 600ms
  
  gotLock = await acquireLock(lockKey, 1000);
  checkEqual(gotLock, true, "42. Lock automatically recovers after TTL expiry");
  await releaseLock(lockKey);

  // ----------------------------------------------------
  // GROUP 8: AI Chatbot Router Logic & State Machine (6 assertions)
  // ----------------------------------------------------
  console.log("\n🤖 GROUP 8: AI Chatbot Router Logic & State Machine");

  const testMobile = "919999900088";
  await Lead.deleteMany({ phone: testMobile });

  const sendWaMessage = async (body) => {
    const payload = {
      entry: [{
        changes: [{
          value: {
            messages: [{
              id: "wamid.wa_" + crypto.randomBytes(6).toString("hex"),
              from: testMobile,
              text: { body }
            }],
            contacts: [{ profile: { name: "Router User" } }]
          }
        }]
      }]
    };
    await fetch(`${baseUrl}/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Hub-Signature-256": generateSignature(JSON.stringify(payload))
      },
      body: JSON.stringify(payload)
    });
  };

  // 1. Menu option triggers (START)
  whatsappCalls.length = 0;
  await sendWaMessage("START");
  
  let testLead;
  for (let i = 0; i < 40; i++) {
    testLead = await Lead.findOne({ phone: testMobile });
    if (testLead && testLead.status === "RESPONDED" && testLead.isPaused === false) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  checkEqual(testLead.status, "RESPONDED", "43. START keyword sets status to RESPONDED");
  checkEqual(testLead.isPaused, false, "44. START keyword clears isPaused flag");

  // 2. STOP keyword triggers
  whatsappCalls.length = 0;
  await sendWaMessage("STOP");
  
  for (let i = 0; i < 40; i++) {
    testLead = await Lead.findOne({ phone: testMobile });
    if (testLead && testLead.status === "OPTED_OUT" && testLead.isPaused === true) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  checkEqual(testLead.status, "OPTED_OUT", "45. STOP keyword sets status to OPTED_OUT");
  checkEqual(testLead.isPaused, true, "46. STOP keyword pauses lead automation (isPaused=true)");

  // 3. Option 4 trigger
  await sendWaMessage("START"); // Opt back in
  for (let i = 0; i < 40; i++) {
    testLead = await Lead.findOne({ phone: testMobile });
    if (testLead && testLead.isPaused === false) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  
  whatsappCalls.length = 0;
  await sendWaMessage("4");
  
  for (let i = 0; i < 40; i++) {
    testLead = await Lead.findOne({ phone: testMobile });
    if (testLead && testLead.status === "INTERESTED") {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  checkEqual(testLead.status, "INTERESTED", "47. Option 4 sets lead status to INTERESTED");

  // 4. Gemini Redirect trigger
  geminiCalls.length = 0;
  await sendWaMessage("Can you tell me details about CBRI certified doors?");
  
  for (let i = 0; i < 40; i++) {
    if (geminiCalls.length > 0) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  check(geminiCalls.length > 0, "48. Unmatched user question is routed to Gemini API engine");

  // ----------------------------------------------------
  // GROUP 9: Inactivity Session Timeout & Follow-ups (6 assertions)
  // ----------------------------------------------------
  console.log("\n⏰ GROUP 9: Inactivity Session Timeout & Follow-ups");

  const timeoutMobile = "919999900099";
  await Lead.deleteMany({ phone: timeoutMobile });
  
  let tLead = await Lead.create({
    phone: timeoutMobile,
    name: "Timeout User",
    status: "RESPONDED",
    conversationState: "ACTIVE",
    lastMessageAt: new Date(Date.now() - 31 * 60 * 1000) // Inactive 31 mins ago
  });

  // 1. Session timeout transitions
  const runSessionTimeout = require("./scheduler/sessionTimeout");
  await runSessionTimeout();

  tLead = await Lead.findOne({ phone: timeoutMobile });
  checkEqual(tLead.conversationState, "TIMED_OUT", "49. Session Timeout scheduler sets state to TIMED_OUT on inactive session");
  checkEqual(tLead.status, "RESPONDED", "50. Session Timeout leaves business status unaffected");

  // 2. Follow-up timings check
  // Set lastMessageAt to 45 mins ago (due for follow up 1, since timing is 30 mins)
  tLead.lastMessageAt = new Date(Date.now() - 45 * 60 * 1000);
  tLead.followupCount = 0;
  await tLead.save();

  // Mock working hours check in followups (forces business hours checks to bypass/allow execution)
  const runFollowups = require("./scheduler/followups");
  
  const originalGetUTCHours = Date.prototype.getUTCHours;
  Date.prototype.getUTCHours = function() {
    return 10; // 10 AM IST is inside working hours (9 AM - 5 PM)
  };

  try {
    whatsappCalls.length = 0;
    await runFollowups();

    tLead = await Lead.findOne({ phone: timeoutMobile });
    checkEqual(tLead.followupCount, 1, "51. Follow-up scheduler increments count on execution");
    checkEqual(whatsappCalls.length, 1, "52. Dispatches follow-up WhatsApp message to lead");

    // 3. Switch to templates after 24h
    // Inactive for 25 hours
    tLead.lastMessageAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
    tLead.followupCount = 1; // Due for follow-up 2 (timing is 120 mins = 2h)
    await tLead.save();

    whatsappCalls.length = 0;
    await runFollowups();

    checkEqual(whatsappCalls.length, 1, "53. Sends template message for follow-up");
    checkEqual(whatsappCalls[0].data.type, "template", "54. Force template message type if inactive for >24h");
  } finally {
    Date.prototype.getUTCHours = originalGetUTCHours;
  }

  console.log("\n=======================================================");
  console.log(`🏁 REGRESSION SUITE COMPLETED: ${passedAssertions} / ${totalAssertions} ASSERTIONS PASSED.`);
  console.log("=======================================================");

  // Cleanup DB connections and files
  await mongoose.connection.close();
  process.exit(0);
}

run().catch((err) => {
  console.error("❌ REGRESSION SUITE FAILED:", err);
  process.exit(1);
});
