const axios = require("axios");
const { logInfo, logError } = require("../../services/logger");

const PHONE_ID = process.env.WHATSAPP_PHONE_ID || process.env.PHONE_NUMBER_ID;
const TOKEN = process.env.WHATSAPP_TOKEN;
const BASE_URL = `https://graph.facebook.com/v19.0/${PHONE_ID}/messages`;

if (!PHONE_ID) {
  console.error("❌ ERROR: WHATSAPP_PHONE_ID is missing in .env");
}

/**
 * Send standard plain text message via Meta Graph API.
 */
async function sendWhatsAppText(to, body, correlationId = "") {
  try {
    logInfo(`[WhatsApp Integration] Sending text to ${to}`, { correlationId });
    const response = await axios.post(
      BASE_URL,
      {
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body }
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );
    return response.data;
  } catch (err) {
    const errorData = err.response ? err.response.data : err.message;
    logError(`[WhatsApp Integration] Meta text send API call failed for ${to}`, err, { errorData, correlationId });
    throw err;
  }
}

/**
 * Send template message via Meta Graph API.
 */
async function sendWhatsAppTemplate(to, templateName, languageCode = "en", parameters = [], correlationId = "") {
  try {
    logInfo(`[WhatsApp Integration] Sending template ${templateName} to ${to}`, { correlationId });
    const response = await axios.post(
      BASE_URL,
      {
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: templateName,
          language: { code: languageCode },
          components: parameters.length > 0 ? [
            {
              type: "body",
              parameters: parameters
            }
          ] : []
        }
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );
    return response.data;
  } catch (err) {
    const errorData = err.response ? err.response.data : err.message;
    logError(`[WhatsApp Integration] Meta template send API call failed for ${to} (${templateName})`, err, { errorData, correlationId });
    throw err;
  }
}

/**
 * Send document media via Meta Graph API.
 */
async function sendWhatsAppDocument(to, mediaId, filename, caption = "", correlationId = "") {
  try {
    logInfo(`[WhatsApp Integration] Sending document ${filename} to ${to}`, { correlationId });
    const isUrl = typeof mediaId === "string" && (mediaId.startsWith("http://") || mediaId.startsWith("https://"));
    const documentObj = isUrl
      ? { link: mediaId, filename, caption }
      : { id: mediaId, filename, caption };

    const response = await axios.post(
      BASE_URL,
      {
        messaging_product: "whatsapp",
        to,
        type: "document",
        document: documentObj
      },
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );
    return response.data;
  } catch (err) {
    const errorData = err.response ? err.response.data : err.message;
    logError(`[WhatsApp Integration] Meta document send API call failed for ${to} (${filename})`, err, { errorData, correlationId });
    throw err;
  }
}

module.exports = {
  sendWhatsAppText,
  sendWhatsAppTemplate,
  sendWhatsAppDocument,
  sendWhatsAppButtons,
  sendWhatsAppList
};

/**
 * Send interactive quick reply buttons via Meta Graph API (Max 3 buttons).
 */
async function sendWhatsAppButtons(to, bodyText, buttons = [], headerText = "", footerText = "", correlationId = "") {
  try {
    logInfo(`[WhatsApp Integration] Sending quick reply buttons to ${to}`, { correlationId });
    const payload = {
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: bodyText },
        action: {
          buttons: buttons.slice(0, 3).map(btn => ({
            type: "reply",
            reply: {
              id: btn.id,
              title: btn.title.substring(0, 20)
            }
          }))
        }
      }
    };

    if (headerText) {
      payload.interactive.header = { type: "text", text: headerText };
    }
    if (footerText) {
      payload.interactive.footer = { text: footerText };
    }

    const response = await axios.post(BASE_URL, payload, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json"
      }
    });
    return response.data;
  } catch (err) {
    const errorData = err.response ? err.response.data : err.message;
    logError(`[WhatsApp Integration] Meta buttons send API call failed for ${to}`, err, { errorData, correlationId });
    throw err;
  }
}

/**
 * Send interactive dropdown list options via Meta Graph API (Max 10 rows total).
 */
async function sendWhatsAppList(to, bodyText, buttonText, sections = [], titleText = "", footerText = "", correlationId = "") {
  try {
    logInfo(`[WhatsApp Integration] Sending interactive list to ${to}`, { correlationId });
    const payload = {
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive: {
        type: "list",
        body: { text: bodyText },
        action: {
          button: buttonText.substring(0, 20),
          sections: sections.map(sec => ({
            title: sec.title.substring(0, 24),
            rows: sec.rows.slice(0, 10).map(row => ({
              id: row.id,
              title: row.title.substring(0, 24),
              description: row.description ? row.description.substring(0, 72) : ""
            }))
          }))
        }
      }
    };

    if (titleText) {
      payload.interactive.header = { type: "text", text: titleText };
    }
    if (footerText) {
      payload.interactive.footer = { text: footerText };
    }

    const response = await axios.post(BASE_URL, payload, {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json"
      }
    });
    return response.data;
  } catch (err) {
    const errorData = err.response ? err.response.data : err.message;
    logError(`[WhatsApp Integration] Meta list send API call failed for ${to}`, err, { errorData, correlationId });
    throw err;
  }
}

