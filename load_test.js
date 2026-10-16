// load_test.js
require("dotenv").config();
const mongoose = require("mongoose");
const axios = require("axios");

// 1. Mock axios.post before loading the application to prevent real API calls
axios.post = async (url, data, config) => {
  return { data: { success: true, message: "Mock message sent" } };
};

// 2. Start the application
require("./index.js");

const Lead = require("./models/Lead");

async function run() {
  console.log("⏳ Waiting 3 seconds for database and queue to connect...");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  console.log("🧹 Cleaning up old test leads...");
  await Lead.deleteMany({ phone: /^91999999/ });

  console.log("🚀 Starting Load Test: 100 Concurrent Webhook Requests...");

  const requests = [];
  const secret = process.env.INDIAMART_SECRET;

  // Generate 50 duplicate requests (same phone, same timestamp)
  const duplicatePhone = "+919999990001";
  const duplicateTimestamp = "2026-06-21T12:00:00Z";
  for (let i = 0; i < 50; i++) {
    requests.push(
      fetch(`http://localhost:3000/indiamart-lead?secret=${secret}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          RESPONSE: {
            SENDER_MOBILE: duplicatePhone,
            SENDER_NAME: "Duplicate Customer",
            QUERY_TIME: duplicateTimestamp
          }
        })
      })
    );
  }

  // Generate 50 unique requests (different phones)
  for (let i = 0; i < 50; i++) {
    const uniquePhone = `+9199999910${String(i).padStart(2, "0")}`;
    requests.push(
      fetch(`http://localhost:3000/indiamart-lead?secret=${secret}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          RESPONSE: {
            SENDER_MOBILE: uniquePhone,
            SENDER_NAME: `Unique Customer ${i}`,
            QUERY_TIME: new Date().toISOString()
          }
        })
      })
    );
  }

  const startTime = Date.now();
  console.log(`📡 Sending 100 concurrent HTTP requests...`);
  
  let responses;
  try {
    responses = await Promise.all(requests);
  } catch (err) {
    console.error("❌ HTTP dispatch failed:", err.message);
    process.exit(1);
  }
  
  const endTime = Date.now();
  console.log(`⏱ Webhook HTTP responses received in ${endTime - startTime}ms`);

  // Assert all responses are HTTP 200
  let successCount = 0;
  for (const res of responses) {
    if (res.status === 200) {
      successCount++;
    } else {
      console.error(`❌ HTTP Error: Received status code ${res.status}`);
    }
  }

  console.log(`📊 HTTP 200 Responses: ${successCount} / 100`);
  if (successCount !== 100) {
    console.error("❌ Not all HTTP requests returned 200 OK!");
    process.exit(1);
  }

  console.log("⏳ Waiting for queue processing to finish (polling database)...");
  const maxWaitMs = 30000;
  const checkIntervalMs = 500;
  let elapsedMs = 0;
  let totalLeads = 0;

  while (elapsedMs < maxWaitMs) {
    totalLeads = await Lead.countDocuments({ phone: /^91999999/ });
    if (totalLeads === 51) {
      console.log(`✨ All 51 unique leads processed in ~${elapsedMs}ms!`);
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, checkIntervalMs));
    elapsedMs += checkIntervalMs;
  }

  // Assert database results
  const cleanDuplicatePhone = duplicatePhone.replace(/[^0-9]/g, "");
  const duplicateLeadDocs = await Lead.find({ phone: cleanDuplicatePhone });

  console.log(`📊 Database Count - Total Leads: ${totalLeads} (Expected: 51)`);
  console.log(`📊 Database Count - Duplicate Lead Docs: ${duplicateLeadDocs.length} (Expected: 1)`);

  if (totalLeads !== 51) {
    console.error(`❌ Failed: Expected 51 total leads, but found ${totalLeads}`);
    process.exit(1);
  }

  if (duplicateLeadDocs.length !== 1) {
    console.error(`❌ Failed: Expected 1 lead doc for ${cleanDuplicatePhone}, but found ${duplicateLeadDocs.length}`);
    process.exit(1);
  }

  console.log("✅ Load test passed successfully with zero duplicates and zero crashes!");
  process.exit(0);
}

run().catch((err) => {
  console.error("❌ Error in load test execution:", err);
  process.exit(1);
});
