const mongoose = require("mongoose");

const ConversationSessionSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    startedAt: { type: Date, default: Date.now, index: true },
    endedAt: { type: Date, default: null, index: true },
    durationSeconds: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    status: {
      type: String,
      default: "ACTIVE",
      enum: ["ACTIVE", "TIMED_OUT", "CONVERTED", "HANDOVER"],
      uppercase: true,
      index: true
    },
    outcome: { type: String, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model("ConversationSession", ConversationSessionSchema);
