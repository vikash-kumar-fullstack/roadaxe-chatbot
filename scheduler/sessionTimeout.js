const Lead = require("../models/Lead");
const { sendText } = require("../services/whatsapp");
const { logInfo, logError } = require("../services/logger");

const checkSessionTimeout = async () => {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    // Find users who are RESPONDED, active, and silent for > 5 mins
    const inactiveLeads = await Lead.find({
      status: "RESPONDED",
      conversationState: "ACTIVE",
      lastMessageAt: { $lt: fiveMinutesAgo }
    });

    for (const lead of inactiveLeads) {
      logInfo(`⏳ Session timed out for: ${lead.phone}`, { phone: lead.phone });

      // 1. Send Message
      const timeoutMessage = 
`Your session has timed out due to inactivity. ⌛

Please type 'Hi' to start a new conversation.`;

      await sendText(lead.phone, timeoutMessage);

      // 2. Update conversationState
      lead.conversationState = "TIMED_OUT";
      await lead.save();
    }
  } catch (err) {
    logError("❌ Session Timeout Error", err);
  }
};

module.exports = checkSessionTimeout;