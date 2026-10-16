require("dotenv").config();
const checkEnv = require("./config/envCheck");
checkEnv();

const express = require("express");
const bodyParser = require("body-parser");
const path = require("path");
const crypto = require("crypto");

// --- Services & Models ---
const connectDB = require("./db");
const Lead = require("./models/Lead");
const { sendText, sendMainMenu, sendWelcomeTemplate, sendCatalog } = require("./services/whatsapp");
const chatbot = require("./services/aiEngine");
const { loadCompanySettings } = require("./services/companyConfig");
const { initMediaStore } = require("./services/mediaStore");

// --- Schedulers ---
const followUpJob = require("./scheduler/followups");
const checkSessionTimeout = require("./scheduler/sessionTimeout");
const adminRoutes = require("./routes/admin");
const leadGatewayRoutes = require("./routes/leadGateway");
const { processLead } = require("./services/leadProcessor");
require("./services/conversation/ConversationEngine");

// --- Queue & Logger ---
const { logInfo, logError, logAlert } = require("./services/logger");
const { initQueueSystem, registerWorker, addJob, acquireLock, releaseLock } = require("./services/queue");

const processedMessageIds = new Set();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json({
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(bodyParser.urlencoded({ extended: false }));

// Correlation ID Middleware
app.use((req, res, next) => {
  const correlationId = req.headers["x-correlation-id"] || crypto.randomBytes(8).toString("hex");
  req.correlationId = correlationId;
  res.setHeader("x-correlation-id", correlationId);
  next();
});

// Basic Auth Middleware
const basicAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.setHeader("WWW-Authenticate", "Basic realm='Admin'");
    return res.status(401).json({ error: "Authentication required" });
  }
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "basic") {
    return res.status(401).json({ error: "Invalid authorization format" });
  }
  const credentials = Buffer.from(parts[1], "base64").toString("ascii").split(":");
  const username = credentials[0];
  const password = credentials[1];
  if (username === process.env.ADMIN_USER && password === process.env.ADMIN_PASS) {
    next();
  } else {
    res.setHeader("WWW-Authenticate", "Basic realm='Admin'");
    return res.status(401).json({ error: "Invalid credentials" });
  }
};

const { getCompanySettings } = require("./services/companyConfig");
const checkDashboardEnabled = async (req, res, next) => {
  // Prevent admin lockout: allow PATCH/POST /settings to update configuration even when dashboard is disabled
  if ((req.path === "/settings" || req.originalUrl === "/admin/settings") && (req.method === "PATCH" || req.method === "POST")) {
    return next();
  }
  try {
    const settings = await getCompanySettings();
    if (settings && settings.featureFlags && settings.featureFlags.dashboardEnabled === false) {
      return res.status(403).json({ error: "Dashboard is disabled" });
    }
  } catch (err) {
    // bypass error
  }
  next();
};

app.use("/public", express.static(path.join(__dirname, "public")));
app.use("/admin", basicAuth, checkDashboardEnabled, adminRoutes);
app.use("/leads", leadGatewayRoutes);
app.use("/admin-panel", basicAuth, checkDashboardEnabled, express.static(path.join(__dirname, "dashboard/dist")));

// --- Routes ---
app.get("/", (req, res) => {
  logInfo("Root endpoint called", { correlationId: req.correlationId });
  res.send("🚀 Indoor Axe Metal Bot is Running");
});

app.get("/health", (req, res) => {
  const mongoose = require("mongoose");
  const isConnected = mongoose.connection.readyState === 1;
  if (isConnected) {
    return res.status(200).json({ status: "OK", database: "connected" });
  } else {
    return res.status(503).json({ status: "DEGRADED", database: "disconnected" });
  }
});

// IndiaMART Webhook
app.post("/indiamart-lead", async (req, res) => {
  try {
    const payload = req.body.RESPONSE || req.body;

    // Verify IndiaMART secret key
    const providedSecret = req.query.secret || req.headers["x-indiamart-secret"] || payload.secret;
    if (!providedSecret || providedSecret !== process.env.INDIAMART_SECRET) {
      logError("Unauthorized: Invalid IndiaMART secret", null, { correlationId: req.correlationId });
      return res.status(401).json({ error: "Unauthorized: Invalid IndiaMART secret" });
    }

    const mobile = (payload.SENDER_MOBILE || payload.SENDER_PHONE || "").replace(/[^0-9]/g, "");
    if (!mobile || mobile.length < 10) {
      logInfo("Skipping IndiaMART lead: invalid phone number", { mobile, correlationId: req.correlationId });
      return res.status(200).json({ skipped: true });
    }

    logInfo("Received backward-compatible IndiaMART webhook, processing via leadProcessor", { mobile, correlationId: req.correlationId });
    const result = await processLead(payload, "INDIAMART", { correlationId: req.correlationId });

    return res.status(200).json({
      success: true,
      leadId: result.leadId || null,
      status: result.status || null,
      skipped: !!result.skipped,
      reason: result.reason || null
    });
  } catch (err) {
    logError("Error in IndiaMART webhook endpoint", err, { correlationId: req.correlationId });
    return res.status(200).json({ success: false });
  }
});

// WhatsApp Verification
app.get("/webhook", (req, res) => {
  if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === process.env.VERIFY_TOKEN) {
    logInfo("WhatsApp webhook verified successfully", { challenge: req.query["hub.challenge"] });
    return res.status(200).send(req.query["hub.challenge"]);
  }
  return res.sendStatus(403);
});

// --- MAIN BOT LOGIC ---
app.post("/webhook", async (req, res) => {
  try {
    // Verify WhatsApp hub signature
    const signature = req.headers["x-hub-signature-256"];
    if (!signature) {
      logError("Unauthorized: WhatsApp Signature missing", null, { correlationId: req.correlationId });
      return res.status(401).send("Unauthorized: Signature missing");
    }

    const elements = signature.split("=");
    const signatureHash = elements[1];
    const expectedHash = crypto
      .createHmac("sha256", process.env.APP_SECRET)
      .update(req.rawBody || "")
      .digest("hex");

    if (signatureHash !== expectedHash) {
      logError(`Unauthorized: WhatsApp Signature mismatch (received: ${signatureHash}, expected: ${expectedHash}). Ensure APP_SECRET in .env matches your Meta App Secret.`, null, { correlationId: req.correlationId });
      return res.status(401).send("Unauthorized: Signature mismatch");
    }

    const statusObj = req.body.entry?.[0]?.changes?.[0]?.value?.statuses?.[0];
    if (statusObj) {
      const rawPhone = statusObj.recipient_id || "";
      const phone = rawPhone.replace(/[^0-9]/g, "");
      const status = (statusObj.status || "").toUpperCase();
      logInfo(`Received WhatsApp status callback for ${phone}: ${status}`, { phone, status, correlationId: req.correlationId });
      if (phone) {
        await Lead.findOneAndUpdate(
          { phone },
          { messageStatus: status, lastDeliveryStatus: status }
        );

        // Track lifecycle statuses in the MessageLog collection
        const MessageLog = require("./models/MessageLog");
        const updates = { status };
        if (status === "DELIVERED") {
          updates.deliveredAt = new Date();
        } else if (status === "READ") {
          updates.readAt = new Date();
        } else if (status === "FAILED") {
          updates.failedReason = statusObj.errors?.[0]?.message || "Unknown error";
        }

        if (statusObj.id) {
          const log = await MessageLog.findOneAndUpdate(
            { messageId: statusObj.id },
            { $set: updates },
            { new: true }
          );

          if (log && log.type === "template" && (log.metadata?.templateStage === "WELCOME" || log.metadata?.templateName?.toLowerCase().includes("welcome")) && log.leadId) {
            if (status === "DELIVERED" || status === "READ") {
              const timelineEvent = `WELCOME_TEMPLATE_${status}`;
              const leadDoc = await Lead.findById(log.leadId);
              if (leadDoc) {
                const eventExists = leadDoc.timeline.some(t => t.event === timelineEvent && String(t.metadata?.messageId) === String(statusObj.id));
                if (!eventExists) {
                  leadDoc.timeline.push({
                    event: timelineEvent,
                    timestamp: new Date(),
                    performedBy: "SYSTEM",
                    metadata: { messageId: statusObj.id }
                  });
                  await leadDoc.save();
                  logInfo(`[WebhookStatus] Logged ${timelineEvent} to lead ${leadDoc.leadId} timeline`);
                }
              }
            }
          }
        }
      }
      return res.sendStatus(200);
    }

    const message = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message) return res.sendStatus(200);

    // Replay Protection / Deduplication
    const messageId = message.id;
    if (messageId) {
      if (processedMessageIds.has(messageId)) {
        logInfo(`♻️ Ignoring duplicate/replay message ID in route handler: ${messageId}`, { messageId, correlationId: req.correlationId });
        return res.sendStatus(200);
      }
      processedMessageIds.add(messageId);
      if (processedMessageIds.size > 5000) {
        const firstItem = processedMessageIds.values().next().value;
        processedMessageIds.delete(firstItem);
      }
    }

    const userName = req.body.entry?.[0]?.changes?.[0]?.value?.contacts?.[0]?.profile?.name || "Guest";
    const jobId = messageId ? `whatsapp_${messageId}` : `whatsapp_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

    logInfo("Received WhatsApp webhook, enqueuing job to messageQueue", { jobId, messageId, correlationId: req.correlationId });

    await addJob("messageQueue", "whatsapp-message", {
      type: "whatsapp-message",
      message,
      userName,
      correlationId: req.correlationId
    }, { jobId });

    return res.sendStatus(200);
  } catch (err) {
    logError("Error in WhatsApp webhook endpoint", err, { correlationId: req.correlationId });
    return res.sendStatus(200);
  }
});

// Schedulers
setInterval(async () => {
  const lockKey = "lock:followUpJob";
  const hasLock = await acquireLock(lockKey, 25 * 60 * 1000);
  if (!hasLock) {
    logInfo("Scheduler skipped: followUpJob is locked by another instance.");
    return;
  }
  try {
    logInfo("⏰ Starting followUpJob under lock");
    await followUpJob();
    logInfo("⏰ Finished followUpJob successfully");
  } catch (err) {
    logError("Scheduler error in followUpJob", err);
  } finally {
    await releaseLock(lockKey);
  }
}, 30 * 60 * 1000);

setInterval(async () => {
  const lockKey = "lock:checkSessionTimeout";
  const hasLock = await acquireLock(lockKey, 50 * 1000);
  if (!hasLock) {
    return;
  }
  try {
    await checkSessionTimeout();
  } catch (err) {
    logError("Scheduler error in checkSessionTimeout", err);
  } finally {
    await releaseLock(lockKey);
  }
}, 60 * 1000);

// Init
(async () => {
  try {
    await connectDB();
    await initQueueSystem();

    // Register Background webhookQueue Worker (concurrency = 5) - Adapted for V2 Compatibility
    registerWorker("webhookQueue", async (job) => {
      const { type, correlationId } = job.data;
      if (type === "indiamart-lead") {
        const { payload } = job.data;
        logInfo(`[Worker webhookQueue] Processing legacy IndiaMART lead job via leadProcessor`, { correlationId });
        await processLead(payload, "INDIAMART", { correlationId });
      }
    }, { concurrency: 5 });

    // Register Background messageQueue Worker (concurrency = 3)
    registerWorker("messageQueue", async (job) => {
      const { type, correlationId } = job.data;
      if (type === "whatsapp-message") {
        const { message, userName } = job.data;
        const userNumber = message.from;
        
        let msgBody = "";
        if (message.type === "text") {
          msgBody = message.text?.body || "";
        } else if (message.type === "interactive") {
          const selection = message.interactive;
          if (selection?.type === "button_reply") {
            msgBody = selection.button_reply.title || "[Button Click]";
          } else if (selection?.type === "list_reply") {
            msgBody = selection.list_reply.title || "[List Select]";
          }
        } else if (message.type === "button") {
          msgBody = message.button?.text || "[Button Click]";
        }

        logInfo(`[Worker messageQueue] Processing WhatsApp message from ${userNumber}: "${msgBody}" (type: ${message.type})`, { userNumber, correlationId });

        // Log inbound message
        const { queueMessageLog } = require("./services/logService");
        queueMessageLog({
          phone: userNumber,
          direction: "INBOUND",
          text: msgBody,
          type: message.type || "text",
          sender: "CUSTOMER",
          messageId: message.id
        });

        // Delegate entire flow routing to the new V2 ConversationEngine
        const { handleInboundMessage } = require("./services/conversation/ConversationEngine");
        await handleInboundMessage(userNumber, userName, message, correlationId);
      }
    }, { concurrency: 3 });

    // Register Background logQueue Worker (concurrency = 5)
    const { processMessageLogJob } = require("./services/logService");
    registerWorker("logQueue", processMessageLogJob, { concurrency: 5 });

    // Register Background whatsappQueue Worker (concurrency = 5)
    const { processWhatsAppQueueJob } = require("./services/whatsapp");
    registerWorker("whatsappQueue", processWhatsAppQueueJob, { concurrency: 5 });

    // Register Background notificationQueue Worker (concurrency = 5)
    const { processNotificationQueueJob } = require("./services/notification");
    registerWorker("notificationQueue", processNotificationQueueJob, { concurrency: 5 });

    // Register Background googleSheetsQueue Worker (concurrency = 5)
    const { processGoogleSheetsQueueJob } = require("./services/googleSheets");
    registerWorker("googleSheetsQueue", processGoogleSheetsQueueJob, { concurrency: 5 });

    const settings = await loadCompanySettings();
    if (settings && settings.featureFlags && settings.featureFlags.botEnabled === false) {
      const { pauseQueue } = require("./services/queue");
      await pauseQueue("messageQueue");
      logInfo("⏸ messageQueue started in PAUSED state (botEnabled feature flag is false)");
    }
    initMediaStore(); // ✅ Auto-Upload Catalog
    logInfo(`🚀 Server running on PORT ${PORT}`);
    app.listen(PORT);
  } catch (err) {
    logError("Failed to initialize server processes", err);
    process.exit(1);
  }
})();