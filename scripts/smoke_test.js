// scripts/smoke_test.js
const fs = require("fs");
const path = require("path");

async function run() {
  const args = process.argv.slice(2);
  const targetUrl = args[0] || process.env.APP_BASE_URL || "http://localhost:3000";

  console.log(`🚀 Starting Staging Smoke Tests against: ${targetUrl}`);

  // Test 1: Health endpoint ping
  console.log("🔍 Test 1: Checking /health endpoint...");
  try {
    const res = await fetch(`${targetUrl}/health`);
    const data = await res.json();
    console.log(`   Response status: ${res.status}, body:`, data);
    if (res.status !== 200 && res.status !== 503) {
      throw new Error(`Invalid status code returned: ${res.status}`);
    }
    if (!data.status) {
      throw new Error("Missing status property in health body");
    }
    console.log("   ✅ Test 1 Passed!");
  } catch (err) {
    console.error("   ❌ Test 1 Failed:", err.message);
    process.exit(1);
  }

  // Test 2: Root endpoint text check
  console.log("🔍 Test 2: Checking root (/) endpoint...");
  try {
    const res = await fetch(`${targetUrl}/`);
    const text = await res.text();
    console.log(`   Response status: ${res.status}, body: "${text}"`);
    if (res.status !== 200) {
      throw new Error(`Invalid status code returned: ${res.status}`);
    }
    if (!text.includes("Indoor Axe Metal Bot is Running")) {
      throw new Error("Root response does not contain expected welcome text");
    }
    console.log("   ✅ Test 2 Passed!");
  } catch (err) {
    console.error("   ❌ Test 2 Failed:", err.message);
    process.exit(1);
  }

  // Test 3: IndiaMART authentication protection
  console.log("🔍 Test 3: Checking IndiaMART auth protection...");
  try {
    const res = await fetch(`${targetUrl}/indiamart-lead`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ RESPONSE: { SENDER_MOBILE: "919999999999" } })
    });
    console.log(`   Response status: ${res.status}`);
    if (res.status !== 401) {
      throw new Error(`Staging allowed POST without secret! Code: ${res.status}`);
    }
    console.log("   ✅ Test 3 Passed!");
  } catch (err) {
    console.error("   ❌ Test 3 Failed:", err.message);
    process.exit(1);
  }

  // Test 4: WhatsApp Signature authentication protection
  console.log("🔍 Test 4: Checking WhatsApp signature protection...");
  try {
    const res = await fetch(`${targetUrl}/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entry: [] })
    });
    console.log(`   Response status: ${res.status}`);
    if (res.status !== 401) {
      throw new Error(`Staging allowed POST without signature! Code: ${res.status}`);
    }
    console.log("   ✅ Test 4 Passed!");
  } catch (err) {
    console.error("   ❌ Test 4 Failed:", err.message);
    process.exit(1);
  }

  console.log("\n🎉 ALL STAGING SMOKE TESTS PASSED SUCCESSFULLY! GO FOR STAGING APPROVED. 🚀");
  process.exit(0);
}

run().catch((err) => {
  console.error("Smoke tests execution failed:", err);
  process.exit(1);
});
