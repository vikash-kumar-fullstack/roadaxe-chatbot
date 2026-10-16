const AiPrompt = require("../models/AiPrompt");
const MessageLog = require("../models/MessageLog");
const { generateAIContent } = require("../integrations/gemini/client");
const { getCompanySettings } = require("./companyConfig");
const { logInfo, logError } = require("./logger");

/**
 * Fallback static system instructions in case MongoDB configs are absent.
 */
async function buildFallbackPrompt(settings) {
  const companyName = settings.company?.name || settings.name || "Nandighosh Roadx Motors Pvt Ltd";
  const servicesList = Array.isArray(settings.services) && settings.services.length > 0 
    ? settings.services.join(", ") 
    : "Roadx Lyca Delivery Van, E-Golf Cart Buggies (2, 4, 6, 8-seater), Sarathi Passenger EV, Laplace Loaders, Food Vans, WasteMover, Liftor Platform Truck";
  const location = settings.location || "Patrapada, Bhubaneswar, Odisha — 751019";
  const workingHours = settings.workingHours || "Monday to Saturday, 9:00 AM – 6:00 PM";

  return `
You are the official digital assistant for "${companyName}" (brand: RoadAxe EV / RoadX).
Location: ${location}
Working Hours: ${workingHours}
Products & Offerings: ${servicesList}
Executive Contact: Phone: +91 9776442267 / +91 9583553382 | Email: sales@roadaxe.in | Website: www.roadaxe.in

--- SPECIFIC VEHICLE SPECIFICATIONS DATA ---
1. E-GOLF CARTS & BUGGIES:
   - 2-Seater Buggy: 1200W motor, 48V 135Ah Lead Acid battery, +25 km/h top speed, 2 seating capacity, White color. Ideal for golf courses, resorts, campuses, and personal use.
   - 4-Seater Buggy: 1200W motor, 48V 135Ah Lead Acid battery, +25 km/h top speed, 4 seating capacity, White with light blue canopy.
   - 6-Seater Buggy: 1200W motor, 60V 135Ah Lead Acid battery, +25 km/h top speed, 6 seating capacity.
   - 8-Seater Buggy: 1200W motor, 60V 135Ah Lead Acid battery, +25 km/h top speed, 8 seating capacity, Yellow color.
2. DELIVERY VANS: Roadx Lyca & Lyca Pro (1200W motor, 48V/60V 135Ah battery, 80-100 km range per charge).
3. PASSENGER EVs: Sarathi (open-side auto) & Sarathi Pro (enclosed cabin with wipers & spotlights).
4. SCHOOL VANS: Pluto School Van (3-8 seater, yellow school-bus style with safety mesh).
5. LOADERS: Laplace Loader, Laplace Pro, and Laplace Ultra Super Loader (4' x 5' dalla bed).
6. FOOD VANS: Roadx Grill, Grill Pro, Grill Pro Max Butterfly & Grill Truck.
7. MUNICIPAL & INDUSTRIAL: WasteMover (E-Garbage Van), Liftor Platform Truck (2T/5T heavy load).
8. SUBSIDIES: FAME II (up to ₹50,000 off) & Odisha EV Policy (100% Road Tax Exemption & Zero Registration Fees).

--- STRICT RESPONSE RULES ---
1. ACCURACY: If the user asks about ANY vehicle model or seating configuration (such as "2-seater", "4-seater", "6-seater", "8-seater", "golf cart", "delivery van", "sarathi", etc.), provide complete, exact details including seating capacity, motor power, battery specs, top speed, and ideal use cases.
2. OFF-TOPIC / IRRELEVANT QUERIES: If the user asks about something completely unrelated to RoadAxe Electric Vehicles or our company products (e.g., weather, sports, general knowledge, non-EV topics), reply politely:
"I do not have information on this topic as I am specialized in RoadAxe Electric Vehicles. 

For further details or assistance, please contact our Sales & Operations Executive:
📞 *Phone:* +91 9776442267 / +91 9583553382
📧 *Email:* sales@roadaxe.in
🏢 *Address:* Patrapada, Bhubaneswar, Odisha – 751019
🌐 *Website:* www.roadaxe.in"
3. FORMATTING: Use standard WhatsApp formatting with single asterisks for bold (*bold*). Keep responses helpful, concise, and professional.
`;
}

/**
 * Main AI Engine entry.
 */
module.exports = async function aiEngine(message, lead = {}, correlationId = "") {
  try {
    const platform = (lead.leadSource && lead.leadSource.platform) || lead.source || "WHATSAPP";
    const campaign = (lead.leadSource && lead.leadSource.campaign) || "DEFAULT";

    logInfo(`[AIEngine] Processing AI query for lead ${lead.leadId || "unknown"} (${platform}:${campaign})`, { correlationId });

    // 1. Resolve AI Prompt Configurations from MongoDB
    let aiConfig = null;
    let systemInstruction = "";
    let options = { model: "gemini-2.5-flash", temperature: 0.3, maxTokens: 800 };

    // Exact Match
    aiConfig = await AiPrompt.findOne({ source: platform.toUpperCase(), campaign: campaign.toUpperCase(), active: true });
    if (!aiConfig) {
      // Platform Default Match
      aiConfig = await AiPrompt.findOne({ source: platform.toUpperCase(), campaign: "DEFAULT", active: true });
    }
    if (!aiConfig) {
      // Global Default Match
      aiConfig = await AiPrompt.findOne({ source: "DEFAULT", campaign: "DEFAULT", active: true });
    }

    if (aiConfig) {
      systemInstruction = aiConfig.systemInstruction;
      options = {
        model: aiConfig.model || "gemini-2.5-flash",
        temperature: aiConfig.temperature !== undefined ? aiConfig.temperature : 0.3,
        maxTokens: aiConfig.maxTokens || 800
      };
      logInfo(`[AIEngine] Resolved dynamic AI prompt from DB: ${aiConfig.source}:${aiConfig.campaign}`, { correlationId });
    } else {
      // Static fallback if no config exists in DB
      const settings = await getCompanySettings();
      systemInstruction = await buildFallbackPrompt(settings || {});
      logInfo(`[AIEngine] Falling back to default static prompt layout`, { correlationId });
    }
    
    // Retrieve conversation state and selected vehicle context
    let vehicleContext = "";
    try {
      const ConversationState = require("../models/ConversationState");
      const { buildAIContext } = require("./conversation/AIContextBuilder");
      const state = await ConversationState.findOne({ leadId: lead._id });
      const activeVehicle = state ? state.selectedVehicle : null;
      vehicleContext = await buildAIContext(activeVehicle, message);
    } catch (e) {
      logError("Failed to resolve active vehicle context for AI prompt", e);
    }
    
    if (systemInstruction) {
      systemInstruction = systemInstruction + vehicleContext;
    }


    // 2. Fetch Message Log history for memory context (last 15 messages)
    const contents = [];
    if (lead._id) {
      const logs = await MessageLog.find({ leadId: lead._id })
        .sort({ createdAt: -1 })
        .limit(15);
      
      // Reverse array to maintain chronologic order for chat history
      logs.reverse();

      for (const log of logs) {
        // Only map if text is present
        if (log.text) {
          const role = log.direction === "INBOUND" ? "user" : "model";
          contents.push({
            role,
            parts: [{ text: log.text }]
          });
        }
      }
    }

    // Append current incoming user message
    contents.push({
      role: "user",
      parts: [{ text: message }]
    });

    // 3. Dispatch Content Generation
    const result = await generateAIContent(contents, systemInstruction, options, correlationId);
    const replyText = result.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!replyText) {
      return "I have noted your query. Our team will contact you shortly. ✅";
    }

    // Clean up markdown bold (**) to standard WhatsApp bold (*)
    return replyText.replace(/\*\*/g, "*").trim();

  } catch (err) {
    logError("[AIEngine] Processing failed, returning fallback Executive note", err, { correlationId });
    return "Thank you. Our sales executive will call you shortly to discuss your requirements. 📞";
  }
};