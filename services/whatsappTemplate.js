// services/whatsappTemplate.js
const axios = require("axios");

const TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_ID = process.env.WHATSAPP_PHONE_ID;

// MUST match template name in Meta (lowercase)
const TEMPLATE_NAME = "roadx_welcome";

module.exports = async function sendWelcomeTemplate(to, name = "Customer") {
  try {
    const res = await axios.post(
      `https://graph.facebook.com/v19.0/${PHONE_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: TEMPLATE_NAME,
          language: { code: "en" },
          components: [
            {
              type: "body",
              parameters: [
                {
                  type: "text",
                  text: name
                }
              ]
            }
          ]
        }
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log("✅ Welcome template sent to", to);
    return res.data;
  } catch (err) {
    console.error(
      "❌ Template send error:",
      err.response?.data || err.message
    );
  }
};
