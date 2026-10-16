const mongoose = require("mongoose");

const CompanySettingsSchema = new mongoose.Schema(
  {
    // ✅ CHANGED: Matches your MongoDB JSON structure (nested object)
    company: {
      name: String,
      description: String
    },

    pricingText: String,

    services: [String],

    media: {
      images: [String],
      videos: [String]
    },

    autoReplies: {
      greeting: String,
      fallback: String
    },

    ai: {
      enabled: { type: Boolean, default: true },
      provider: { type: String, default: "gemini" }
    },

    followUpTimings: {
      first: { type: Number, default: 2 },
      second: { type: Number, default: 24 },
      third: { type: Number, default: 72 }
    },

    workingHours: String,
    location: String,

    featureFlags: {
      botEnabled: { type: Boolean, default: true },
      aiEnabled: { type: Boolean, default: true },
      followupsEnabled: { type: Boolean, default: true },
      maintenanceMode: { type: Boolean, default: false },
      dashboardEnabled: { type: Boolean, default: true }
    },

    catalog: {
      version: { type: Number, default: 1 },
      path: { type: String },
      uploadedAt: { type: Date },
      mediaId: { type: String },
      status: {
        type: String,
        enum: ["PENDING", "ACTIVE", "ARCHIVED", "FAILED"],
        default: "ACTIVE"
      }
    },
    catalogs: [
      {
        version: Number,
        path: String,
        uploadedAt: Date,
        mediaId: String,
        status: {
          type: String,
          enum: ["PENDING", "ACTIVE", "ARCHIVED", "FAILED"],
          default: "PENDING"
        }
      }
    ]
  },
  { timestamps: true }
);

module.exports = mongoose.model("CompanySettings", CompanySettingsSchema);