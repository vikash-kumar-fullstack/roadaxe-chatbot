const ProductResolver = require("./ProductResolver");
const { routeKnowledge } = require("./KnowledgeRouter");

async function buildAIContext(selectedVehicle, question = "") {
  let context = "";
  const Product = require("../../models/Product");

  // 1. Map and append relevant general company settings/metadata matching query keywords
  if (question) {
    const knowledgeContext = routeKnowledge(question);
    if (knowledgeContext) {
      context += `\n\n--- RELEVANT COMPANY KNOWLEDGE FOR USER QUERY ---\n${knowledgeContext}`;
    }

    // Smart Vehicle Matcher from Question
    const lowerQ = question.toLowerCase();
    let matchedId = null;

    if (lowerQ.includes("2 seater") || lowerQ.includes("2-seater") || lowerQ.includes("2 seat")) {
      matchedId = "roadx-buggy-2seater";
    } else if (lowerQ.includes("4 seater") || lowerQ.includes("4-seater") || lowerQ.includes("4 seat")) {
      matchedId = "roadx-buggy-4seater";
    } else if (lowerQ.includes("6 seater") || lowerQ.includes("6-seater") || lowerQ.includes("6 seat")) {
      matchedId = "roadx-buggy-6seater";
    } else if (lowerQ.includes("8 seater") || lowerQ.includes("8-seater") || lowerQ.includes("8 seat")) {
      matchedId = "roadx-buggy-8seater";
    } else if (lowerQ.includes("lyca pro")) {
      matchedId = "roadx-lyca-pro";
    } else if (lowerQ.includes("lyca")) {
      matchedId = "roadx-lyca";
    } else if (lowerQ.includes("sarathi pro")) {
      matchedId = "roadx-sarathi-pro";
    } else if (lowerQ.includes("sarathi")) {
      matchedId = "roadx-sarathi";
    } else if (lowerQ.includes("grill pro max") || lowerQ.includes("butterfly")) {
      matchedId = "roadx-grill-pro-max";
    } else if (lowerQ.includes("grill pro")) {
      matchedId = "roadx-grill-pro";
    } else if (lowerQ.includes("grill truck") || lowerQ.includes("food truck")) {
      matchedId = "roadx-grill-truck";
    } else if (lowerQ.includes("grill")) {
      matchedId = "roadx-grill";
    } else if (lowerQ.includes("laplace ultra") || lowerQ.includes("super loader")) {
      matchedId = "roadx-laplace-ultra";
    } else if (lowerQ.includes("laplace pro")) {
      matchedId = "roadx-laplace-pro";
    } else if (lowerQ.includes("laplace")) {
      matchedId = "roadx-laplace";
    } else if (lowerQ.includes("wastemover") || lowerQ.includes("garbage")) {
      matchedId = "roadx-wastemover";
    } else if (lowerQ.includes("liftor") || lowerQ.includes("platform")) {
      matchedId = "roadx-liftor";
    } else if (lowerQ.includes("pluto") || lowerQ.includes("school")) {
      matchedId = "roadx-pluto";
    } else if (lowerQ.includes("vegload") || lowerQ.includes("vegetable") || lowerQ.includes("fruit")) {
      matchedId = "roadx-vegload";
    }

    if (matchedId && !selectedVehicle) {
      selectedVehicle = `PRODUCT_${matchedId.replace("roadx-", "").toUpperCase()}`;
    }
  }

  // 2. Append active selected vehicle context
  if (selectedVehicle) {
    const product = await ProductResolver.getByStableId(selectedVehicle);
    if (product) {
      context += `\n\n--- ACTIVE VEHICLE SPECIFICATIONS FOR USER QUERY ---
Model: ${product.productName} (${product.brandLine})
Category: ${product.category}
Specs: Top Speed: ${product.specs.topSpeed_kph} kph, Motor: ${product.specs.motorPower_W}W, Battery: ${product.specs.batteryVoltage_V}V ${product.specs.batteryCapacity_Ah}Ah ${product.specs.batteryType}
Description: ${product.description}
Applications/Use-Cases: ${product.useCases ? product.useCases.join(", ") : "Resorts, Golf Courses, Personal/Commercial transport"}
Running Cost: ₹0.5 – ₹1 per km
Subsidies: Central FAME II (up to ₹50,000 off) + Odisha EV Policy (100% Road Tax Exemption)
Media Links: Gallery: ${product.media.images[0] || ""}, Brochure: ${product.media.brochure || ""}, Video: ${product.media.video || ""}`;
    }
  }

  return context;
}

module.exports = {
  buildAIContext
};
