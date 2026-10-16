const mongoose = require("mongoose");

const TemplateSchema = new mongoose.Schema(
  {
    source: { type: String, required: true, uppercase: true, index: true },
    campaign: { type: String, default: "DEFAULT", uppercase: true, index: true },
    stage: { type: String, default: "WELCOME", uppercase: true, index: true },
    whatsappTemplate: { type: String, required: true, trim: true },
    language: { type: String, default: "en", lowercase: true, trim: true },
    variables: [{ type: String, trim: true }], // Order list of placeholder keys, e.g., ["customerName", "companyName", "executiveName"]
    active: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Template", TemplateSchema);
