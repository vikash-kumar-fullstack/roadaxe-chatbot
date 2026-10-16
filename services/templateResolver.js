const Template = require("../models/Template");
const Executive = require("../models/Executive");
const { logInfo, logError } = require("./logger");

/**
 * Resolve the correct WhatsApp template name and configuration.
 * Fallbacks are evaluated sequentially.
 */
async function resolveTemplate(source, campaign, stage, language = "en") {
  const src = (source || "").toUpperCase();
  const camp = (campaign || "DEFAULT").toUpperCase();
  const stg = (stage || "WELCOME").toUpperCase();
  const lang = (language || "en").toLowerCase();

  logInfo(`[TemplateResolver] Resolving template for ${src}:${camp}:${stg} (lang: ${lang})`);

  try {
    const normalize = (t) => {
      if (!t) return null;
      return {
        template: t.whatsappTemplate,
        type: "TEMPLATE",
        variables: t.variables || [],
        language: t.language || "en"
      };
    };

    // Fallback 1: Exact match
    logInfo("[TemplateResolver] Querying Fallback 1...");
    let template = await Template.findOne({ source: src, campaign: camp, stage: stg, language: lang, active: true });
    logInfo(`[TemplateResolver] Fallback 1 result: ${template ? template.whatsappTemplate : "null"}`);
    if (template) return normalize(template);

    // Fallback 2: Default Campaign match
    logInfo("[TemplateResolver] Querying Fallback 2...");
    template = await Template.findOne({ source: src, campaign: "DEFAULT", stage: stg, language: lang, active: true });
    logInfo(`[TemplateResolver] Fallback 2 result: ${template ? template.whatsappTemplate : "null"}`);
    if (template) return normalize(template);

    // Fallback 3: Default Campaign and Welcome Stage match
    logInfo("[TemplateResolver] Querying Fallback 3...");
    template = await Template.findOne({ source: src, campaign: "DEFAULT", stage: "WELCOME", language: lang, active: true });
    logInfo(`[TemplateResolver] Fallback 3 result: ${template ? template.whatsappTemplate : "null"}`);
    if (template) return normalize(template);

    // Fallback 4: Global Default (CRM) welcome template in English
    logInfo("[TemplateResolver] Querying Fallback 4...");
    template = await Template.findOne({ source: "CRM", campaign: "DEFAULT", stage: "WELCOME", language: "en", active: true });
    logInfo(`[TemplateResolver] Fallback 4 result: ${template ? template.whatsappTemplate : "null"}`);
    if (template) return normalize(template);

    // Fallback 5: Any active welcome template
    logInfo("[TemplateResolver] Querying Fallback 5...");
    template = await Template.findOne({ stage: "WELCOME", active: true });
    logInfo(`[TemplateResolver] Fallback 5 result: ${template ? template.whatsappTemplate : "null"}`);
    return normalize(template);
  } catch (err) {
    logError("[TemplateResolver] Exception in resolveTemplate", err);
    throw err;
  }
}

/**
 * Resolve variables into Meta Graph API parameter payloads.
 */
async function resolveVariables(variablesArray, lead, settings = {}) {
  if (!Array.isArray(variablesArray)) return [];
  
  const parameters = [];
  let executiveName = "our Representative";

  if (lead.assignedExecutive) {
    if (typeof lead.assignedExecutive === "object" && lead.assignedExecutive.name) {
      executiveName = lead.assignedExecutive.name;
    } else {
      try {
        const exec = await Executive.findById(lead.assignedExecutive);
        if (exec) {
          executiveName = exec.name;
        }
      } catch (err) {
        logError("Failed to fetch assigned executive for variable resolution", err);
      }
    }
  }

  const companyName = settings.companyName || process.env.COMPANY_NAME || "RoadX Motors";
  const productName = lead.product || "our doors and services";

  for (const key of variablesArray) {
    let value = "";
    switch (key) {
      case "customerName":
      case "name":
        value = lead.name || "Customer";
        break;
      case "companyName":
      case "company":
        value = companyName;
        break;
      case "executiveName":
        value = executiveName;
        break;
      case "productName":
      case "product":
        value = productName;
        break;
      default:
        // Try to pull from metadata or lead base fields
        value = (lead.metadata && lead.metadata[key]) || lead[key] || "";
    }
    parameters.push({ type: "text", text: String(value) });
  }

  return parameters;
}

module.exports = {
  resolveTemplate,
  resolveVariables
};
