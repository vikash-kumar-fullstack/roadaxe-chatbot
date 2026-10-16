const ruleEngine = require("./rules");
const aiEngine = require("../services/aiEngine");
const { getCompanySettings } = require("../services/companyConfig");
const { sendImage, sendVideo } = require("../services/whatsapp");

module.exports = async function chatbotEngine(message, lead = {}) {
  try {
    if (!message || !message.trim()) {
      return "Please type your query 🙂";
    }

    // ✅ ALWAYS AWAIT SETTINGS
    const settings = await getCompanySettings();

    if (!settings || !settings.company) {
      console.warn("⚠️ Settings not loaded");
      return "Our team will contact you shortly.";
    }

    const clean = message.toLowerCase().trim();
    const phone = lead?.phone;

    /* -------- MEDIA -------- */
    if (phone && clean.includes("image")) {
      for (const img of settings.media?.images || []) {
        await sendImage(phone, img, "📸 Product Image");
      }
      return "📸 Here are our product images.";
    }

    if (phone && clean.includes("video")) {
      for (const vid of settings.media?.videos || []) {
        await sendVideo(phone, vid, "🎥 Product Demo");
      }
      return "🎥 Here are our demo videos.";
    }

    /* -------- RULE ENGINE -------- */
    const ruleResponse = ruleEngine(clean, lead, settings);
    if (ruleResponse) return ruleResponse;

    /* -------- AI ENGINE -------- */
    if (settings.ai?.enabled === true) {
  console.log("🤖 AI handling:", message);
  return await aiEngine(message, {
    phone: lead?.phone || "unknown",
    name: lead?.name || "Customer"
  });
}


    /* -------- FALLBACK -------- */
    return settings.autoReplies?.fallback ||
           "Our team will contact you shortly.";

  } catch (err) {
    console.error("❌ Chatbot engine error:", err);
    return "Our team will contact you shortly.";
  }
};
