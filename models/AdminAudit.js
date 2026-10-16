const mongoose = require("mongoose");

const AdminAuditSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    user: { type: String, default: "admin" },
    targetId: { type: String },
    oldValue: { type: mongoose.Schema.Types.Mixed },
    newValue: { type: mongoose.Schema.Types.Mixed },
    correlationId: { type: String, index: true },
    ip: { type: String }
  },
  { timestamps: true }
);

module.exports = mongoose.model("AdminAudit", AdminAuditSchema);
