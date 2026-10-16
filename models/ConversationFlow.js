const mongoose = require("mongoose");

const ConversationFlowSchema = new mongoose.Schema(
  {
    flowId: { type: String, required: true, index: true },
    version: { type: Number, default: 1, required: true },
    active: { type: Boolean, default: true, index: true },
    title: { type: String },
    type: { type: String, enum: ["BUTTONS", "LIST", "TEMPLATE"], required: true },
    header: { type: String },
    body: { type: String, required: true },
    footer: { type: String },
    options: [
      {
        id: { type: String, required: true },
        label: { type: String, required: true },
        nextFlow: { type: String, default: null }
      }
    ]
  },
  { timestamps: true }
);

ConversationFlowSchema.index({ flowId: 1, version: 1 }, { unique: true });

module.exports = mongoose.model("ConversationFlow", ConversationFlowSchema);
