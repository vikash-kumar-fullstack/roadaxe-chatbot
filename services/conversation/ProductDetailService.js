const Product = require("../../models/Product");
const { sendInteractiveButtons, sendDocumentMessage, sendCatalog } = require("../whatsapp");
const { updateState } = require("./ConversationStateManager");
const { logInfo, logError } = require("../logger");
const ProductResolver = require("./ProductResolver");
const STAGES = require("./conversationStages");

/**
 * Format and send EV product detail specifications and action buttons.
 */
async function renderProductDetails(to, vehicleId, lead, state) {
  try {
    const product = await Product.findOne({ id: vehicleId });
    if (!product) {
      logError(`[ProductDetailService] Product not found: ${vehicleId}`);
      return false;
    }

    const stableId = ProductResolver.toStableId(product);
    // Save selected vehicle in state
    await updateState(lead._id, {
      selectedVehicle: vehicleId,
      currentStage: STAGES.PRODUCT_DETAIL,
      currentMenu: `DETAIL_${vehicleId}`
    });

    const topSpeed = product.specs.topSpeed_kph || "25 km/h";
    const motor = product.specs.motorPower_W ? `${product.specs.motorPower_W}W` : "1200W";
    const battery = `${product.specs.batteryVoltage_V}V ${product.specs.batteryCapacity_Ah}Ah ${product.specs.batteryType}`;
    const cost = "₹0.5 – ₹1/km";
    const suitability = product.description || "Heavy commercial transportation";

    const bodyText = 
`🚚 *${product.brandLine}*

*Category:* ${product.category}
*Top Speed:* ${topSpeed}
*Motor:* ${motor}
*Battery:* ${battery}
*Running Cost:* ${cost}
*Suitable For:* ${suitability}

⚡ *Zero Emission | Made in India*

📷 *Media Gallery:*
${product.media.images[0] || `https://roadaxe.in/media/${vehicleId}/img1.jpg`}
▶ *Video Demonstration:*
${product.media.video || `https://roadaxe.in/media/${vehicleId}/video.mp4`}`;

    const buttons = [
      { id: `DETAIL_BROCHURE_${vehicleId}`, title: "📄 Brochure" },
      { id: `DETAIL_PRICE_${vehicleId}`, title: "💰 Get Price" },
      { id: `DETAIL_ASK_${vehicleId}`, title: "💬 Ask Questions" }
    ];

    logInfo(`[ProductDetailService] Sending specs for ${vehicleId} to ${to}`);
    await sendInteractiveButtons(to, bodyText, buttons, product.brandLine, "RoadAxe EV Sales Consultant");
    return true;
  } catch (err) {
    logError("[ProductDetailService] Failed to render product details", err);
    return false;
  }
}

/**
 * Resolves a product's brochure and sends it to the customer via queues.
 */
async function sendProductBrochure(to, vehicleId, lead, session, correlationId = "") {
  try {
    const product = await ProductResolver.getByStableId(vehicleId);
    const brochureTarget = product?.media?.brochure || `https://roadaxe.in/media/${vehicleId}/brochure.pdf`;
    const fileName = product ? `${product.brandLine.replace(/\s+/g, "_")}_Brochure.pdf` : "RoadAxe_EV_Brochure.pdf";
    const prodName = product ? product.productName : "RoadAxe EV";

    const { sendText } = require("../whatsapp");
    await sendText(
      to,
      `📄 *Official Brochure Request*\n\nHere is the brochure for the *${prodName}*.\n\n🔗 *Download/View Brochure:* ${brochureTarget}\n\nFeel free to click "💬 Ask Questions" below if you have any technical or pricing queries!`,
      "BOT",
      lead._id,
      session._id,
      correlationId
    );

    await sendDocumentMessage(
      to,
      brochureTarget,
      fileName,
      `Official Brochure for ${prodName} 📄`,
      "BOT",
      lead._id,
      session._id,
      correlationId
    );

    // Transition stage to BROCHURE_SENT
    await updateState(lead._id, {
      currentStage: STAGES.BROCHURE_SENT,
      selectedVehicle: vehicleId
    });

    // Add timeline event
    const Lead = require("../../models/Lead");
    await Lead.findByIdAndUpdate(lead._id, {
      $push: {
        timeline: {
          event: "BROCHURE_SENT",
          timestamp: new Date(),
          performedBy: "SYSTEM",
          metadata: { vehicleId }
        }
      }
    });

    return true;
  } catch (err) {
    logError(`[ProductDetailService] Failed to send brochure for ${vehicleId}`, err);
    return false;
  }
}

/**
 * Send pricing breakdown & subsidy details for a vehicle.
 */
async function sendProductPrice(to, vehicleId, lead, session, correlationId = "") {
  try {
    const product = await ProductResolver.getByStableId(vehicleId);
    const prodName = product ? product.productName : "RoadAxe EV";

    await updateState(lead._id, {
      selectedVehicle: vehicleId,
      currentStage: STAGES.PRODUCT_DETAIL
    });

    const priceText = 
`💰 *Pricing & Cost Summary — ${prodName}*

⚡ *Low Running Cost:* ₹0.5 – ₹1 / km (Save up to 85% compared to petrol/diesel!)

🎁 *Government Subsidies & Benefits:*
• *FAME II Central Subsidy:* Save up to *₹50,000* upfront direct price reduction.
• *State EV Policy:* *100% Road Tax Exemption* & Zero Registration Fees!
• *Net Savings:* Save ₹3 – ₹5 per km on every delivery/trip!

📞 *Custom Price Quote:*
Ex-showroom prices vary based on battery configuration (Lead Acid vs Lithium-ion) and custom additions. Would you like a formal price quotation sent to your mobile?`;

    const priceButtons = [
      { id: "TALK_TO_SALES", title: "📞 Talk to Sales" },
      { id: `DETAIL_ASK_${vehicleId}`, title: "💬 Ask Questions" },
      { id: "MENU_EXPLORE", title: "🚗 Explore Vehicles" }
    ];

    await sendInteractiveButtons(to, priceText, priceButtons, prodName, "RoadAxe EV Sales Consultant");
    return true;
  } catch (err) {
    logError(`[ProductDetailService] Failed to send price for ${vehicleId}`, err);
    return false;
  }
}

module.exports = {
  renderProductDetails,
  sendProductBrochure,
  sendProductPrice
};
