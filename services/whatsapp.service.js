module.exports.sendWhatsAppMessage = async (phone, message) => {
  console.log("📤 WhatsApp Message Triggered");
  console.log("➡️ To:", phone);
  console.log("💬 Message:\n", message);

  // 🔜 Later replace with WhatsApp Cloud API call
  return true;
};
