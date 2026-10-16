const mongoose = require("mongoose");

const DeadLetterJobSchema = new mongoose.Schema(
  {
    queueName: { type: String, required: true, index: true },
    jobId: { type: String, required: true, index: true },
    jobName: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed },
    failedReason: { type: String },
    failedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model("DeadLetterJob", DeadLetterJobSchema);
