const { addJob } = require("./queue");
const MessageLog = require("../models/MessageLog");
const Lead = require("../models/Lead");

/**
 * Queue a message log event to be saved asynchronously in the background.
 */
async function queueMessageLog(payload) {
  try {
    // We pass the payload to the logQueue in the background
    await addJob("logQueue", "save-log", {
      ...payload,
      timestamp: new Date()
    });
  } catch (err) {
    console.error("❌ Failed to queue message log:", err);
  }
}

/**
 * Process logQueue job to save MessageLog to MongoDB.
 */
async function processMessageLogJob(job) {
  const { phone, direction, text, type, sender, status, messageId, metadata } = job.data;
  if (!phone) return;

  try {
    // 1. Resolve leadId from phone (atomic upsert)
    const { generateLeadId } = require("./leadProcessor");
    let lead = await Lead.findOneAndUpdate(
      { phone },
      {
        $setOnInsert: {
          leadId: generateLeadId(),
          name: "Customer",
          source: "WhatsApp",
          leadSource: { platform: "WHATSAPP", campaign: "DEFAULT", medium: "ORGANIC" }
        }
      },
      { upsert: true, new: true }
    );

    // 2. Generate preview (max 300 chars)
    let previewText = "";
    if (text) {
      previewText = text.substring(0, 300);
    } else if (type === "document") {
      previewText = "[Document Catalog]";
    } else if (type === "template") {
      previewText = `[Template: ${metadata?.templateName || "WhatsApp template"}]`;
    }

    // 3. Save to MessageLog in DB
    const log = await MessageLog.create({
      leadId: lead._id,
      phone,
      messageId,
      direction,
      text,
      preview: previewText,
      type: type || "text",
      sender,
      status: status || "SENT",
      metadata
    });

    const eventBus = require("./eventBus");
    eventBus.publish("message.logged", {
      leadId: lead.leadId,
      log,
      correlationId: job.data.correlationId || "SYSTEM"
    });

  } catch (err) {
    console.error("❌ Failed to save MessageLog inside background worker:", err);
    throw err;
  }
}

module.exports = {
  queueMessageLog,
  processMessageLogJob
};
