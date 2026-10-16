// scripts/rolling_deploy.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const connectDB = require("../db");
const Lead = require("../models/Lead");

const fallbackDbPath = path.join(__dirname, "..", "services", "queue_fallback_db.json");

async function run() {
  console.log("🎬 STARTING ROLLING DEPLOY SIMULATION (LOCK 3)...");

  await connectDB();

  console.log("🧹 Cleaning up old leads and fallback queue files...");
  await Lead.deleteMany({ phone: /^917777/ });
  if (fs.existsSync(fallbackDbPath)) {
    fs.unlinkSync(fallbackDbPath);
  }

  // 1. Start Instance A on Port 3000
  console.log("🚀 Launching Instance A on Port 3000...");
  const envA = { ...process.env, PORT: "3000" };
  const instanceA = spawn("node", [path.join(__dirname, "..", "test_child.js")], { env: envA });

  instanceA.stdout.on("data", (data) => {
    console.log(`[Instance A] ${data.toString().trim()}`);
  });

  // Wait 3s for Instance A to boot
  await new Promise((resolve) => setTimeout(resolve, 3000));

  // 2. Enqueue 10 jobs to Instance A via webhooks
  console.log("📥 Enqueuing 10 lead webhooks to Instance A...");
  const secret = process.env.INDIAMART_SECRET;
  const requests = [];
  for (let i = 0; i < 10; i++) {
    const phone = `+91777700000${i}`;
    requests.push(
      fetch(`http://localhost:3000/indiamart-lead?secret=${secret}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          RESPONSE: {
            SENDER_MOBILE: phone,
            SENDER_NAME: `Rolling Deploy Lead ${i}`,
            QUERY_TIME: new Date().toISOString()
          }
        })
      })
    );
  }
  await Promise.all(requests);
  console.log("✅ 10 webhook requests sent.");

  // Wait 1.5 seconds so Instance A starts processing (each takes 1s delay in test_child.js)
  await new Promise((resolve) => setTimeout(resolve, 1500));

  // 3. Deploy Instance B on Port 3002
  console.log("\n🚀 Launching Instance B on Port 3002...");
  const envB = { ...process.env, PORT: "3002" };
  const instanceB = spawn("node", [path.join(__dirname, "..", "test_child.js")], { env: envB });

  instanceB.stdout.on("data", (data) => {
    console.log(`[Instance B] ${data.toString().trim()}`);
  });

  // 4. Force-kill Instance A immediately (Simulating crash / termination)
  console.log("💥 Force-killing Instance A immediately (SIGKILL)...");
  instanceA.kill("SIGKILL");

  // Poll DB until all 10 leads are processed, up to 45 seconds
  console.log("⏳ Polling database until all 10 leads are processed (up to 45 seconds)...");
  let elapsedMs = 0;
  let finalCount = 0;
  while (elapsedMs < 45000) {
    finalCount = await Lead.countDocuments({ phone: /^917777/ });
    console.log(`📊 Polling lead count: ${finalCount} / 10`);
    if (finalCount === 10) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
    elapsedMs += 1000;
  }

  // 5. Verify database counts
  console.log("\n🧐 Verifying database count for enqueued leads...");
  finalCount = await Lead.countDocuments({ phone: /^917777/ });
  console.log(`📊 Total leads successfully stored in DB: ${finalCount} / 10`);

  // Kill Instance B
  console.log("🧹 Stopping Instance B...");
  instanceB.kill("SIGKILL");

  await Lead.deleteMany({ phone: /^917777/ });
  await mongoose.connection.close();

  if (finalCount === 10) {
    console.log("\n✅ ROLLING DEPLOY SIMULATION PASSED! 0 DROPPED JOBS!");
    process.exit(0);
  } else {
    console.error(`\n❌ ROLLING DEPLOY SIMULATION FAILED: Expected 10 leads, found ${finalCount}`);
    process.exit(1);
  }
}

run().catch(async (err) => {
  console.error("❌ Rolling deploy test error:", err);
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.close();
  }
  process.exit(1);
});
