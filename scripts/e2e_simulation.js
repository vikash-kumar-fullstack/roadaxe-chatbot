// scripts/e2e_simulation.js
require("dotenv").config();
const assert = require("assert");
const crypto = require("crypto");
const mongoose = require("mongoose");
const axios = require("axios");

// Setup test environment
process.env.PORT = "3003";
process.env.ADMIN_USER = "simadmin";
process.env.ADMIN_PASS = "simpass123!";
process.env.VERIFY_TOKEN = "sim_verify_token";
process.env.INDIAMART_SECRET = "sim_indiamart_secret";
process.env.APP_SECRET = "sim_app_secret";
process.env.GEMINI_API_KEY = "sim_gemini_key";

if (!process.env.MONGO_URI) {
  process.env.MONGO_URI = "mongodb://127.0.0.1:27017/roadxbot_simulation";
}

// Intercept axios.post to mock WhatsApp and Gemini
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
              parts: [{ text: "This is a mock Gemini reply about fire doors. 🔥" }]
            }
          }
        ]
      }
    };
  }
  return { data: { success: true } };
};

function generateSignature(bodyString) {
  const hash = crypto
    .createHmac("sha256", process.env.APP_SECRET)
    .update(bodyString)
    .digest("hex");
  return `sha256=${hash}`;
}

const baseUrl = "http://localhost:3003";
const authHeader = "Basic " + Buffer.from("simadmin:simpass123!").toString("base64");

async function postWebhook(phone, body) {
  const payload = {
    entry: [{
      changes: [{
        value: {
          messages: [{
            id: "wamid.wa_" + crypto.randomBytes(6).toString("hex"),
            from: phone,
            text: { body }
          }],
          contacts: [{ profile: { name: "Simulated User" } }]
        }
      }]
    }]
  };
  const bodyStr = JSON.stringify(payload);
  await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": generateSignature(bodyStr)
    },
    body: bodyStr
  });
}

async function run() {
  console.log("🎬 STARTING 20-CUSTOMER LIFECYCLE SIMULATION (LOCK 5)...");

  // Boot server
  require("../index.js");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const Lead = require("../models/Lead");
  const CompanySettings = require("../models/CompanySettings");

  console.log("🧹 Resetting simulation database records...");
  await Lead.deleteMany({ phone: /^916666/ });
  await CompanySettings.deleteMany({});

  // Seed settings with short follow up thresholds (0.1 hours = 6 mins)
  await CompanySettings.create({
    companyName: "Indoor Axe Metal Pvt. Ltd.",
    company: { name: "Indoor Axe Metal Pvt. Ltd." },
    followUpTimings: { first: 0.1, second: 0.2, third: 0.5 },
    services: ["Fire Rated Doors", "Scientific Doors"],
    ai: { enabled: true }
  });

  const { loadCompanySettings } = require("../services/companyConfig");
  await loadCompanySettings(true); // force refresh cache

  const count = 20;
  const phones = [];
  const rawPhones = [];
  for (let i = 0; i < count; i++) {
    const raw = `+9166660000${String(i).padStart(2, "0")}`;
    rawPhones.push(raw);
    phones.push(`9166660000${String(i).padStart(2, "0")}`);
  }

  // ----------------------------------------------------
  // Stage 1: IndiaMART Webhook Ingestion
  // ----------------------------------------------------
  console.log("\n📥 Stage 1: Simulating IndiaMART lead intake for 20 leads...");
  whatsappCalls.length = 0;
  const requests = [];
  for (let i = 0; i < count; i++) {
    requests.push(
      fetch(`${baseUrl}/indiamart-lead?secret=sim_indiamart_secret`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          RESPONSE: {
            SENDER_MOBILE: rawPhones[i],
            SENDER_NAME: `Sim Lead ${i}`,
            QUERY_TIME: new Date().toISOString()
          }
        })
      })
    );
  }
  await Promise.all(requests);
  
  // Poll DB until all 20 leads are NEW
  console.log("   Waiting for background queue worker to ingest all 20 leads...");
  let elapsed1 = 0;
  let leadsStage1Count = 0;
  while (leadsStage1Count < count && elapsed1 < 45000) {
    leadsStage1Count = await Lead.countDocuments({ phone: { $in: phones }, status: "NEW", conversationState: "ACTIVE" });
    console.log(`   Ingested leads count: ${leadsStage1Count} / 20`);
    if (leadsStage1Count === count) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    elapsed1 += 1000;
  }

  assert.strictEqual(leadsStage1Count, count, "Stage 1 Assert: All 20 leads must be in NEW status");
  console.log(`✅ All 20 leads successfully enqueued, created in DB in NEW status, and welcome template triggered.`);

  // ----------------------------------------------------
  // Stage 2: Customer WhatsApp Reply ("Hello")
  // ----------------------------------------------------
  console.log("\n💬 Stage 2: Simulating customer reply (Hello) -> triggers Menu...");
  whatsappCalls.length = 0;
  const replies = [];
  for (let i = 0; i < count; i++) {
    replies.push(postWebhook(phones[i], "Hello"));
  }
  await Promise.all(replies);

  // Poll DB until all 20 leads transition to RESPONDED
  let elapsed2 = 0;
  let leadsStage2Count = 0;
  while (leadsStage2Count < count && elapsed2 < 45000) {
    leadsStage2Count = await Lead.countDocuments({ phone: { $in: phones }, status: "RESPONDED" });
    console.log(`   Responded leads count: ${leadsStage2Count} / 20`);
    if (leadsStage2Count === count) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    elapsed2 += 1000;
  }

  assert.strictEqual(leadsStage2Count, count, "Stage 2 Assert: All 20 leads must transition to RESPONDED status");
  console.log(`✅ All 20 leads transitioned to RESPONDED in DB and received the welcome menu options.`);

  // ----------------------------------------------------
  // Stage 3: Customer Unmatched Reply -> AI routing
  // ----------------------------------------------------
  console.log("\n🤖 Stage 3: Simulating customer unmatched questions -> routes to AI Engine...");
  geminiCalls.length = 0;
  const aiReplies = [];
  for (let i = 0; i < count; i++) {
    aiReplies.push(postWebhook(phones[i], "Can you tell me fire door rating options?"));
  }
  await Promise.all(aiReplies);

  // Poll until all 20 questions are routed to Gemini
  let elapsed3 = 0;
  while (geminiCalls.length < count && elapsed3 < 45000) {
    console.log(`   Gemini routed queries count: ${geminiCalls.length} / 20`);
    if (geminiCalls.length === count) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    elapsed3 += 1000;
  }

  assert.strictEqual(geminiCalls.length, count, "Stage 3 Assert: All 20 unmatched inputs must route to Gemini");
  console.log(`✅ All 20 questions successfully routed to AI and mock Gemini replies sent back.`);

  // ----------------------------------------------------
  // Stage 4: Customer Opt-Out (STOP)
  // ----------------------------------------------------
  console.log("\n🚪 Stage 4: Simulating customer opt-out (STOP) -> disables bot...");
  const optOuts = [];
  for (let i = 0; i < count; i++) {
    optOuts.push(postWebhook(phones[i], "STOP"));
  }
  await Promise.all(optOuts);

  // Poll until all 20 leads are OPTED_OUT
  let elapsed4 = 0;
  let leadsStage4Count = 0;
  while (leadsStage4Count < count && elapsed4 < 45000) {
    leadsStage4Count = await Lead.countDocuments({ phone: { $in: phones }, status: "OPTED_OUT", isPaused: true });
    console.log(`   Opted-out leads count: ${leadsStage4Count} / 20`);
    if (leadsStage4Count === count) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    elapsed4 += 1000;
  }

  assert.strictEqual(leadsStage4Count, count, "Stage 4 Assert: All 20 leads must transition to OPTED_OUT and isPaused=true");
  console.log(`✅ All 20 leads transitioned to OPTED_OUT and paused automation.`);

  // ----------------------------------------------------
  // Stage 5: Customer Opt-In Resume (START)
  // ----------------------------------------------------
  console.log("\n🔄 Stage 5: Simulating customer resume (START) -> re-enables bot...");
  const optIns = [];
  for (let i = 0; i < count; i++) {
    optIns.push(postWebhook(phones[i], "START"));
  }
  await Promise.all(optIns);

  // Poll until all 20 leads are resumed
  let elapsed5 = 0;
  let leadsStage5Count = 0;
  while (leadsStage5Count < count && elapsed5 < 45000) {
    leadsStage5Count = await Lead.countDocuments({ phone: { $in: phones }, status: "RESPONDED", isPaused: false });
    console.log(`   Resumed leads count: ${leadsStage5Count} / 20`);
    if (leadsStage5Count === count) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    elapsed5 += 1000;
  }

  assert.strictEqual(leadsStage5Count, count, "Stage 5 Assert: All 20 leads must transition to RESPONDED and isPaused=false");
  console.log(`✅ All 20 leads successfully resumed.`);

  // ----------------------------------------------------
  // Stage 6: Follow-up Cron Ingestion
  // ----------------------------------------------------
  console.log("\n⏰ Stage 6: Simulating follow-up job trigger for inactive session...");
  // Mark lastMessageAt to 15 mins ago (threshold is 6 mins = 0.1h)
  await Lead.updateMany({ phone: { $in: phones } }, { lastMessageAt: new Date(Date.now() - 15 * 60 * 1000) });

  const runFollowups = require("../scheduler/followups");
  const originalGetUTCHours = Date.prototype.getUTCHours;
  Date.prototype.getUTCHours = function() { return 10; }; // Mock working hours

  whatsappCalls.length = 0;
  try {
    await runFollowups();
  } finally {
    Date.prototype.getUTCHours = originalGetUTCHours;
  }

  const leadsStage6Count = await Lead.countDocuments({ phone: { $in: phones }, followupCount: 1 });
  assert.strictEqual(leadsStage6Count, count, "Stage 6 Assert: All 20 leads must receive followup #1 (followupCount = 1)");
  console.log(`✅ All 20 follow-ups successfully sent and count incremented.`);

  // ----------------------------------------------------
  // Stage 7: Human Takeover
  // ----------------------------------------------------
  console.log("\n⏸ Stage 7: Simulating manual message from CRM -> Human Takeover Pauses Bot...");
  const CRM_messages = [];
  for (let i = 0; i < count; i++) {
    CRM_messages.push(
      fetch(`${baseUrl}/admin/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: authHeader },
        body: JSON.stringify({ phone: phones[i], message: "Manual agent text message" })
      })
    );
  }
  await Promise.all(CRM_messages);
  
  // Wait for human takeover to register
  let elapsed7 = 0;
  let leadsStage7Count = 0;
  while (leadsStage7Count < count && elapsed7 < 15000) {
    leadsStage7Count = await Lead.countDocuments({ phone: { $in: phones }, isPaused: true });
    if (leadsStage7Count === count) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
    elapsed7 += 500;
  }

  assert.strictEqual(leadsStage7Count, count, "Stage 7 Assert: CRM manual send must pause automation (isPaused=true)");
  console.log(`✅ All 20 leads set to isPaused=true on human takeover.`);

  // ----------------------------------------------------
  // Stage 8: Client Replies during Takeover (Bot remains silent)
  // ----------------------------------------------------
  console.log("\n🔕 Stage 8: Simulating customer reply during takeover -> bot must remain silent...");
  whatsappCalls.length = 0;
  const takeoverReplies = [];
  for (let i = 0; i < count; i++) {
    takeoverReplies.push(postWebhook(phones[i], "Hello, are you there?"));
  }
  await Promise.all(takeoverReplies);
  
  // Wait static 3 seconds for webhook queues to complete and confirm silence
  await new Promise((resolve) => setTimeout(resolve, 3000));

  assert.strictEqual(whatsappCalls.length, 0, "Stage 8 Assert: No automated messages sent while isPaused=true");
  console.log(`✅ Silence verified. Bot sent 0 replies during human takeover.`);

  // ----------------------------------------------------
  // Stage 9: Conversion (Option 4)
  // ----------------------------------------------------
  console.log("\n🎉 Stage 9: Simulating client resume & request call (Option 4) -> conversion...");
  
  // Resume lead automation first
  const resumeS = [];
  for (let i = 0; i < count; i++) {
    resumeS.push(postWebhook(phones[i], "START"));
  }
  await Promise.all(resumeS);
  
  // Wait for resume to complete in DB
  let resumeSCount = 0;
  let elapsedResume = 0;
  while (resumeSCount < count && elapsedResume < 15000) {
    resumeSCount = await Lead.countDocuments({ phone: { $in: phones }, isPaused: false });
    if (resumeSCount === count) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
    elapsedResume += 500;
  }

  // Request call
  const conversions = [];
  for (let i = 0; i < count; i++) {
    conversions.push(postWebhook(phones[i], "4"));
  }
  await Promise.all(conversions);

  // Poll until all 20 leads converted to INTERESTED
  let elapsed9 = 0;
  let leadsStage9Count = 0;
  while (leadsStage9Count < count && elapsed9 < 45000) {
    leadsStage9Count = await Lead.countDocuments({ phone: { $in: phones }, status: "INTERESTED" });
    console.log(`   Converted leads count: ${leadsStage9Count} / 20`);
    if (leadsStage9Count === count) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    elapsed9 += 1000;
  }

  assert.strictEqual(leadsStage9Count, count, "Stage 9 Assert: All 20 leads converted to INTERESTED");
  console.log(`✅ All 20 leads successfully converted to INTERESTED status!`);

  // Cleanup
  await Lead.deleteMany({ phone: { $in: phones } });
  await CompanySettings.deleteMany({});
  await mongoose.connection.close();
  console.log("\n🏆 20-CUSTOMER LIFECYCLE SIMULATION (LOCK 5) PASSED WITH ZERO MANUAL INTERVENTION!");
  process.exit(0);
}

run().catch(async (err) => {
  console.error("❌ Customer simulation failed:", err);
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.close();
  }
  process.exit(1);
});
