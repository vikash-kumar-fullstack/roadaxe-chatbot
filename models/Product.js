const mongoose = require("mongoose");

const ProductSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    brandLine: { type: String, required: true },
    productName: { type: String, required: true },
    category: { type: String, required: true, index: true },
    tagline: { type: String },
    campaignTagline: { type: String },
    description: { type: String },
    specs: {
      topSpeed_kph: { type: String },
      motorPower_W: { type: Number },
      batteryVoltage_V: { type: Number },
      batteryType: { type: String },
      batteryCapacity_Ah: { type: Number }
    },
    bodyType: { type: String },
    color: { type: String },
    seatingCapacity: { type: mongoose.Schema.Types.Mixed },
    dallaSize: { type: String },
    useCases: [{ type: String }],
    customizable: { type: Boolean, default: false },
    exampleBranding: [{ type: String }],
    safetyFeatures: [{ type: String }],
    media: {
      images: [{ type: String }],
      brochure: { type: String },
      video: { type: String },
      priceSheet: { type: String }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", ProductSchema);
