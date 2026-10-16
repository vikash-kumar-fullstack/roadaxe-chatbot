require("dotenv").config();
const express = require("express");
const axios = require("axios");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const FormData = require("form-data");
const mongoose = require("mongoose");

const connectDB = require("./db");
const CompanySettings = require("./models/CompanySettings");
const AdminAudit = require("./models/AdminAudit");
const adminRoutes = require("./routes/admin");
const mediaStore = require("./services/mediaStore");

// Mock uploadMediaFile to avoid real external network requests during tests
mediaStore.uploadMediaFile = async (filePath) => {
  console.log("   [Mock WhatsApp API] uploadMediaFile called for:", filePath);
  return "wamid_mock_test_media_id_999";
};

const PORT = 3005;
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASS = process.env.ADMIN_PASS || "admin12345!";

const authHeaders = {
  Authorization: "Basic " + Buffer.from(`${ADMIN_USER}:${ADMIN_PASS}`).toString("base64")
};

// Create clean uploads dir for testing
const uploadsDir = path.join(__dirname, "uploads/catalogs");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const check = (condition, message) => {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
};

async function run() {
  console.log("🚀 STARTING SPRINT 1 BACKEND VERIFICATION SUITE...");

  // 1. Establish DB Connection
  await mongoose.connect(process.env.MONGO_URI);
  console.log("🔌 Connected to test database.");

  // Clear existing settings & audits for testing reproducibility
  await CompanySettings.deleteMany({});
  await AdminAudit.deleteMany({});

  // Seed default settings
  await CompanySettings.create({
    company: { name: "Test Corp" },
    followUpTimings: { first: 2, second: 24, third: 72 },
    workingHours: "9-5",
    featureFlags: { botEnabled: true }
  });

  // 2. Start Test Server
  const app = express();
  app.use(express.json());

  // Basic auth middleware
  const basicAuth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.sendStatus(401);
    const credentials = Buffer.from(authHeader.split(" ")[1], "base64").toString().split(":");
    if (credentials[0] === ADMIN_USER && credentials[1] === ADMIN_PASS) {
      next();
    } else {
      res.sendStatus(401);
    }
  };

  app.use("/admin", basicAuth, adminRoutes);
  const server = app.listen(PORT);
  const baseURL = `http://localhost:${PORT}`;

  try {
    // --- TEST 1: Basic Authentication Guard ---
    try {
      await axios.get(`${baseURL}/admin/settings`);
      check(false, "Should reject unauthenticated settings request");
    } catch (err) {
      check(err.response.status === 401, "1. Settings requests are protected by Basic Auth");
    }

    // --- TEST 2: Valid HTTP PATCH Settings ---
    const updatePayload = {
      workingHours: "10 AM - 6 PM IST",
      followUpTimings: { first: 1, second: 12, third: 48 },
      featureFlags: {
        botEnabled: false,
        aiEnabled: true,
        followupsEnabled: false,
        maintenanceMode: true,
        dashboardEnabled: false
      }
    };

    const patchRes = await axios.patch(`${baseURL}/admin/settings`, updatePayload, { headers: authHeaders });
    check(patchRes.status === 200, "2. Settings update responds with 200");
    check(patchRes.data.success === true, "3. Settings update returns success flag");

    // --- TEST 3: Validation Constraints on Settings ---
    try {
      await axios.patch(`${baseURL}/admin/settings`, {
        followUpTimings: { first: -5, second: 12, third: 48 }
      }, { headers: authHeaders });
      check(false, "Should block negative followUpTimings values");
    } catch (err) {
      check(err.response.status === 400, "4. Rejects negative follow-up intervals");
    }

    try {
      await axios.patch(`${baseURL}/admin/settings`, {
        featureFlags: { botEnabled: "not_a_boolean" }
      }, { headers: authHeaders });
      check(false, "Should block non-boolean featureFlags");
    } catch (err) {
      check(err.response.status === 400, "5. Rejects non-boolean feature flags");
    }

    // --- TEST 4: Database Settings Check & Audit Trail Logging ---
    const dbSettings = await CompanySettings.findOne();
    check(dbSettings.workingHours === "10 AM - 6 PM IST", "6. Updated settings persisted in MongoDB");
    check(dbSettings.featureFlags.botEnabled === false, "7. Feature flags persisted correctly");

    const audits = await AdminAudit.find();
    check(audits.length > 0, "8. Audit log created successfully in DB");
    check(audits[0].action === "UPDATE_SETTINGS", "9. Audit action set to UPDATE_SETTINGS");
    check(audits[0].oldValue.workingHours === "9-5", "10. Audit tracks oldValue correctly");
    check(audits[0].newValue.workingHours === "10 AM - 6 PM IST", "11. Audit tracks newValue correctly");
    check(audits[0].ip !== undefined, "12. Audit records client IP address");

    // --- TEST 5: Transactional Catalog Upload Flow ---
    // Create a mock PDF file to upload
    const mockPdfPath = path.join(__dirname, "test_catalog.pdf");
    fs.writeFileSync(mockPdfPath, "%PDF-1.4 test content");

    const form = new FormData();
    form.append("catalog", fs.createReadStream(mockPdfPath));

    const initialSettings = await CompanySettings.findOne();
    const initialVersion = initialSettings.catalog?.version || 0;

    console.log("   Uploading catalog...");
    const uploadRes = await axios.post(`${baseURL}/admin/catalog`, form, {
      headers: {
        ...form.getHeaders(),
        ...authHeaders
      }
    });

    console.log("   uploadRes.data response:", JSON.stringify(uploadRes.data, null, 2));

    check(uploadRes.status === 200, "13. Catalog upload responds with 200");
    check(uploadRes.data.catalog.status === "ACTIVE", "14. Deployed catalog status sets to ACTIVE");
    check(uploadRes.data.catalog.mediaId === "wamid_mock_test_media_id_999", "15. Deployed catalog contains correct media ID");
    check(uploadRes.data.catalog.version > initialVersion, "16. Catalog version increments correctly");

    // Check DB catalog upload logs
    const catalogAudits = await AdminAudit.find({ action: { $in: ["UPLOAD_CATALOG_PENDING", "UPLOAD_CATALOG_SUCCESS"] } }).sort({ createdAt: 1 });
    check(catalogAudits.length === 2, "17. Transactional upload writes PENDING and SUCCESS logs");
    check(catalogAudits[0].action === "UPLOAD_CATALOG_PENDING", "18. Initial transactional stage logged as PENDING");
    check(catalogAudits[1].action === "UPLOAD_CATALOG_SUCCESS", "19. Second transactional stage logged as SUCCESS");

    // Cleanup mock files
    if (fs.existsSync(mockPdfPath)) fs.unlinkSync(mockPdfPath);

    console.log("\n=======================================================");
    console.log("🎉 ALL SPRINT 1 BACKEND VERIFICATION TESTS PASSED!");
    console.log("=======================================================");
    
    server.close();
    await mongoose.connection.close();
    process.exit(0);

  } catch (err) {
    console.error("❌ Test run failed with error:", err.message);
    if (err.response) {
      console.error("Response data:", err.response.data);
    }
    server.close();
    await mongoose.connection.close();
    process.exit(1);
  }
}

run();
