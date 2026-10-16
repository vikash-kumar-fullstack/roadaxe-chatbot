// checkModels.js
const axios = require("axios");
require("dotenv").config();

async function check() {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`;
    const res = await axios.get(url);
    console.log("✅ AVAILABLE MODELS:");
    res.data.models.forEach(m => {
      if (m.supportedGenerationMethods.includes("generateContent")) {
        console.log(`- ${m.name.replace("models/", "")}`);
      }
    });
  } catch (err) {
    console.error("Error:", err.response?.data || err.message);
  }
}
check();