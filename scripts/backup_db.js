// scripts/backup_db.js
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const connectDB = require("../db");
const mongoose = require("mongoose");

const Lead = require("../models/Lead");
const CompanySettings = require("../models/CompanySettings");
const Product = require("../models/Product");

async function backup() {
  console.log("🔌 Connecting to DB for backup...");
  await connectDB();

  console.log("📦 Fetching database collections...");
  const leads = await Lead.find({}).lean();
  const settings = await CompanySettings.find({}).lean();
  const products = await Product.find({}).lean();

  const backupData = {
    metadata: {
      timestamp: new Date().toISOString(),
      version: "1.0.0"
    },
    collections: {
      leads,
      settings,
      products
    }
  };

  const backupDir = path.join(__dirname, "..", "backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestampStr = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFileName = `backup_${timestampStr}.json`;
  const backupFilePath = path.join(backupDir, backupFileName);

  fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), "utf8");

  console.log(`💾 Backup completed successfully! Saved to: ${backupFilePath}`);
  await mongoose.connection.close();
  process.exit(0);
}

backup().catch((err) => {
  console.error("❌ Backup failed:", err);
  process.exit(1);
});
