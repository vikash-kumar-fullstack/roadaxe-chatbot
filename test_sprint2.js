require("dotenv").config();
const express = require("express");
const axios = require("axios");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");

const connectDB = require("./db");
const Lead = require("./models/Lead");
const MessageLog = require("./models/MessageLog");
const AdminAudit = require("./models/AdminAudit");
const adminRoutes = require("./routes/admin");
const { getRedisClient } = require("./services/queue");

const PORT = 3005;
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASS = process.env.ADMIN_PASS || "admin12345!";

const authHeaders = {
  Authorization: "Basic " + Buffer.from(`${ADMIN_USER}:${ADMIN_PASS}`).toString("base64")
};

const check = (condition, message) => {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASS: ${message}`);
};

async function run() {
  console.log("🚀 STARTING SPRINT 2 BACKEND VERIFICATION SUITE...");

  // 1. Establish DB Connection
  await mongoose.connect(process.env.MONGO_URI);
  console.log("🔌 Connected to test database.");

  // Clear existing collections for testing reproducibility
  await Lead.deleteMany({});
  await MessageLog.deleteMany({});
  await AdminAudit.deleteMany({});

  // 2. Seed test leads and message logs
  const lead1 = await Lead.create({
    name: "Nisanta Kumar",
    phone: "918888800001",
    status: "NEW",
    conversationState: "ACTIVE",
    isPaused: false,
    source: "IndiaMART",
    lastMessageAt: new Date()
  });

  const lead2 = await Lead.create({
    name: "Alex Smith",
    phone: "918888800002",
    status: "RESPONDED",
    conversationState: "ACTIVE",
    isPaused: true,
    source: "WhatsApp",
    lastMessageAt: new Date(Date.now() - 10 * 60 * 1000)
  });

  const lead3 = await Lead.create({
    name: "Bob Jones",
    phone: "918888800003",
    status: "INTERESTED",
    conversationState: "ACTIVE",
    isPaused: false,
    source: "WhatsApp",
    lastMessageAt: new Date(Date.now() - 30 * 60 * 1000),
    product: "Fire Rated Doors"
  });

  // Seed message logs for lead 1
  await MessageLog.create({
    leadId: lead1._id,
    phone: lead1.phone,
    direction: "INBOUND",
    text: "Hello, I want safety doors.",
    sender: "CUSTOMER"
  });

  await MessageLog.create({
    leadId: lead1._id,
    phone: lead1.phone,
    direction: "OUTBOUND",
    text: "Here is our product catalog.",
    sender: "BOT",
    status: "DELIVERED"
  });

  // Seed message logs for lead 3
  await MessageLog.create({
    leadId: lead3._id,
    phone: lead3.phone,
    direction: "INBOUND",
    text: "Option 1",
    sender: "CUSTOMER"
  });

  await MessageLog.create({
    leadId: lead3._id,
    phone: lead3.phone,
    direction: "OUTBOUND",
    text: "Detailed pricing options for Fire doors.",
    sender: "BOT",
    status: "READ"
  });

  // 3. Start Test Server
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
    // --- TEST 1: GET /admin/dashboard Aggregations ---
    const dashboardRes = await axios.get(`${baseURL}/admin/dashboard`, { headers: authHeaders });
    check(dashboardRes.status === 200, "1. Dashboard responds with 200 OK");
    check(dashboardRes.data.totalLeads === 3, "2. Correct totalLeads count");
    check(dashboardRes.data.newLeads === 1, "3. Correct newLeads count");
    check(dashboardRes.data.responded === 1, "4. Correct responded leads count");
    check(dashboardRes.data.interested === 1, "5. Correct interested leads count");
    check(dashboardRes.data.humanActive === 1, "6. Correct humanActive (paused) leads count");
    check(dashboardRes.data.conversionPercent === 33, "7. Conversion percent is correctly aggregated (33%)");
    check(dashboardRes.data.deliveryPercent === 100, "8. Outbound message delivery percent computed as 100%");
    check(dashboardRes.data.leadTrend7d.length === 7, "9. Lead trend has exactly 7 days of metrics");
    check(dashboardRes.data.leadTrend7d[6].count === 3, "10. Today's lead count trend shows 3");

    // --- TEST 2: Redis Caching Layer ---
    const redis = getRedisClient();
    if (redis) {
      const cachedDashboard = await redis.get("analytics:dashboard");
      check(cachedDashboard !== null, "11. Dashboard results are successfully cached in Redis");
      const parsedCached = JSON.parse(cachedDashboard);
      check(parsedCached.totalLeads === 3, "12. Cached data is consistent");
    } else {
      console.log("   ⚠️ Redis offline, skipping Redis cache assertions.");
    }

    // --- TEST 3: GET /admin/leads Search & Filtering & Pagination ---
    // Search keyword Nisanta
    const searchRes = await axios.get(`${baseURL}/admin/leads?search=Nisanta`, { headers: authHeaders });
    check(searchRes.data.leads.length === 1, "13. Searches lead successfully by name");
    check(searchRes.data.leads[0].phone === "918888800001", "14. Search resolves correct phone matching search parameter");

    // Filter by isPaused
    const pauseFilterRes = await axios.get(`${baseURL}/admin/leads?isPaused=true`, { headers: authHeaders });
    check(pauseFilterRes.data.leads.length === 1, "15. Filters leads correctly by isPaused state");
    check(pauseFilterRes.data.leads[0].name === "Alex Smith", "16. Resolves correct document on filter search");

    // --- TEST 4: Lead History timeline logs ---
    const historyRes = await axios.get(`${baseURL}/admin/leads/${lead1._id}/history`, { headers: authHeaders });
    check(historyRes.status === 200, "17. Timeline history responds with 200 OK");
    check(historyRes.data.length === 2, "18. Lead timeline contains exactly 2 logged messages");
    check(historyRes.data[0].direction === "INBOUND", "19. Inbound message resolved correctly in chronology");
    check(historyRes.data[1].direction === "OUTBOUND", "20. Outbound message resolved correctly in chronology");
    check(historyRes.data[1].sender === "BOT", "21. Sender type resolves correctly");

    // --- TEST 5: PATCH /admin/leads/:id validated status wrappers ---
    const oldAuditCount = await AdminAudit.countDocuments();
    const patchLeadRes = await axios.patch(`${baseURL}/admin/leads/${lead2._id}`, {
      status: "INTERESTED",
      isPaused: false
    }, { headers: authHeaders });

    check(patchLeadRes.status === 200, "22. PATCH lead updates state successfully with 200");
    check(patchLeadRes.data.lead.status === "INTERESTED", "23. MongoDB status updated to INTERESTED");
    check(patchLeadRes.data.lead.isPaused === false, "24. MongoDB isPaused updated to false");

    // Check DB AdminAudit log
    const newAuditCount = await AdminAudit.countDocuments();
    check(newAuditCount === oldAuditCount + 1, "25. Lead updates write corresponding log to AdminAudit");
    const auditRecord = await AdminAudit.findOne({ action: "UPDATE_LEAD" });
    check(auditRecord.oldValue.status === "RESPONDED", "26. Audit logs old values properly");
    check(auditRecord.newValue.status === "INTERESTED", "27. Audit logs new values properly");
    check(auditRecord.targetId === lead2._id.toString(), "28. Audit logs targetId properly");

    console.log("\n=======================================================");
    console.log("🎉 ALL SPRINT 2 BACKEND VERIFICATION TESTS PASSED!");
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
