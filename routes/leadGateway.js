const express = require("express");
const { processLead } = require("../services/leadProcessor");
const { logError, logInfo } = require("../services/logger");

const router = express.Router();

/**
 * Common handler for processing leads in routes.
 */
async function handleIngest(req, res, sourceName) {
  try {
    const source = sourceName || req.query.source || req.body.source;
    if (!source) {
      logError("Ingestion rejected: missing source parameter", null, { correlationId: req.correlationId });
      return res.status(400).json({ error: "Missing source parameter" });
    }

    const payload = req.body.RESPONSE || req.body;
    const result = await processLead(payload, source, { correlationId: req.correlationId });
    
    return res.status(200).json({
      success: true,
      leadId: result.leadId || null,
      status: result.status || null,
      skipped: !!result.skipped,
      reason: result.reason || null
    });
  } catch (err) {
    logError("Error in lead ingest gateway handler", err, { correlationId: req.correlationId });
    return res.status(400).json({
      success: false,
      error: err.message
    });
  }
}

// Unified Ingest Endpoint
router.post("/ingest", (req, res) => handleIngest(req, res));

// Dedicated webhooks
router.post("/indiamart", (req, res) => handleIngest(req, res, "INDIAMART"));
router.post("/google", (req, res) => handleIngest(req, res, "GOOGLE"));
router.post("/facebook", (req, res) => handleIngest(req, res, "FACEBOOK"));
router.post("/website", (req, res) => handleIngest(req, res, "WEBSITE"));
router.post("/crm", (req, res) => handleIngest(req, res, "CRM"));

module.exports = router;
