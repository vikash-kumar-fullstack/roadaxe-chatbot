require("dotenv").config();
const assert = require("assert");
const mongoose = require("mongoose");
const axios = require("axios");

// Setup port and secrets
process.env.PORT = "3002";
process.env.ADMIN_USER = "auditadmin";
process.env.ADMIN_PASS = "auditpass123!";

(async () => {
  console.log("🎬 STARTING SPRINT 5 AUDIT VERIFICATION...");

  // Boot server
  require("../index.js");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const AdminAudit = require("../models/AdminAudit");
  const Product = require("../models/Product");
  const Lead = require("../models/Lead");

  // Clear collections for clean audit verification count
  await AdminAudit.deleteMany({});
  await Product.deleteMany({});
  await Lead.deleteMany({});

  const baseUrl = "http://localhost:3002";
  const authHeader = "Basic " + Buffer.from("auditadmin:auditpass123!").toString("base64");
  const headers = { Authorization: authHeader, "Content-Type": "application/json" };

  // Helper for requests
  const api = {
    post: (url, data) => axios.post(`${baseUrl}${url}`, data, { headers }),
    patch: (url, data) => axios.patch(`${baseUrl}${url}`, data, { headers }),
    delete: (url) => axios.delete(`${baseUrl}${url}`, { headers })
  };

  try {
    // 1. Create 15 products
    console.log("Creating 15 products...");
    const productIds = [];
    for (let i = 1; i <= 15; i++) {
      const res = await api.post("/admin/products", {
        name: `Axe Steel Door ${i}`,
        priceText: `₹${1000 + i * 100} / unit`,
        description: `High durability CBRI certified fire door, priority sequence ${i}`,
        priority: i,
        keywords: ["door", "fire", "steel"]
      });
      productIds.push(res.data.product._id);
    }

    // 2. Update 15 products
    console.log("Updating 15 products...");
    for (let i = 0; i < 15; i++) {
      await api.patch(`/admin/products/${productIds[i]}`, {
        priceText: `₹${2000 + i * 100} / unit`,
        priority: i * 2,
        active: i % 2 === 0
      });
    }

    // 3. Delete 10 products
    console.log("Deleting 10 products...");
    for (let i = 0; i < 10; i++) {
      await api.delete(`/admin/products/${productIds[i]}`);
    }

    // 4. Seed 10 leads and update them
    console.log("Seeding 10 leads and patching them...");
    const leadIds = [];
    for (let i = 1; i <= 10; i++) {
      const lead = await Lead.create({
        phone: `91888880000${i}`,
        name: `Lead User ${i}`,
        source: "WhatsApp",
        status: "NEW"
      });
      leadIds.push(lead._id);
    }

    for (let i = 0; i < 10; i++) {
      await api.patch(`/admin/leads/${leadIds[i]}`, {
        status: i % 2 === 0 ? "INTERESTED" : "RESPONDED",
        isPaused: i % 3 === 0
      });
    }

    // 5. Update settings 5 times
    console.log("Updating settings 5 times...");
    for (let i = 1; i <= 5; i++) {
      await api.patch("/admin/settings", {
        followUpTimings: { first: i, second: i + 1, third: i + 2 },
        workingHours: `${9 + i} AM - ${5 - i} PM`,
        location: `Factory Block ${i}`
      });
    }

    // 6. Verify audits count in MongoDB
    const auditCount = await AdminAudit.countDocuments({});
    console.log(`\n📊 Verification Count: ${auditCount} audit entries logged in DB.`);
    
    assert.ok(auditCount >= 55, `Expected at least 55 audit logs, found ${auditCount}`);
    console.log("✅ Assert passed: 55+ distinct admin actions successfully verified in AdminAudit!");

    // Verify properties of one audit entry
    const sampleAudit = await AdminAudit.findOne({ action: "CREATE_PRODUCT" });
    assert.strictEqual(sampleAudit.user, "admin", "Audit user should be 'admin'");
    assert.ok(sampleAudit.correlationId, "Audit log must contain correlationId");
    assert.ok(sampleAudit.ip, "Audit log must contain client IP");
    assert.ok(sampleAudit.newValue, "CREATE_PRODUCT audit log must store newValue");
    console.log("✅ Assert passed: Audit log attributes are verified and fully complete.");

    console.log("\n=======================================================");
    console.log("🏁 SPRINT 5 AUDIT VERIFICATION PASSED SUCCESSFULLY!");
    console.log("=======================================================");
    
    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error("❌ SPRINT 5 AUDIT VERIFICATION FAILED:", err);
    await mongoose.connection.close();
    process.exit(1);
  }
})();
