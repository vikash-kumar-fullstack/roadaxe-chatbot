const mongoose = require("mongoose");

const ConversationStateSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", required: true, unique: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "ConversationSession", index: true },
    currentStage: { type: String, default: "WELCOME", uppercase: true },
    currentMenu: { type: String, default: "MAIN_MENU" },
    selectedCategory: { type: String, default: null },
    selectedVehicle: { type: String, default: null },
    context: { type: mongoose.Schema.Types.Mixed, default: {} },
    waitingFor: { type: String, default: "MENU_SELECTION" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("ConversationState", ConversationStateSchema);
