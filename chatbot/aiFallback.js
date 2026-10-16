module.exports = async function aiFallback(message, lead = {}) {
  // 🔒 AI disabled for now (WhatsApp not live)
  console.log("🤖 AI fallback skipped:", message);

  return `Thanks for your query 👍  
Our team will review it and get back to you shortly.

You can also reply with:
1️⃣ Price  
2️⃣ Services  
3️⃣ Talk to executive`;
};
