module.exports = function ruleEngine(message, lead = {}, settings) {
  if (!settings) return null;

  const text = message.toLowerCase().trim();

  /* -------- GREETINGS -------- */
  if (["hi", "hello", "hey", "hii"].includes(text)) {
    return `Hello 👋  
Welcome to *${settings.company.name}*

Please reply with:
1️⃣ Price  
2️⃣ Services  
3️⃣ Talk to executive`;
  }

  /* -------- PRICE (STRICT) -------- */
  if (text === "1") {
    return settings.pricingText ||
      "💰 Pricing depends on vehicle type and usage. Our executive will contact you shortly.";
  }

  /* -------- SERVICES (STRICT) -------- */
  if (text === "2") {
    return `🚚 *Our Services*\n${settings.services
      .map(s => `• ${s}`)
      .join("\n")}`;
  }

  /* -------- EXECUTIVE -------- */
  if (text === "3") {
    return "📞 Thank you! Our executive will contact you shortly.";
  }

  /* -------- DO NOT BLOCK AI -------- */
  return null; // ⬅️ VERY IMPORTANT
};
