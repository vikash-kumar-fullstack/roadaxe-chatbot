/**
 * Factory class to represent outbound communication actions.
 */
class ConversationAction {
  constructor(type, queue, jobName, payload) {
    this.type = type; // e.g. "TEMPLATE", "TEXT", "BUTTONS", "LIST"
    this.queue = queue; // e.g. "whatsappQueue"
    this.jobName = jobName; // e.g. "send-template", "send-text"
    this.payload = payload;
  }

  static template(phone, templateName, languageCode, parameters, leadId, conversationId, correlationId, extra = {}) {
    return new ConversationAction("TEMPLATE", "whatsappQueue", "send-template", {
      phone,
      templateName,
      languageCode,
      parameters,
      leadId,
      conversationId,
      correlationId,
      ...extra
    });
  }

  static text(phone, text, sender = "BOT", leadId = null, conversationId = null, correlationId = "", extra = {}) {
    return new ConversationAction("TEXT", "whatsappQueue", "send-text", {
      phone,
      text,
      sender,
      leadId,
      conversationId,
      correlationId,
      ...extra
    });
  }

  static buttons(phone, bodyText, buttons, headerText = "", footerText = "", sender = "BOT", leadId = null, conversationId = null, correlationId = "", extra = {}) {
    return new ConversationAction("BUTTONS", "whatsappQueue", "send-buttons", {
      phone,
      bodyText,
      buttons,
      headerText,
      footerText,
      sender,
      leadId,
      conversationId,
      correlationId,
      ...extra
    });
  }

  static list(phone, bodyText, buttonText, sections, titleText = "", footerText = "", sender = "BOT", leadId = null, conversationId = null, correlationId = "", extra = {}) {
    return new ConversationAction("LIST", "whatsappQueue", "send-list", {
      phone,
      bodyText,
      buttonText,
      sections,
      titleText,
      footerText,
      sender,
      leadId,
      conversationId,
      correlationId,
      ...extra
    });
  }
}

module.exports = ConversationAction;
