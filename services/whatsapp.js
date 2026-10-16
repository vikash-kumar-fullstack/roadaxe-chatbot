const eventBus = require("./eventBus");
const { resolveTemplate, resolveVariables } = require("./templateResolver");
const { addJob } = require("./queue");
const Lead = require("../models/Lead");
const Conversation = require("../models/Conversation");
const { logInfo, logError } = require("./logger");

// Outbound actions with direct immediate dispatch for zero-latency response time
const sendText = async (to, body, sender = "BOT", leadId = null, conversationId = null, correlationId = "") => {
  try {
    const client = require("../integrations/whatsapp/client");
    const response = await client.sendWhatsAppText(to, body, correlationId);

    addJob("whatsappQueue", "send-text", {
      phone: to,
      text: body,
      sender,
      leadId,
      conversationId,
      correlationId,
      response
    }).catch(e => {});

    return response;
  } catch (err) {
    logError(`[WhatsAppService] Failed to send text message to ${to}`, err);
    return false;
  }
};

const sendInteractiveButtons = async (to, bodyText, buttons = [], headerText = "", footerText = "", sender = "BOT", leadId = null, conversationId = null, correlationId = "") => {
  try {
    const client = require("../integrations/whatsapp/client");
    const response = await client.sendWhatsAppButtons(to, bodyText, buttons, headerText, footerText, correlationId);

    addJob("whatsappQueue", "send-buttons", {
      phone: to,
      bodyText,
      buttons,
      headerText,
      footerText,
      sender,
      leadId,
      conversationId,
      correlationId,
      response
    }).catch(e => {});

    return response;
  } catch (err) {
    logError(`[WhatsAppService] Failed to send interactive buttons to ${to}`, err);
    return false;
  }
};

const sendInteractiveList = async (to, bodyText, buttonText, sections = [], titleText = "", footerText = "", sender = "BOT", leadId = null, conversationId = null, correlationId = "") => {
  try {
    const client = require("../integrations/whatsapp/client");
    const response = await client.sendWhatsAppList(to, bodyText, buttonText, sections, titleText, footerText, correlationId);

    addJob("whatsappQueue", "send-list", {
      phone: to,
      bodyText,
      buttonText,
      sections,
      titleText,
      footerText,
      sender,
      leadId,
      conversationId,
      correlationId,
      response
    }).catch(e => {});

    return response;
  } catch (err) {
    logError(`[WhatsAppService] Failed to send interactive list to ${to}`, err);
    return false;
  }
};

const sendMainMenu = async (to, sender = "BOT", leadId = null, conversationId = null, correlationId = "") => {
  try {
    const { renderFlow } = require("./conversation/MenuEngine");
    const Lead = require("../models/Lead");
    const ConversationState = require("../models/ConversationState");

    const leadDoc = leadId ? await Lead.findById(leadId) : await Lead.findOne({ phone: to });
    const stateDoc = leadDoc ? await ConversationState.findOne({ leadId: leadDoc._id }) : null;

    if (leadDoc && stateDoc) {
      const rendered = await renderFlow(to, "MAIN_MENU", leadDoc, stateDoc);
      if (rendered) return true;
    }
  } catch (err) {
    logError("Failed to fetch MAIN_MENU from DB in sendMainMenu", err);
  }

  // Rich Interactive List Fallback (Matching Image 1)
  const sections = [
    {
      title: "Main Options",
      rows: [
        { id: "EXPLORE_VEHICLES", title: "1️⃣ Explore Vehicles", description: "Browse electric delivery vans, buggies, food vans & passenger EVs" },
        { id: "TALK_TO_SALES", title: "2️⃣ Talk to EV Expert", description: "Get guidance on models, battery, warranty & government subsidies" },
        { id: "DOWNLOAD_CATALOGUE", title: "3️⃣ Download Catalogue", description: "Get full product catalog PDF sent directly to your WhatsApp" }
      ]
    }
  ];

  return sendInteractiveList(
    to,
    "How can we help you today?",
    "Choose Option",
    sections,
    "Welcome to RoadAxe EV 🚗⚡",
    "RoadAxe EV Assistant",
    sender,
    leadId,
    conversationId,
    correlationId
  );
};

const sendCatalog = async (to, sender = "BOT", leadId = null, conversationId = null, correlationId = "") => {
  let catalogId = null;

  try {
    const { getCompanySettings } = require("./companyConfig");
    const settings = await getCompanySettings();
    if (settings && settings.catalog && settings.catalog.status === "ACTIVE" && settings.catalog.mediaId) {
      catalogId = settings.catalog.mediaId;
    }
  } catch (e) {
    logError("Failed to fetch catalog media settings", e);
  }

  // Fallback to cache
  if (!catalogId) {
    const { getCatalogId } = require("./mediaStore");
    catalogId = getCatalogId();
  }

  if (!catalogId) {
    await sendText(to, "⚠️ Our system is updating the catalog. Please try again in 1 minute.", sender, leadId, conversationId, correlationId);
    return;
  }

  try {
    await addJob("whatsappQueue", "send-document", {
      phone: to,
      mediaId: catalogId,
      filename: "RoadAxe_EV_Catalogue.pdf",
      caption: "Here is our complete product brochure 🚛",
      sender,
      leadId,
      conversationId,
      correlationId
    });
  } catch (err) {
    logError(`[WhatsAppService] Failed to queue catalog document to ${to}`, err);
  }
};

const sendTemplateMessage = async (to, templateName, languageCode = "en", parameters = [], sender = "SYSTEM", leadId = null, conversationId = null, correlationId = "") => {
  try {
    await addJob("whatsappQueue", "send-template", {
      phone: to,
      templateName,
      languageCode,
      parameters,
      sender,
      leadId,
      conversationId,
      correlationId
    });
    return true;
  } catch (err) {
    logError(`[WhatsAppService] Failed to queue template message ${templateName} to ${to}`, err);
    return false;
  }
};

const sendDocumentMessage = async (to, mediaId, filename, caption, sender = "BOT", leadId = null, conversationId = null, correlationId = "") => {
  try {
    await addJob("whatsappQueue", "send-document", {
      phone: to,
      mediaId,
      filename,
      caption,
      sender,
      leadId,
      conversationId,
      correlationId
    });
    return true;
  } catch (err) {
    logError(`[WhatsAppService] Failed to queue document message to ${to}`, err);
    return false;
  }
};

/**
 * Worker handler for whatsappQueue background executions
 */
async function processWhatsAppQueueJob(job) {
  const { phone, text, templateName, languageCode, parameters, mediaId, filename, caption, leadId, conversationId, correlationId } = job.data;
  const client = require("../integrations/whatsapp/client");
  const { queueMessageLog } = require("./logService");

  try {
    let response = job.data.response;
    if (!response) {
      if (job.name === "send-text") {
        response = await client.sendWhatsAppText(phone, text, correlationId);
      } else if (job.name === "send-template") {
        response = await client.sendWhatsAppTemplate(phone, templateName, languageCode || "en", parameters || [], correlationId);
      } else if (job.name === "send-document") {
        response = await client.sendWhatsAppDocument(phone, mediaId, filename, caption, correlationId);
      } else if (job.name === "send-buttons") {
        const { bodyText, buttons, headerText, footerText } = job.data;
        response = await client.sendWhatsAppButtons(phone, bodyText, buttons, headerText, footerText, correlationId);
      } else if (job.name === "send-list") {
        const { bodyText, buttonText, sections, titleText, footerText } = job.data;
        response = await client.sendWhatsAppList(phone, bodyText, buttonText, sections, titleText, footerText, correlationId);
      } else {
        throw new Error(`Unknown job type in whatsappQueue: ${job.name}`);
      }
    }

    const messageId = response && response.messages && response.messages[0] ? response.messages[0].id : null;

    // Log the outbound delivery
    await queueMessageLog({
      leadId,
      conversationId,
      phone,
      direction: "OUTBOUND",
      text: text || `[WhatsApp Template: ${templateName}]`,
      type: (job.name === "send-document") ? "document" : (job.name === "send-template" ? "template" : "text"),
      sender: job.data.sender || "BOT",
      status: "SENT",
      messageId,
      metadata: { templateName, parameters, filename, caption, templateStage: job.data.templateStage }
    });

    // Append to lead timeline
    if (leadId) {
      await Lead.findByIdAndUpdate(leadId, {
        $push: {
          timeline: {
            event: (job.name === "send-template" && job.data.templateStage === "WELCOME") ? "WELCOME_TEMPLATE_SENT" : "WHATSAPP_MESSAGE_SENT",
            timestamp: new Date(),
            performedBy: "SYSTEM",
            metadata: { type: job.name, messageId }
          }
        }
      });
    }

    return response;
  } catch (err) {
    logError(`[WhatsApp Queue Worker] Failed to dispatch outbound message to ${phone}`, err, { correlationId });
    throw err; // Bubble up error to trigger queue retry strategy
  }
}



module.exports = {
  sendText,
  sendMainMenu,
  sendCatalog,
  sendTemplateMessage,
  sendDocumentMessage,
  sendInteractiveButtons,
  sendInteractiveList,
  processWhatsAppQueueJob
};