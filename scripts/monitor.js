// scripts/monitor.js
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const fallbackQueuePath = path.join(__dirname, "..", "services", "queue_fallback_db.json");
const fallbackLockPath = path.join(__dirname, "..", "services", "lock_fallback_db.json");

function getQueueSize() {
  try {
    if (fs.existsSync(fallbackQueuePath)) {
      const data = JSON.parse(fs.readFileSync(fallbackQueuePath, "utf8"));
      let total = 0;
      for (const queueName in data) {
        if (Array.isArray(data[queueName])) {
          total += data[queueName].length;
        }
      }
      return total;
    }
  } catch (err) {
    // Ignore error
  }
  return 0;
}

function getActiveLocksCount() {
  try {
    if (fs.existsSync(fallbackLockPath)) {
      const data = JSON.parse(fs.readFileSync(fallbackLockPath, "utf8"));
      const now = Date.now();
      let count = 0;
      for (const key in data) {
        if (Number(data[key]) > now) {
          count++;
        }
      }
      return count;
    }
  } catch (err) {
    // Ignore error
  }
  return 0;
}

async function run() {
  console.log("=========================================");
  console.log("📊 ROADXBOT PRODUCTION STABILITY MONITOR");
  console.log(`🕒 Timestamp: ${new Date().toISOString()}`);
  console.log("=========================================");

  // 1. Process CPU and Memory
  const mem = process.memoryUsage();
  const cpu = process.cpuUsage();
  console.log("🖥️  System Resource Usage:");
  console.log(`   - RSS (Resident Set Size): ${(mem.rss / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   - Heap Total: ${(mem.heapTotal / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   - Heap Used: ${(mem.heapUsed / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   - External: ${(mem.external / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   - CPU User Time: ${(cpu.user / 1000000).toFixed(2)}s`);
  console.log(`   - CPU System Time: ${(cpu.system / 1000000).toFixed(2)}s`);

  // 2. Database Connection State
  const dbState = mongoose.connection.readyState;
  const states = {
    0: "Disconnected",
    1: "Connected",
    2: "Connecting",
    3: "Disconnecting"
  };
  console.log("\n🗄️  Database Status:");
  console.log(`   - Connection State: ${states[dbState] || "Unknown"} (${dbState})`);
  console.log(`   - Total Active Models: ${mongoose.modelNames().length}`);

  // 3. Queue & Lock Telemetry
  console.log("\n⏳ Queue & Lock Telemetry:");
  console.log(`   - Fallback Queue Size: ${getQueueSize()} jobs`);
  console.log(`   - Active Mutex Locks: ${getActiveLocksCount()}`);

  console.log("=========================================");
}

// If run directly, connect DB first to inspect connection metrics
if (require.main === module) {
  const connectDB = require("../db");
  connectDB().then(async () => {
    await run();
    await mongoose.connection.close();
    process.exit(0);
  }).catch((err) => {
    console.error("Monitor failed to start:", err);
    process.exit(1);
  });
} else {
  module.exports = run;
}
