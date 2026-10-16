// test_c_child.js
const { acquireLock } = require("./services/queue");

async function run() {
  console.log("[Child] Trying to acquire lock...");
  const acquired = await acquireLock("lock:test_lock_recovery", 5000); // 5s TTL
  if (acquired) {
    console.log("[Child] Lock acquired successfully");
    // Keep running until killed
    setTimeout(() => {
      console.log("[Child] Timeout reached");
      process.exit(0);
    }, 10000);
  } else {
    console.log("[Child] Failed to acquire lock");
    process.exit(2);
  }
}

run().catch((err) => {
  console.error("[Child] Error:", err);
  process.exit(1);
});
