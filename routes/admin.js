const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const CompanySettings = require("../models/CompanySettings");
const AdminAudit = require("../models/AdminAudit");
const Lead = require("../models/Lead");
const MessageLog = require("../models/MessageLog");
const Product = require("../models/Product");
const Template = require("../models/Template");
const AiPrompt = require("../models/AiPrompt");
const Executive = require("../models/Executive");
const FeatureFlag = require("../models/FeatureFlag");
const DeadLetterJob = require("../models/DeadLetterJob");
const { getRedisClient, addJob } = require("../services/queue");

const router = express.Router();

// Ensure upload directory exists
const uploadDir = path.join(__dirname, "../uploads/catalogs");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage engine configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "catalog-" + uniqueSuffix + ".pdf");
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"));
    }
  }
});

// Helper for generating 7-day aggregation trends filled with empty days
async function get7DayTrend(model, matchQuery, dateField = "createdAt") {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const pipeline = [
    { $match: { ...matchQuery, [dateField]: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: `$${dateField}` } },
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ];
  const aggregation = await model.aggregate(pipeline);
  
  const dataMap = new Map(aggregation.map(item => [item._id, item.count]));
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const dateStr = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    result.push({
      date: dateStr,
      count: dataMap.get(dateStr) || 0
    });
  }
  return result;
}

/* GET dashboard analytics */
router.get("/dashboard", async (req, res) => {
  const redis = getRedisClient();
  const cacheKey = "analytics:dashboard";

  try {
    if (redis) {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return res.json(JSON.parse(cached));
      }
    }

    // Compute live metrics
    const totalLeads = await Lead.countDocuments();
    const newLeads = await Lead.countDocuments({ status: "NEW" });
    const responded = await Lead.countDocuments({ status: "RESPONDED" });
    const interested = await Lead.countDocuments({ status: "INTERESTED" });
    const optedOut = await Lead.countDocuments({ status: "OPTED_OUT" });
    const humanActive = await Lead.countDocuments({ isPaused: true });

    // Today's conversations (any lead updated/saved in the last 24 hours)
    const past24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const todayConversations = await Lead.countDocuments({ lastMessageAt: { $gte: past24Hours } });

    // Conversion rate
    const conversionPercent = totalLeads > 0 ? Math.round((interested / totalLeads) * 100) : 0;

    // Outbound delivery rate
    const totalOutbound = await MessageLog.countDocuments({ direction: "OUTBOUND" });
    const deliveredOutbound = await MessageLog.countDocuments({
      direction: "OUTBOUND",
      status: { $in: ["DELIVERED", "READ"] }
    });
    const deliveryPercent = totalOutbound > 0 ? Math.round((deliveredOutbound / totalOutbound) * 100) : 100;

    // Past 7 Days Trends
    const leadTrend7d = await get7DayTrend(Lead, {});
    const messagesSent7d = await get7DayTrend(MessageLog, { direction: "OUTBOUND" });
    const followups7d = await get7DayTrend(MessageLog, { direction: "OUTBOUND", sender: "SYSTEM" });
    const interestRate7d = await get7DayTrend(Lead, { status: "INTERESTED" }, "updatedAt");
    const optoutRate7d = await get7DayTrend(Lead, { status: "OPTED_OUT" }, "updatedAt");

    // Enriched aggregations for V2 Dashboards
    const leadsBySource = await Lead.aggregate([
      { $group: { _id: "$leadSource.platform", count: { $sum: 1 } } }
    ]);

    const campaignPerformance = await Lead.aggregate([
      {
        $group: {
          _id: "$leadSource.campaign",
          total: { $sum: 1 },
          converted: {
            $sum: {
              $cond: [{ $in: ["$status", ["INTERESTED", "CONVERTED"]] }, 1, 0]
            }
          }
        }
      }
    ]);

    const whatsappDeliveryStats = await MessageLog.aggregate([
      { $match: { direction: "OUTBOUND" } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);

    const executivePerformance = await Executive.find({ active: true }).select("name phone currentLoad specialization");

    const data = {
      totalLeads,
      newLeads,
      responded,
      interested,
      optedOut,
      humanActive,
      todayConversations,
      conversionPercent,
      deliveryPercent,
      leadTrend7d,
      messagesSent7d,
      followups7d,
      interestRate7d,
      optoutRate7d,
      leadsBySource,
      campaignPerformance,
      whatsappDeliveryStats,
      executivePerformance
    };

    if (redis) {
      await redis.set(cacheKey, JSON.stringify(data), "EX", 300); // 5 min TTL
    }

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* GET granular analytics (funnel + metrics) */
router.get("/analytics", async (req, res) => {
  const range = req.query.range || "7d";
  let days = 7;
  if (range === "30d") days = 30;
  if (range === "90d") days = 90;
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const redis = getRedisClient();
  const cacheKey = `analytics:range:${range}`;

  try {
    if (redis) {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return res.json(JSON.parse(cached));
      }
    }

    // Compute Funnel
    const received = await Lead.countDocuments({ createdAt: { $gte: sinceDate } });
    const responded = await Lead.countDocuments({ createdAt: { $gte: sinceDate }, status: { $in: ["RESPONDED", "INTERESTED", "OPTED_OUT"] } });
    const interested = await Lead.countDocuments({ createdAt: { $gte: sinceDate }, status: "INTERESTED" });
    const humanActive = await Lead.countDocuments({ createdAt: { $gte: sinceDate }, isPaused: true });
    const converted = interested;

    // Compute Metrics
    const replyPercent = received > 0 ? Math.round((responded / received) * 100) : 0;
    const followupPercent = received > 0 ? Math.round((await Lead.countDocuments({ createdAt: { $gte: sinceDate }, followupCount: { $gt: 0 } }) / received) * 100) : 0;
    const conversionPercent = received > 0 ? Math.round((interested / received) * 100) : 0;
    const dropoffPercent = 100 - conversionPercent;

    // Average Response Time in seconds (first response time check)
    const logs = await MessageLog.find({ createdAt: { $gte: sinceDate } }).sort({ createdAt: 1 });
    let totalTime = 0;
    let matchesCount = 0;
    const lastInboundMap = new Map();

    for (const log of logs) {
      if (log.direction === "INBOUND") {
        lastInboundMap.set(log.phone, log.createdAt.getTime());
      } else if (log.direction === "OUTBOUND" && log.sender === "BOT") {
        const inboundTime = lastInboundMap.get(log.phone);
        if (inboundTime) {
          const diffSeconds = (log.createdAt.getTime() - inboundTime) / 1000;
          if (diffSeconds > 0 && diffSeconds < 3600) { // standard 1 hour ceiling
            totalTime += diffSeconds;
            matchesCount++;
          }
          lastInboundMap.delete(log.phone);
        }
      }
    }
    const avgResponseTime = matchesCount > 0 ? Math.round(totalTime / matchesCount) : 0;

    // Top Products
    const topProductsRaw = await Lead.aggregate([
      { $match: { createdAt: { $gte: sinceDate }, product: { $ne: null } } },
      { $group: { _id: "$product", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);
    const topProducts = topProductsRaw.map(p => ({ product: p._id, count: p.count }));

    // AI Usage rate
    const botLogs = await MessageLog.countDocuments({ createdAt: { $gte: sinceDate }, direction: "OUTBOUND", sender: "BOT" });
    const allOutbound = await MessageLog.countDocuments({ createdAt: { $gte: sinceDate }, direction: "OUTBOUND" });
    const aiUsagePercent = allOutbound > 0 ? Math.round((botLogs / allOutbound) * 100) : 0;

    const data = {
      funnel: {
        received,
        responded,
        interested,
        humanActive,
        converted
      },
      metrics: {
        replyPercent,
        followupPercent,
        conversionPercent,
        avgResponseTime,
        topProducts,
        aiUsagePercent,
        dropoffPercent
      }
    };

    if (redis) {
      await redis.set(cacheKey, JSON.stringify(data), "EX", 300);
    }

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* GET leads paginated directory */
router.get("/leads", async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const search = req.query.search || "";
  const status = req.query.status || "";
  const isPaused = req.query.isPaused;

  const filter = {};

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { phone: { $regex: search, $options: "i" } }
    ];
  }

  if (status) {
    filter.status = status.toUpperCase();
  }

  if (typeof isPaused !== "undefined" && isPaused !== "") {
    filter.isPaused = isPaused === "true";
  }

  try {
    const skip = (page - 1) * limit;
    const totalLeads = await Lead.countDocuments(filter);
    const leads = await Lead.find(filter)
      .sort({ lastMessageAt: -1 })
      .skip(skip)
      .limit(limit);

    const totalPages = Math.ceil(totalLeads / limit);

    res.json({
      leads,
      totalPages,
      currentPage: page,
      totalLeads
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* GET lead timeline history log */
router.get("/leads/:id/history", async (req, res) => {
  const { id } = req.params;
  const limit = parseInt(req.query.limit) || 50;
  const page = parseInt(req.query.page) || 1;
  const skip = (page - 1) * limit;

  try {
    const lead = await Lead.findById(id);
    if (!lead) {
      return res.status(404).json({ error: "Lead not found" });
    }

    const logs = await MessageLog.find({ leadId: lead._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Return chronological order for UI display
    res.json(logs.reverse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* PATCH update lead status wrapper (with validations and audits) */
router.patch("/leads/:id", async (req, res) => {
  const { id } = req.params;
  const { status, isPaused, name } = req.body;

  const allowedStatus = ["NEW", "RESPONDED", "INTERESTED", "OPTED_OUT"];
  if (status && !allowedStatus.includes(status.toUpperCase())) {
    return res.status(400).json({ error: "Invalid status value" });
  }
  if (typeof isPaused !== "undefined" && typeof isPaused !== "boolean") {
    return res.status(400).json({ error: "isPaused must be a boolean" });
  }

  try {
    const lead = await Lead.findById(id);
    if (!lead) return res.status(404).json({ error: "Lead not found" });

    const oldValues = {
      status: lead.status,
      isPaused: lead.isPaused,
      name: lead.name
    };

    const newValues = {};
    if (status) newValues.status = status.toUpperCase();
    if (typeof isPaused !== "undefined") newValues.isPaused = isPaused;
    if (name) newValues.name = name;

    // Apply updates
    Object.assign(lead, newValues);
    const updated = await lead.save();

    // Log Admin Audit trail
    await AdminAudit.create({
      action: "UPDATE_LEAD",
      user: "admin",
      targetId: id,
      oldValue: oldValues,
      newValue: newValues,
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.json({ success: true, lead: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* GET settings */
router.get("/settings", async (req, res) => {
  const settings = await CompanySettings.findOne();
  res.json(settings);
});

/* Update Settings Handler */
const updateSettings = async (req, res) => {
  const { followUpTimings, services, ai, featureFlags } = req.body;

  // Validation checks
  if (followUpTimings) {
    const { first, second, third } = followUpTimings;
    if (
      typeof first !== "number" || first < 0 ||
      typeof second !== "number" || second < 0 ||
      typeof third !== "number" || third < 0
    ) {
      return res.status(400).json({ error: "Invalid followUpTimings values. Must be positive numbers." });
    }
  }

  if (services && !Array.isArray(services)) {
    return res.status(400).json({ error: "Services must be a valid array of strings." });
  }

  if (ai && typeof ai.enabled !== "undefined" && typeof ai.enabled !== "boolean") {
    return res.status(400).json({ error: "AI enabled status must be a boolean." });
  }

  if (featureFlags) {
    const flags = ["botEnabled", "aiEnabled", "followupsEnabled", "maintenanceMode", "dashboardEnabled"];
    for (const flag of flags) {
      if (typeof featureFlags[flag] !== "undefined" && typeof featureFlags[flag] !== "boolean") {
        return res.status(400).json({ error: `Feature flag ${flag} must be a boolean.` });
      }
    }
  }

  try {
    const oldSettings = await CompanySettings.findOne() || {};

    const updated = await CompanySettings.findOneAndUpdate(
      {},
      req.body,
      {
        new: true,
        upsert: true
      }
    );

    if (featureFlags && typeof featureFlags.botEnabled !== "undefined") {
      const { pauseQueue, resumeQueue } = require("../services/queue");
      if (featureFlags.botEnabled === false) {
        await pauseQueue("messageQueue");
      } else {
        await resumeQueue("messageQueue");
      }
    }

    const { loadCompanySettings } = require("../services/companyConfig");
    await loadCompanySettings(true); // 🔥 refresh cache

    // Write to Audit Trail
    await AdminAudit.create({
      action: "UPDATE_SETTINGS",
      user: "admin",
      oldValue: oldSettings,
      newValue: updated,
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.json({ success: true, updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/* UPDATE settings (POST) */
router.post("/settings", updateSettings);

/* UPDATE settings (PATCH) */
router.patch("/settings", updateSettings);

/* Versioned Catalog Transactional Upload */
router.post("/catalog", upload.single("catalog"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No PDF file uploaded" });
  }

  const { getCompanySettings, loadCompanySettings } = require("../services/companyConfig");
  const settingsCache = await getCompanySettings() || {};
  const currentVersion = settingsCache.catalog?.version || 0;
  const nextVersion = currentVersion + 1;

  const tempPath = req.file.path;
  const catalogMeta = {
    version: nextVersion,
    path: tempPath,
    uploadedAt: new Date(),
    mediaId: settingsCache.catalog?.mediaId || "",
    status: "PENDING"
  };

  try {
    let settingsDoc = await CompanySettings.findOne();
    if (!settingsDoc) {
      settingsDoc = new CompanySettings({});
    }

    const oldCatalog = settingsDoc.catalog ? settingsDoc.catalog.toObject() : null;

    // Set catalog status to PENDING
    settingsDoc.catalog = catalogMeta;
    // Push new catalog to history
    settingsDoc.catalogs.push(catalogMeta);
    await settingsDoc.save();
    await loadCompanySettings(true);

    // Audit PENDING state
    await AdminAudit.create({
      action: "UPLOAD_CATALOG_PENDING",
      user: "admin",
      oldValue: oldCatalog,
      newValue: catalogMeta,
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    // 2. Upload to WhatsApp Media Endpoint
    const { uploadMediaFile } = require("../services/mediaStore");
    const mediaId = await uploadMediaFile(tempPath);

    // 3. Mark ACTIVE on success
    const finalCatalogMeta = {
      ...catalogMeta,
      mediaId,
      status: "ACTIVE"
    };

    settingsDoc = await CompanySettings.findOne();
    
    // Archive all previous active catalogs in history
    settingsDoc.catalogs.forEach(c => {
      if (c.status === "ACTIVE") {
        c.status = "ARCHIVED";
      }
    });

    // Set active catalog
    settingsDoc.catalog = finalCatalogMeta;

    // Update in history array too
    const histCatalog = settingsDoc.catalogs.find(c => c.version === nextVersion);
    if (histCatalog) {
      histCatalog.mediaId = mediaId;
      histCatalog.status = "ACTIVE";
    }

    await settingsDoc.save();
    await loadCompanySettings(true);

    await AdminAudit.create({
      action: "UPLOAD_CATALOG_SUCCESS",
      user: "admin",
      oldValue: catalogMeta,
      newValue: finalCatalogMeta,
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.json({ success: true, catalog: finalCatalogMeta });
  } catch (err) {
    console.error("❌ Failed to process catalog upload:", err);

    // 4. Mark FAILED on error
    const failedCatalogMeta = {
      ...catalogMeta,
      status: "FAILED"
    };

    const settingsDoc = await CompanySettings.findOne();
    if (settingsDoc) {
      settingsDoc.catalog = failedCatalogMeta;
      const histCatalog = settingsDoc.catalogs.find(c => c.version === nextVersion);
      if (histCatalog) {
        histCatalog.status = "FAILED";
      }
      await settingsDoc.save();
      await loadCompanySettings(true);
    }

    await AdminAudit.create({
      action: "UPLOAD_CATALOG_FAILED",
      user: "admin",
      oldValue: catalogMeta,
      newValue: failedCatalogMeta,
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.status(500).json({ error: `Upload to WhatsApp failed: ${err.message}` });
  }
});

/* POST rollback catalog version */
router.post("/catalog/rollback", async (req, res) => {
  const { version } = req.body;
  if (!version) {
    return res.status(400).json({ error: "Version is required for rollback" });
  }

  try {
    const settings = await CompanySettings.findOne();
    if (!settings) {
      return res.status(404).json({ error: "Company settings not found" });
    }

    // Find the historical catalog entry
    const targetCatalog = settings.catalogs.find(c => c.version === Number(version));
    if (!targetCatalog) {
      return res.status(404).json({ error: `Catalog version ${version} not found in history` });
    }

    if (targetCatalog.status === "FAILED" || targetCatalog.status === "PENDING") {
      return res.status(400).json({ error: `Cannot rollback to a catalog with status ${targetCatalog.status}` });
    }

    const oldCatalog = settings.catalog ? settings.catalog.toObject() : null;

    // Archive current active catalog in history
    settings.catalogs.forEach(c => {
      if (c.status === "ACTIVE") {
        c.status = "ARCHIVED";
      }
    });

    // Mark target active in history
    targetCatalog.status = "ACTIVE";

    // Set active catalog
    settings.catalog = {
      version: targetCatalog.version,
      path: targetCatalog.path,
      uploadedAt: targetCatalog.uploadedAt,
      mediaId: targetCatalog.mediaId,
      status: "ACTIVE"
    };

    await settings.save();
    const { loadCompanySettings } = require("../services/companyConfig");
    await loadCompanySettings(true); // refresh cache

    // Write to Audit Trail
    await AdminAudit.create({
      action: "ROLLBACK_CATALOG",
      user: "admin",
      targetId: String(version),
      oldValue: oldCatalog,
      newValue: settings.catalog,
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.json({ success: true, catalog: settings.catalog });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* Send manual message & pause automation */
router.post("/message", async (req, res) => {
  const { phone, message } = req.body;
  if (!phone || !message) {
    return res.status(400).json({ error: "Missing phone or message" });
  }

  try {
    // 1. Send the message
    const { sendText } = require("../services/whatsapp");
    await sendText(phone, message, "HUMAN");

    // 2. Pause automation for human takeover
    await Lead.findOneAndUpdate(
      { phone },
      { isPaused: true, status: "RESPONDED", conversationState: "ACTIVE" },
      { upsert: true, new: true }
    );

    res.json({ success: true, message: "Manual message sent, automation paused." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* --- PRODUCT CRUD ENDPOINTS --- */

/* GET products list */
router.get("/products", async (req, res) => {
  try {
    const products = await Product.find({ isDeleted: { $ne: true } }).sort({ priority: -1, createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* GET single product details */
router.get("/products/:id", async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* POST create product */
router.post("/products", async (req, res) => {
  const { name, priceText, description, pdf, images, video, priority, keywords, active } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Product name is required" });
  }

  try {
    const product = await Product.create({
      name,
      priceText,
      description,
      pdf,
      images: images || [],
      video,
      priority: priority || 0,
      keywords: keywords || [],
      active: typeof active !== "undefined" ? active : true,
      version: 1
    });

    // Write to Audit Trail
    await AdminAudit.create({
      action: "CREATE_PRODUCT",
      user: "admin",
      targetId: product._id.toString(),
      oldValue: null,
      newValue: product.toObject(),
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.status(201).json({ success: true, product });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* PATCH update product */
router.patch("/products/:id", async (req, res) => {
  const { id } = req.params;
  const { name, priceText, description, pdf, images, video, priority, keywords, active } = req.body;

  try {
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ error: "Product not found" });

    const oldValues = product.toObject();

    // Increment version upon changes
    const newValues = {
      ...req.body,
      version: (product.version || 1) + 1
    };

    Object.assign(product, newValues);
    const updated = await product.save();

    // Write to Audit Trail
    await AdminAudit.create({
      action: "UPDATE_PRODUCT",
      user: "admin",
      targetId: id,
      oldValue: oldValues,
      newValue: updated.toObject(),
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.json({ success: true, product: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* DELETE product */
router.delete("/products/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const product = await Product.findOne({ _id: id, isDeleted: { $ne: true } });
    if (!product) return res.status(404).json({ error: "Product not found" });

    const oldValues = product.toObject();

    product.isDeleted = true;
    product.deletedAt = new Date();
    await product.save();

    // Write to Audit Trail
    await AdminAudit.create({
      action: "DELETE_PRODUCT",
      user: "admin",
      targetId: id,
      oldValue: oldValues,
      newValue: { isDeleted: true, deletedAt: product.deletedAt },
      correlationId: req.correlationId || "system",
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress
    });

    res.json({ success: true, message: "Product deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* Block all modification verbs on audit logs (immutability) */
router.all("/audit-logs", (req, res, next) => {
  if (req.method !== "GET") {
    return res.status(403).json({ error: "Audit logs are read-only and immutable" });
  }
  next();
});

/* GET paginated audit logs */
router.get("/audit-logs", async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;

  try {
    const skip = (page - 1) * limit;
    const total = await AdminAudit.countDocuments();
    const logs = await AdminAudit.find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.json({
      logs,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      totalLogs: total
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* --- TEMPLATES CRUD --- */
router.get("/templates", async (req, res) => {
  try {
    const templates = await Template.find({}).sort({ createdAt: -1 });
    res.json(templates);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/templates", async (req, res) => {
  try {
    const template = await Template.create(req.body);
    await AdminAudit.create({
      action: "TEMPLATE_CREATED",
      targetId: template._id.toString(),
      newValue: template.toObject(),
      correlationId: req.correlationId
    });
    res.status(201).json(template);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch("/templates/:id", async (req, res) => {
  try {
    const old = await Template.findById(req.params.id);
    const template = await Template.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!template) return res.status(404).json({ error: "Template not found" });
    await AdminAudit.create({
      action: "TEMPLATE_UPDATED",
      targetId: template._id.toString(),
      oldValue: old ? old.toObject() : null,
      newValue: template.toObject(),
      correlationId: req.correlationId
    });
    res.json(template);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/templates/:id", async (req, res) => {
  try {
    const old = await Template.findById(req.params.id);
    const template = await Template.findByIdAndDelete(req.params.id);
    if (!template) return res.status(404).json({ error: "Template not found" });
    await AdminAudit.create({
      action: "TEMPLATE_DELETED",
      targetId: template._id.toString(),
      oldValue: old ? old.toObject() : null,
      correlationId: req.correlationId
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* --- AI PROMPTS CRUD --- */
router.get("/prompts", async (req, res) => {
  try {
    const prompts = await AiPrompt.find({}).sort({ createdAt: -1 });
    res.json(prompts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/prompts", async (req, res) => {
  try {
    const prompt = await AiPrompt.create(req.body);
    await AdminAudit.create({
      action: "AI_PROMPT_CREATED",
      targetId: prompt._id.toString(),
      newValue: prompt.toObject(),
      correlationId: req.correlationId
    });
    res.status(201).json(prompt);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch("/prompts/:id", async (req, res) => {
  try {
    const old = await AiPrompt.findById(req.params.id);
    const prompt = await AiPrompt.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!prompt) return res.status(404).json({ error: "Prompt config not found" });
    await AdminAudit.create({
      action: "AI_PROMPT_UPDATED",
      targetId: prompt._id.toString(),
      oldValue: old ? old.toObject() : null,
      newValue: prompt.toObject(),
      correlationId: req.correlationId
    });
    res.json(prompt);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/prompts/:id", async (req, res) => {
  try {
    const old = await AiPrompt.findById(req.params.id);
    const prompt = await AiPrompt.findByIdAndDelete(req.params.id);
    if (!prompt) return res.status(404).json({ error: "Prompt config not found" });
    await AdminAudit.create({
      action: "AI_PROMPT_DELETED",
      targetId: prompt._id.toString(),
      oldValue: old ? old.toObject() : null,
      correlationId: req.correlationId
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* --- EXECUTIVES CRUD --- */
router.get("/executives", async (req, res) => {
  try {
    const executives = await Executive.find({}).sort({ name: 1 });
    res.json(executives);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/executives", async (req, res) => {
  try {
    const exec = await Executive.create(req.body);
    await AdminAudit.create({
      action: "EXECUTIVE_CREATED",
      targetId: exec._id.toString(),
      newValue: exec.toObject(),
      correlationId: req.correlationId
    });
    res.status(201).json(exec);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch("/executives/:id", async (req, res) => {
  try {
    const old = await Executive.findById(req.params.id);
    const exec = await Executive.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!exec) return res.status(404).json({ error: "Executive not found" });
    await AdminAudit.create({
      action: "EXECUTIVE_UPDATED",
      targetId: exec._id.toString(),
      oldValue: old ? old.toObject() : null,
      newValue: exec.toObject(),
      correlationId: req.correlationId
    });
    res.json(exec);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/executives/:id", async (req, res) => {
  try {
    const old = await Executive.findById(req.params.id);
    const exec = await Executive.findByIdAndDelete(req.params.id);
    if (!exec) return res.status(404).json({ error: "Executive not found" });
    await AdminAudit.create({
      action: "EXECUTIVE_DELETED",
      targetId: exec._id.toString(),
      oldValue: old ? old.toObject() : null,
      correlationId: req.correlationId
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* --- FEATURE FLAGS CRUD --- */
router.get("/flags", async (req, res) => {
  try {
    const flags = await FeatureFlag.find({}).sort({ key: 1 });
    res.json(flags);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/flags", async (req, res) => {
  try {
    const flag = await FeatureFlag.create(req.body);
    await AdminAudit.create({
      action: "FEATURE_FLAG_CREATED",
      targetId: flag._id.toString(),
      newValue: flag.toObject(),
      correlationId: req.correlationId
    });
    res.status(201).json(flag);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch("/flags/:id", async (req, res) => {
  try {
    const old = await FeatureFlag.findById(req.params.id);
    const flag = await FeatureFlag.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!flag) return res.status(404).json({ error: "Feature flag not found" });
    await AdminAudit.create({
      action: "FEATURE_FLAG_UPDATED",
      targetId: flag._id.toString(),
      oldValue: old ? old.toObject() : null,
      newValue: flag.toObject(),
      correlationId: req.correlationId
    });
    res.json(flag);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/flags/:id", async (req, res) => {
  try {
    const old = await FeatureFlag.findById(req.params.id);
    const flag = await FeatureFlag.findByIdAndDelete(req.params.id);
    if (!flag) return res.status(404).json({ error: "Feature flag not found" });
    await AdminAudit.create({
      action: "FEATURE_FLAG_DELETED",
      targetId: flag._id.toString(),
      oldValue: old ? old.toObject() : null,
      correlationId: req.correlationId
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* --- DEAD LETTER QUEUE (DLQ) --- */
router.get("/failed-jobs", async (req, res) => {
  try {
    const failedJobs = await DeadLetterJob.find({}).sort({ failedAt: -1 });
    res.json(failedJobs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/failed-jobs/:id/retry", async (req, res) => {
  try {
    const dlqJob = await DeadLetterJob.findById(req.params.id);
    if (!dlqJob) return res.status(404).json({ error: "DLQ Job not found" });

    // Enqueue job back into the original queue
    await addJob(dlqJob.queueName, dlqJob.jobName, dlqJob.data);

    // Audit trace
    await AdminAudit.create({
      action: "DLQ_JOB_RETRY_TRIGGERED",
      targetId: dlqJob._id.toString(),
      oldValue: dlqJob.toObject(),
      correlationId: req.correlationId
    });

    // Delete job from DLQ since it is enqueued for retry
    await DeadLetterJob.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: `Job enqueued to ${dlqJob.queueName} successfully.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/failed-jobs/:id", async (req, res) => {
  try {
    const dlqJob = await DeadLetterJob.findById(req.params.id);
    if (!dlqJob) return res.status(404).json({ error: "DLQ Job not found" });
    
    await DeadLetterJob.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
