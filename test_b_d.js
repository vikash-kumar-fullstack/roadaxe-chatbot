// test_b_d.js
const { spawn } = require("child_process");
const mongoose = require("mongoose");
require("dotenv").config();

// We need to connect to DB to verify lead status
const connectDB = require("./db");
const Lead = require("./models/Lead");

async function run() {
  await connectDB();

  console.log("🧹 Cleaning up database leads...");
  await Lead.deleteMany({ phone: /^91999999/ });

  const fs = require("fs");
  const path = require("path");
  const fallbackDbPath = path.join(__dirname, "services", "queue_fallback_db.json");
  if (fs.existsSync(fallbackDbPath)) {
    console.log("🧹 Deleting old fallback queue persistence file...");
    fs.unlinkSync(fallbackDbPath);
  }

  console.log("🚀 Starting child process node...");
  let child = spawn("node", ["test_child.js"], { env: process.env });

  child.stdout.on("data", (data) => {
    console.log(`[Child STDOUT] ${data.toString().trim()}`);
  });
  child.stderr.on("data", (data) => {
    console.error(`[Child STDERR] ${data.toString().trim()}`);
  });

  console.log("⏳ Waiting 3 seconds for server boot...");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  console.log("📡 Enqueuing 20 concurrent leads via HTTP webhooks...");
  const secret = process.env.INDIAMART_SECRET;
  const requests = [];

  for (let i = 0; i < 20; i++) {
    const phone = `+9199999920${String(i).padStart(2, "0")}`;
    requests.push(
      fetch(`http://localhost:3000/indiamart-lead?secret=${secret}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          RESPONSE: {
            SENDER_MOBILE: phone,
            SENDER_NAME: `Test B Lead ${i}`,
            QUERY_TIME: new Date().toISOString()
          }
        })
      })
    );
  }

  const responses = await Promise.all(requests);
  console.log(`📊 Sent 20 requests. All status codes should be 200:`, responses.map(r => r.status));

  console.log("💥 Force-killing child process immediately (SIGKILL)...");
  child.kill("SIGKILL");

  // Wait a moment to ensure it is dead
  await new Promise((resolve) => setTimeout(resolve, 1000));

  const countAfterKill = await Lead.countDocuments({ phone: /^91999999/ });
  console.log(`📊 Lead count in DB after process kill: ${countAfterKill} (should be low/zero)`);

  console.log("🔄 Restarting child process to check queue persistence...");
  child = spawn("node", ["test_child.js"], { env: process.env });

  child.stdout.on("data", (data) => {
    console.log(`[Restarted Child STDOUT] ${data.toString().trim()}`);
  });
  child.stderr.on("data", (data) => {
    console.error(`[Restarted Child STDERR] ${data.toString().trim()}`);
  });

  console.log("⏳ Polling DB until all 20 leads are processed...");
  const maxWaitMs = 60000;
  const checkIntervalMs = 1000;
  let elapsedMs = 0;
  let finalCount = 0;

  while (elapsedMs < maxWaitMs) {
    finalCount = await Lead.countDocuments({ phone: /^91999999/ });
    console.log(`📊 Polling lead count: ${finalCount} / 20`);
    if (finalCount === 20) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, checkIntervalMs));
    elapsedMs += checkIntervalMs;
  }

  console.log(`📊 Final Lead Count: ${finalCount}`);
  
  // Kill restarted child cleanly
  child.kill("SIGKILL");
  await mongoose.connection.close();

  if (finalCount === 20) {
    console.log("✅ Test B and Test D passed successfully!");
    process.exit(0);
  } else {
    console.error("❌ Test B/D failed. Expected 20 leads processed, got", finalCount);
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
