const axios = require("axios");
const { logInfo, logError } = require("../../services/logger");

/**
 * Generate text content from Google Gemini using contents (conversation context) and system instruction.
 */
async function generateAIContent(contents, systemInstruction = "", options = {}, correlationId = "") {
  const modelName = options.model || "gemini-2.5-flash";
  const temperature = options.temperature !== undefined ? parseFloat(options.temperature) : 0.3;
  const maxOutputTokens = options.maxTokens ? parseInt(options.maxTokens) : 800;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

  const body = {
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens
    }
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }]
    };
  }

  try {
    logInfo(`[Gemini Integration] Calling Google Gemini API (${modelName})`, { correlationId });
    const response = await axios.post(url, body, {
      params: { key: apiKey },
      headers: { "Content-Type": "application/json" }
    });
    return response.data;
  } catch (err) {
    const errorDetails = err.response ? err.response.data : err.message;
    logError(`[Gemini Integration] Gemini call failed`, err, { errorDetails, correlationId });
    throw err;
  }
}

module.exports = {
  generateAIContent
};
