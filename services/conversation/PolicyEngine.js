const { logInfo } = require("../logger");

// Competitor blacklist keywords
const COMPETITORS = [
  "mahindra", "tata ev", "tata motors", "bajaj", "ather", "ola", "tvs iqube", 
  "hero vida", "kinetic green", "piaggio", "ape e-city", "e-rickshaw price list of other brand",
  "altigreen", "euler motors"
];

const OFFENSIVE_TERMS = [
  "abuse", "idiot", "stupid bot", "scam", "fraud" // simple placeholder offensive keywords
];

/**
 * Filter user input against business rules.
 */
function evaluatePolicy(text) {
  const lowerText = (text || "").toLowerCase().trim();

  // Rule 1: Competitors Block
  for (const competitor of COMPETITORS) {
    if (lowerText.includes(competitor)) {
      logInfo(`[PolicyEngine] Blocked query containing competitor keyword: ${competitor}`);
      return {
        allowed: false,
        reason: "COMPETITOR_INQUIRY",
        fallbackResponse: "We can only provide specifications and pricing details for RoadAxe Electric Vehicles. For information on other brands, please check their respective websites. Let us know if you want to explore the RoadAxe lineup! 🚛"
      };
    }
  }

  // Rule 2: Offensive Terms Block
  for (const term of OFFENSIVE_TERMS) {
    if (lowerText.includes(term)) {
      return {
        allowed: false,
        reason: "OFFENSIVE_CONTENT",
        fallbackResponse: "I am here to help you explore RoadAxe EV models. Please let me know how I can support your business requirements. 🙏"
      };
    }
  }

  // Rule 3: Completely Off-topic Block (heuristic)
  const isEvRelated = /ev|electric|vehicle|loader|rickshaw|van|buggy|cart|charging|battery|subsidy|dealer|price|warranty|finance|cost|showroom|bhubaneswar|odisha|roadx|roadaxe|spec|seater|seat|detail|info|model|range|speed|motor|power|lyca|sarathi|grill|wastemover|liftor|pluto|laplace|vegload|capacity/i.test(lowerText);
  const isGeneralChat = /hi|hello|hey|help|bye|thanks|thank you|ok|yes|no|about|give|tell|more|what|how|which/i.test(lowerText);
  
  if (!isEvRelated && !isGeneralChat && lowerText.split(" ").length > 5) {
    logInfo("[PolicyEngine] Blocked off-topic query");
    return {
      allowed: false,
      reason: "OFF_TOPIC",
      fallbackResponse: `I do not have information on this topic as I am specialized in RoadAxe Electric Vehicles. 

For further details or assistance, please contact our Sales & Operations Executive:

📞 *Phone:* +91 9776442267 / +91 9583553382
📧 *Email:* sales@roadaxe.in
🏢 *Head Office:* Patrapada, Bhubaneswar, Odisha – 751019
🌐 *Website:* www.roadaxe.in

Or ask me anything about our electric vehicle models, battery specs, subsidies, or pricing! 🚗⚡`
    };
  }

  return { allowed: true };
}

module.exports = {
  evaluatePolicy
};
