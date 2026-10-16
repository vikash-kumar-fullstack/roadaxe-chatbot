// test_c.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { acquireLock, releaseLock } = require("./services/queue");

const lockDbPath = path.join(__dirname, "services", "lock_fallback_db.json");

async function run() {
  console.log("🧹 Cleaning up old lock files...");
  if (fs.existsSync(lockDbPath)) {
    fs.unlinkSync(lockDbPath);
  }

  console.log("🚀 Spawning node1 (test_c_child.js)...");
  const node1 = spawn("node", ["test_c_child.js"]);

  let node1Acquired = false;

  node1.stdout.on("data", (data) => {
    const text = data.toString().trim();
    console.log(`[node1 STDOUT] ${text}`);
    if (text.includes("[Child] Lock acquired successfully")) {
      node1Acquired = true;
    }
  });

  node1.stderr.on("data", (data) => {
    console.error(`[node1 STDERR] ${data.toString().trim()}`);
  });

  // Wait for node1 to acquire the lock (up to 3 seconds)
  let waitCount = 0;
  while (!node1Acquired && waitCount < 30) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    waitCount++;
  }

  if (!node1Acquired) {
    console.error("❌ node1 failed to acquire the lock in time.");
    node1.kill("SIGKILL");
    process.exit(1);
  }

  console.log("💥 Force-killing node1 immediately (SIGKILL)...");
  node1.kill("SIGKILL");
  await new Promise((resolve) => setTimeout(resolve, 500)); // wait for process to release file handle

  // Act as node2
  console.log("⏳ Attempting immediate lock acquisition as node2...");
  let acquiredImmediately = await acquireLock("lock:test_lock_recovery", 5000);
  console.log(`📊 Immediate lock acquisition result: ${acquiredImmediately} (Expected: false)`);

  if (acquiredImmediately) {
    console.error("❌ Error: node2 acquired the lock before TTL expired!");
    process.exit(1);
  }

  console.log("⏳ Waiting 5 seconds for lock TTL to expire...");
  await new Promise((resolve) => setTimeout(resolve, 5000));

  console.log("⏳ Attempting lock acquisition again as node2 after TTL expiry...");
  let acquiredAfterExpiry = await acquireLock("lock:test_lock_recovery", 5000);
  console.log(`📊 Lock acquisition result after expiry: ${acquiredAfterExpiry} (Expected: true)`);

  if (!acquiredAfterExpiry) {
    console.error("❌ Error: node2 failed to acquire the lock after TTL expired!");
    process.exit(1);
  }

  console.log("🧹 Cleaning up acquired lock...");
  await releaseLock("lock:test_lock_recovery");

  console.log("✅ Test C passed successfully!");
  process.exit(0);
}

run().catch((err) => {
  console.error("Test C error:", err);
  process.exit(1);
});
