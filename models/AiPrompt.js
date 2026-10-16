const mongoose = require("mongoose");

const AiPromptSchema = new mongoose.Schema(
  {
    source: { type: String, required: true, uppercase: true, index: true },
    campaign: { type: String, default: "DEFAULT", uppercase: true, index: true },
    systemInstruction: { type: String, required: true },
    temperature: { type: Number, default: 0.3 },
    model: { type: String, default: "gemini-2.5-flash", trim: true },
    maxTokens: { type: Number, default: 800 },
    toolsEnabled: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("AiPrompt", AiPromptSchema);
