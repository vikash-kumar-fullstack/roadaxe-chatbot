// scripts/rollback_db.js
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const connectDB = require("../db");
const mongoose = require("mongoose");

const Lead = require("../models/Lead");
const CompanySettings = require("../models/CompanySettings");
const Product = require("../models/Product");

async function rollback() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("❌ Error: Please specify the backup file path to restore. Usage:\n  node scripts/rollback_db.js backups/<backup_file>.json");
    process.exit(1);
  }

  const backupFilePath = path.resolve(args[0]);
  if (!fs.existsSync(backupFilePath)) {
    console.error(`❌ Error: Backup file not found at path: ${backupFilePath}`);
    process.exit(1);
  }

  console.log(`🔌 Connecting to DB for restoration from ${backupFilePath}...`);
  await connectDB();

  console.log("📖 Reading backup file...");
  const data = fs.readFileSync(backupFilePath, "utf8");
  const backupData = JSON.parse(data);

  if (!backupData.collections) {
    console.error("❌ Error: Invalid backup file format (missing collections metadata).");
    await mongoose.connection.close();
    process.exit(1);
  }

  const { leads, settings, products } = backupData.collections;

  console.log("🧹 Clearing existing database collections...");
  await Lead.deleteMany({});
  await CompanySettings.deleteMany({});
  await Product.deleteMany({});

  console.log("📥 Restoring data records...");
  if (leads && leads.length > 0) {
    await Lead.insertMany(leads);
    console.log(`✅ Restored ${leads.length} Leads.`);
  }
  if (settings && settings.length > 0) {
    await CompanySettings.insertMany(settings);
    console.log(`✅ Restored ${settings.length} Company Settings.`);
  }
  if (products && products.length > 0) {
    await Product.insertMany(products);
    console.log(`✅ Restored ${products.length} Products.`);
  }

  console.log("🔄 Database restore successfully completed!");
  await mongoose.connection.close();
  process.exit(0);
}

rollback().catch((err) => {
  console.error("❌ Rollback failed:", err);
  process.exit(1);
});
