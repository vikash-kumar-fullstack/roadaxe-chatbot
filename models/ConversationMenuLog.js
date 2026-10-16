const mongoose = require("mongoose");

const ConversationMenuLogSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "ConversationSession", index: true },
    flowId: { type: String, required: true, index: true },
    actionId: { type: String, required: true },
    timestamp: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("ConversationMenuLog", ConversationMenuLogSchema);
