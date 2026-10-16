const mongoose = require("mongoose");

const AuditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, uppercase: true, index: true },
    performedBy: { type: String, default: "SYSTEM", index: true },
    timestamp: { type: Date, default: Date.now, index: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    correlationId: { type: String, index: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("AuditLog", AuditLogSchema);
