const mongoose = require("mongoose");

const ExecutiveSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, index: true },
    active: { type: Boolean, default: true, index: true },
    currentLoad: { type: Number, default: 0, index: true },
    city: { type: String, trim: true },
    specialization: [{ type: String, uppercase: true, trim: true }]
  },
  { timestamps: true }
);

module.exports = mongoose.model("Executive", ExecutiveSchema);
