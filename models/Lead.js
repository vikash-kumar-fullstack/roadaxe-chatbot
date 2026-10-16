const mongoose = require("mongoose");

const LeadSchema = new mongoose.Schema(
  {
    leadId: { type: String, unique: true, index: true },
    name: { type: String, default: "Customer", trim: true },
    phone: { type: String, required: true, unique: true, index: true },
    email: { type: String, trim: true, lowercase: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    product: { type: String, trim: true },

    status: {
      type: String,
      default: "NEW",
      index: true,
      uppercase: true,
      trim: true
    },

    conversationState: {
      type: String,
      default: "ACTIVE",
      enum: ["ACTIVE", "TIMED_OUT"],
      index: true,
      uppercase: true,
      trim: true
    },

    isPaused: {
      type: Boolean,
      default: false,
      index: true
    },

    templateSent: {
      type: Boolean,
      default: false
    },

    lastMessageAt: { type: Date, default: Date.now, index: true },
    followupCount: { type: Number, default: 0, index: true },
    lastDeliveryStatus: {
      type: String,
      default: null,
      uppercase: true,
      trim: true,
      index: true
    },
    messageStatus: {
      type: String,
      default: null,
      uppercase: true,
      trim: true,
      index: true
    },

    source: {
      type: String,
      default: "WhatsApp",
      index: true
    },

    assignedExecutive: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Executive",
      index: true,
      default: null
    },

    googleSheetRowId: {
      type: String,
      default: null
    },

    leadSource: {
      platform: { type: String, default: "WHATSAPP", uppercase: true, index: true },
      campaign: { type: String, default: "DEFAULT", uppercase: true, index: true },
      adGroup: { type: String, default: null },
      keyword: { type: String, default: null },
      medium: { type: String, default: "ORGANIC", uppercase: true },
      content: { type: String, default: null },
      landingPage: { type: String, default: null },
      referralId: { type: String, default: null }
    },

    timeline: [
      {
        event: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        performedBy: { type: String, default: "SYSTEM" },
        metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
      }
    ],

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Lead", LeadSchema);