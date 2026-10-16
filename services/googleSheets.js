const eventBus = require("./eventBus");
const { addJob } = require("./queue");
const client = require("../integrations/googleSheets/client");
const Lead = require("../models/Lead");
const Executive = require("../models/Executive");
const { logInfo, logError } = require("./logger");

// 1. Subscribe to lead.created to sync new row
eventBus.subscribe("lead.created", async ({ leadId, lead, correlationId }) => {
  try {
    let executiveName = "Unassigned";
    if (lead.assignedExecutive) {
      const exec = await Executive.findById(lead.assignedExecutive);
      if (exec) executiveName = exec.name;
    }

    const rowValues = [
      lead.leadId,
      lead.createdAt ? lead.createdAt.toISOString() : new Date().toISOString(),
      lead.name || "Customer",
      lead.phone,
      lead.leadSource?.platform || lead.source || "WHATSAPP",
      lead.leadSource?.campaign || "DEFAULT",
      lead.product || "",
      executiveName,
      lead.status || "NEW",
      "", // Last Reply
      lead.leadSource?.medium || "ORGANIC" // Notes
    ];

    logInfo(`[GoogleSheetsService] Queueing create-lead-row for ${leadId}`, { correlationId });
    await addJob("googleSheetsQueue", "create-lead-row", {
      leadId,
      dbId: lead._id,
      values: rowValues,
      correlationId
    });
  } catch (err) {
    logError("Error in lead.created Sheets handler", err, { correlationId });
  }
});

// 2. Subscribe to lead.updated to update row
eventBus.subscribe("lead.updated", async ({ leadId, lead, correlationId }) => {
  try {
    const updatesMap = {
      2: lead.name || "Customer",
      4: lead.leadSource?.platform || lead.source || "WHATSAPP",
      5: lead.leadSource?.campaign || "DEFAULT",
      6: lead.product || "",
      8: lead.status || "NEW",
      10: lead.leadSource?.medium || "ORGANIC"
    };

    logInfo(`[GoogleSheetsService] Queueing update-lead-row for ${leadId}`, { correlationId });
    await addJob("googleSheetsQueue", "update-lead-row", {
      leadId,
      updatesMap,
      correlationId
    });
  } catch (err) {
    logError("Error in lead.updated Sheets handler", err, { correlationId });
  }
});

// 3. Subscribe to lead.assigned to update Executive name
eventBus.subscribe("lead.assigned", async ({ leadId, executiveName, correlationId }) => {
  try {
    const updatesMap = {
      7: executiveName
    };

    logInfo(`[GoogleSheetsService] Queueing update-executive-row for ${leadId}`, { correlationId });
    await addJob("googleSheetsQueue", "update-executive-row", {
      leadId,
      updatesMap,
      correlationId
    });
  } catch (err) {
    logError("Error in lead.assigned Sheets handler", err, { correlationId });
  }
});

// 4. Subscribe to message.logged to add to Conversation sheet and update Last Reply column
eventBus.subscribe("message.logged", async ({ leadId, log, correlationId }) => {
  try {
    const rowValues = [
      log.createdAt ? log.createdAt.toISOString() : new Date().toISOString(),
      leadId,
      log.direction,
      log.text || `[Type: ${log.type}]`,
      log.type || "text",
      log.status || "SENT"
    ];

    logInfo(`[GoogleSheetsService] Queueing conversation logging for lead ${leadId}`, { correlationId });
    
    // Add row in Conversation sheet
    await addJob("googleSheetsQueue", "create-conversation-row", {
      leadId,
      values: rowValues,
      correlationId
    });

    // Update Last Reply column in Leads sheet (column index 9)
    if (log.direction === "INBOUND" && log.text) {
      await addJob("googleSheetsQueue", "update-last-reply", {
        leadId,
        lastReply: log.text,
        correlationId
      });
    }
  } catch (err) {
    logError("Error in message.logged Sheets handler", err, { correlationId });
  }
});

/**
 * Worker handler for googleSheetsQueue background executions
 */
async function processGoogleSheetsQueueJob(job) {
  const { leadId, dbId, values, updatesMap, lastReply, correlationId } = job.data;

  try {
    if (job.name === "create-lead-row") {
      const rowId = await client.appendRow("Leads", values);
      if (rowId && dbId) {
        await Lead.findByIdAndUpdate(dbId, { $set: { googleSheetRowId: rowId } });
        logInfo(`[GoogleSheets Worker] Saved sheet row ID ${rowId} to lead ${leadId} in DB`, { correlationId });
      }
    } else if (job.name === "update-lead-row" || job.name === "update-executive-row") {
      await client.updateRow("Leads", 0, leadId, updatesMap);
    } else if (job.name === "create-conversation-row") {
      await client.appendRow("Conversation", values);
    } else if (job.name === "update-last-reply") {
      const replyUpdates = { 9: lastReply };
      await client.updateRow("Leads", 0, leadId, replyUpdates);
    } else {
      throw new Error(`Unknown job name in googleSheetsQueue: ${job.name}`);
    }
    
    return { success: true };
  } catch (err) {
    logError(`[GoogleSheets Worker] Job failed: ${job.name} for lead ${leadId}`, err, { correlationId });
    throw err; // Trigger retry / DLQ transition
  }
}

module.exports = {
  processGoogleSheetsQueueJob
};
