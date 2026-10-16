const Lead = require("../models/Lead");
const { sendText, sendTemplateMessage } = require("../services/whatsapp");
const { getCompanySettings } = require("../services/companyConfig");
const { logInfo, logError } = require("../services/logger");

module.exports = async function followUpJob() {
  logInfo("⏰ Running follow-up scheduler...");

  try {
    const settings = await getCompanySettings();
    if (!settings || !settings.company) {
      logInfo("⚠️ Company settings not loaded, skipping follow-ups");
      return;
    }

    const now = new Date();
    // Convert current UTC time to IST (UTC + 5:30)
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffset);
    const hour = istDate.getUTCHours();

    /* ---------------------------
       ⛔ WORKING HOURS CHECK (IST)
    ---------------------------- */
    if (hour < 9 || hour >= 17) {
      logInfo(`⏸ Outside working hours (Current IST Hour: ${hour}), skipping follow-ups`);
      return;
    }

    const { first, second, third } = settings.followUpTimings;

    /* ---------------------------
       1️⃣ FETCH ELIGIBLE LEADS
    ---------------------------- */
    let leads;
    try {
      leads = await Lead.find({
        status: { $in: ["NEW", "RESPONDED"] },
        followupCount: { $lt: 3 },
        isPaused: { $ne: true }
      });
    } catch (dbErr) {
      logError("⚠️ Scheduler DB skipped", dbErr);
      return;
    }

    /* ---------------------------
       2️⃣ PROCESS EACH LEAD
    ---------------------------- */
    for (const lead of leads) {
      const last = lead.lastMessageAt || lead.createdAt;
      const hoursPassed = (now - last) / (1000 * 60 * 60);

      let message = null;

      if (lead.followupCount === 0 && hoursPassed >= first) {
        message = `Hello 👋
Just following up from *${settings.company.name}*.

Reply with a number (1-4):
1️⃣ Our Product Range
2️⃣ Request a Quote
3️⃣ Download Catalogue
4️⃣ Talk to Sales Executive`;
      }

      else if (lead.followupCount === 1 && hoursPassed >= second) {
        message = `Hi again 👋
We’re here to help with your enquiry.

Reply with a number (1-4):
1️⃣ Our Product Range
2️⃣ Request a Quote
3️⃣ Download Catalogue
4️⃣ Talk to Sales Executive`;
      }

      else if (lead.followupCount === 2 && hoursPassed >= third) {
        message = `Final reminder from *${settings.company.name}*.

If you’re still interested, reply with a number (1-4):
1️⃣ Our Product Range
2️⃣ Request a Quote
3️⃣ Download Catalogue
4️⃣ Talk to Sales Executive`;
      }

      if (!message) continue;

      /* ---------------------------
         3️⃣ SEND MESSAGE
      ---------------------------- */
      const sendAsTemplate = hoursPassed >= 24;
      let deliverySuccess = false;

      if (!sendAsTemplate) {
        deliverySuccess = await sendText(lead.phone, message, "SYSTEM");
      } else {
        const templateName = lead.followupCount === 0 ? "roadx_welcome" : (lead.followupCount === 1 ? "roadx_followup_2" : "roadx_followup_3");
        deliverySuccess = await sendTemplateMessage(lead.phone, templateName, "en", [
          { type: "text", text: lead.name || "Customer" }
        ]);
      }

      if (deliverySuccess) {
        lead.followupCount += 1;
        lead.lastMessageAt = now;
        lead.lastDeliveryStatus = "DELIVERED";
        await lead.save();
        logInfo(`📤 Follow-up #${lead.followupCount} sent to ${lead.phone}`, {
          phone: lead.phone,
          followupCount: lead.followupCount,
          lastDeliveryStatus: "DELIVERED"
        });
      } else {
        lead.lastDeliveryStatus = "FAILED";
        await lead.save();
        logInfo(`❌ Follow-up failed for ${lead.phone}. Status stored as FAILED, count unchanged.`, {
          phone: lead.phone,
          followupCount: lead.followupCount,
          lastDeliveryStatus: "FAILED"
        });
      }
    }

  } catch (err) {
    logError("❌ Follow-up scheduler error", err);
  }
};
