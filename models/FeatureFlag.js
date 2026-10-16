const mongoose = require("mongoose");

const FeatureFlagSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true, uppercase: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    description: { type: String }
  },
  { timestamps: true }
);

module.exports = mongoose.model("FeatureFlag", FeatureFlagSchema);
