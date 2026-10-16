// scripts/disaster_drill.js
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const connectDB = require("../db");
const mongoose = require("mongoose");
const Lead = require("../models/Lead");

async function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: process.env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (data) => { stdout += data.toString(); });
    child.stderr.on("data", (data) => { stderr += data.toString(); });
    child.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`Command failed with code ${code}. Error: ${stderr || stdout}`));
    });
  });
}

async function run() {
  console.log("🎬 STARTING DISASTER RECOVERY DRILL (LOCK 2)...");
  
  await connectDB();

  console.log("🧹 Cleaning up old leads...");
  await Lead.deleteMany({ phone: /^918888/ });

  console.log("📝 Inserting 10 fake production leads...");
  const fakeLeads = [];
  for (let i = 0; i < 10; i++) {
    fakeLeads.push({
      phone: `91888800000${i}`,
      name: `Disaster Drill User ${i}`,
      status: "RESPONDED",
      conversationState: "ACTIVE",
      followupCount: 1
    });
  }
  await Lead.insertMany(fakeLeads);
  console.log("✅ 10 fake production leads inserted.");

  console.log("\n📸 Phase 1: Initiating Database Backup...");
  const backupStart = Date.now();
  await runCommand("node", [path.join(__dirname, "backup_db.js")]);
  const backupDuration = Date.now() - backupStart;
  console.log(`✅ Backup successfully completed in ${backupDuration}ms.`);

  // Find the latest backup file
  const backupDir = path.join(__dirname, "..", "backups");
  const files = fs.readdirSync(backupDir).filter(f => f.startsWith("backup_") && f.endsWith(".json"));
  files.sort((a, b) => fs.statSync(path.join(backupDir, b)).mtimeMs - fs.statSync(path.join(backupDir, a)).mtimeMs);
  const latestBackup = path.join(backupDir, files[0]);
  console.log(`🔎 Latest backup file detected: ${latestBackup}`);

  console.log("\n💥 Phase 2: Simulating Disaster (Wiping Database Leads)...");
  const deleteResult = await Lead.deleteMany({ phone: /^918888/ });
  console.log(`❌ Deleted ${deleteResult.deletedCount} leads. Leads count in DB: ${await Lead.countDocuments({ phone: /^918888/ })}`);

  console.log("\n🔄 Phase 3: Executing Rollback / Database Restore...");
  const restoreStart = Date.now();
  await runCommand("node", [path.join(__dirname, "rollback_db.js"), latestBackup]);
  const restoreDuration = Date.now() - restoreStart;
  console.log(`✅ Database successfully restored from backup in ${restoreDuration}ms.`);

  console.log("\n🧐 Phase 4: Restored Data Verification...");
  const restoredLeadsCount = await Lead.countDocuments({ phone: /^918888/ });
  console.log(`📊 Restored leads count in DB: ${restoredLeadsCount} / 10`);

  for (let i = 0; i < 10; i++) {
    const phone = `91888800000${i}`;
    const lead = await Lead.findOne({ phone });
    if (!lead || lead.name !== `Disaster Drill User ${i}`) {
      throw new Error(`Lead verification failed for phone number: ${phone}`);
    }
  }
  console.log("✅ All 10 leads verified. Data integrity is 100% restored!");

  console.log("\n⏱ Recovery Time Objective (RTO) Evaluation:");
  console.log(`   Recovery Time (RTO): ${restoreDuration}ms (${(restoreDuration / 1000).toFixed(2)} seconds)`);
  const rtoMinutes = restoreDuration / 60000;
  if (rtoMinutes < 10) {
    console.log("   ✅ SUCCESS: RTO is less than 10 minutes (Threshold: 10 min).");
  } else {
    throw new Error(`RTO exceeded 10 minutes! Got: ${rtoMinutes.toFixed(2)} mins`);
  }

  // Cleanup
  await Lead.deleteMany({ phone: /^918888/ });
  await mongoose.connection.close();
  console.log("\n🎉 DISASTER RECOVERY DRILL (LOCK 2) PASSED SUCCESSFULLY!");
  process.exit(0);
}

run().catch(async (err) => {
  console.error("❌ Disaster drill failed:", err);
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.close();
  }
  process.exit(1);
});
