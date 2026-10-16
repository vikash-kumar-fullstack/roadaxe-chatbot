const mongoose = require("mongoose");

const ConversationSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    startedAt: { type: Date, default: Date.now, index: true },
    endedAt: { type: Date, default: null, index: true },
    status: {
      type: String,
      default: "ACTIVE",
      enum: ["ACTIVE", "CLOSED"],
      uppercase: true,
      index: true
    },
    channel: { type: String, default: "WHATSAPP", uppercase: true },
    lastMessageAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Conversation", ConversationSchema);
