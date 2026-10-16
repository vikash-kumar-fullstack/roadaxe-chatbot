const mongoose = require("mongoose");

const MessageLogSchema = new mongoose.Schema(
  {
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
    phone: { type: String, required: true, index: true },
    messageId: { type: String, index: true },
    direction: { type: String, enum: ["INBOUND", "OUTBOUND"], required: true },
    text: { type: String },
    preview: { type: String, maxlength: 300 },
    type: { type: String, default: "text" }, // "text", "template", "document"
    sender: { type: String, enum: ["CUSTOMER", "BOT", "SYSTEM", "HUMAN"], required: true },
    status: { type: String, default: "SENT" }, // SENT, DELIVERED, READ, FAILED
    metadata: { type: mongoose.Schema.Types.Mixed },
    retentionDays: { type: Number, default: 180 }
  },
  { timestamps: true }
);

// Automatic TTL deletion index after 180 days (retention)
MessageLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

// Compound index for timeline history queries
MessageLogSchema.index({ leadId: 1, createdAt: -1 });

module.exports = mongoose.model("MessageLog", MessageLogSchema);
