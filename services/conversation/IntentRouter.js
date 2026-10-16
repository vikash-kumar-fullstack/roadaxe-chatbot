const { logInfo } = require("../logger");

const HANDOVER_KEYWORDS = ["buy", "quote", "price", "call", "dealer", "number", "executive", "contact", "talk to human", "phone", "interested", "purchase", "cost"];
const GREETINGS = ["hi", "hello", "hey", "menu", "start", "restart", "subscribe"];
const OPT_OUTS = ["stop", "unsubscribe", "optout", "opt out"];

/**
 * Route incoming user inputs into structured intents with confidence levels.
 */
function routeIntent(text) {
  const cleanText = (text || "").toLowerCase().trim();

  // 1. Check Opt-Outs
  if (OPT_OUTS.includes(cleanText)) {
    return { intent: "OPT_OUT", confidence: 1.0 };
  }

  // 2. Check Greetings
  if (GREETINGS.includes(cleanText)) {
    return { intent: "GREETING", confidence: 1.0 };
  }

  // 3. Evaluate Handover Score
  let handoverScore = 0;
  for (const keyword of HANDOVER_KEYWORDS) {
    if (cleanText.includes(keyword)) {
      handoverScore++;
    }
  }

  if (handoverScore >= 2) {
    return { intent: "HANDOVER", confidence: 1.0 };
  } else if (handoverScore === 1) {
    // Borderline intent: route to disambiguation
    return {
      intent: "DISAMBIGUATE",
      confidence: 0.6,
      suggestedIntent: "HANDOVER"
    };
  }

  // 4. Default: AI Question
  return { intent: "ASK_AI", confidence: 1.0 };
}

module.exports = {
  routeIntent
};
