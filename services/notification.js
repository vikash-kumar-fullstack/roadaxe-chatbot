const eventBus = require("./eventBus");
const { addJob } = require("./queue");
const { logInfo, logError } = require("./logger");

// 1. Subscribe to lead.created to trigger notification
eventBus.subscribe("lead.created", ({ leadId, lead, correlationId }) => {
  eventBus.publish("notification.triggered", {
    type: "LEAD_CREATED",
    message: `🚨 *New Lead Received!* \nName: *${lead.name}* \nPhone: *${lead.phone}* \nPlatform: *${lead.leadSource.platform}* \nCampaign: *${lead.leadSource.campaign}*`,
    priority: "HIGH",
    target: "ALL",
    data: { leadId, phone: lead.phone },
    correlationId
  });
});

// 2. Subscribe to lead.assigned to notify the executive
eventBus.subscribe("lead.assigned", ({ leadId, executiveName, executivePhone, correlationId }) => {
  eventBus.publish("notification.triggered", {
    type: "EXECUTIVE_ASSIGNED",
    message: `👤 Lead *${leadId}* has been assigned to *${executiveName}* (${executivePhone}).`,
    priority: "MEDIUM",
    target: "EXECUTIVE",
    data: { leadId, executivePhone },
    correlationId
  });
});

// 3. Central dispatcher listening to notification.triggered
eventBus.subscribe("notification.triggered", async (notification) => {
  const { type, message, priority, target, data, correlationId } = notification;
  logInfo(`[NotificationBroker] Dispatching alert of type ${type} to ${target}`, { correlationId });

  // Add job to notificationQueue to run async and retry if needed
  try {
    await addJob("notificationQueue", "send-alert", {
      type,
      message,
      priority,
      target,
      data,
      correlationId
    });
  } catch (err) {
    logError("[NotificationBroker] Failed to queue notification alert", err, { correlationId });
  }
});

/**
 * Background worker processing queued alerts
 */
async function processNotificationQueueJob(job) {
  const { type, message, priority, target, data, correlationId } = job.data;
  
  try {
    // Subscriber 1: Admin Dashboard UI Logging
    logInfo(`[Notification Worker] [UI Dashboard Log] ${message}`, { type, priority, correlationId });

    // Subscriber 2: Slack Ingest Webhook (Mocked)
    logInfo(`[Notification Worker] [Slack Webhook] Sending payload:`, { text: message, correlationId });

    // Subscriber 3: Email Alerts (Mocked)
    logInfo(`[Notification Worker] [Email Dispatch] Sending email alert to sales-lead@company.com`, { subject: `[Alert] ${type}`, body: message, correlationId });

    // Subscriber 4: Notify Sales Executive via WhatsApp if assigned
    if (target === "EXECUTIVE" && data && data.executivePhone) {
      logInfo(`[Notification Worker] [WhatsApp Alert] Notifying executive at ${data.executivePhone}`, { correlationId });
      const { sendWhatsAppText } = require("../integrations/whatsapp/client");
      // Send a plain text message containing details of assignment to the executive's phone
      await sendWhatsAppText(data.executivePhone, message, correlationId);
    }
    
    return { success: true };
  } catch (err) {
    logError("[Notification Worker] Failed to dispatch queued alert", err, { correlationId });
    throw err; // Trigger retry
  }
}

module.exports = {
  processNotificationQueueJob
};
