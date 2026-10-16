const Product = require("../../models/Product");
const { sendInteractiveList } = require("../whatsapp");
const { updateState } = require("./ConversationStateManager");
const { logInfo, logError } = require("../logger");

const CATEGORY_MAP = {
  CAT_COMMERCIAL: ["Delivery Van", "Super Delivery Van", "Loader EV", "Super Loader", "Vegetable & Fruit Van"],
  CAT_LOADER_VEHICLES: ["Delivery Van", "Super Delivery Van", "Loader EV", "Super Loader", "Vegetable & Fruit Van"],
  CAT_PASSENGER: ["Passenger EV", "Passenger Pro-SS", "School Van", "School Van 3-8 Seater", "Shuttle Bus", "Mini Electric Bus"],
  CAT_BUSINESS: ["Food Van", "Butterfly Food Van", "Food Truck", "2 Seater E-Golf Cart", "4 Seater E-Golf Cart", "6 Seater E-Golf Cart", "8 Seater E-Golf Cart"],
  CAT_INDUSTRIAL: ["Platform Truck", "Platform Truck 2T", "Platform Truck 5T", "Super Loader"],
  CAT_MUNICIPAL: ["Garbage Van", "WasteMover", "Platform Truck"],
  CAT_LEISURE: ["2 Seater E-Golf Cart", "4 Seater E-Golf Cart", "6 Seater E-Golf Cart", "8 Seater E-Golf Cart"]
};

/**
 * Send an interactive list message of vehicle models for the selected category.
 */
async function renderVehicleListForCategory(to, categoryId, lead, state) {
  try {
    const categories = CATEGORY_MAP[categoryId];
    if (!categories) {
      logError(`[VehicleNavigator] Invalid category ID: ${categoryId}`);
      return false;
    }

    // Load matching vehicles from MongoDB
    const vehicles = await Product.find({ category: { $in: categories } });
    if (vehicles.length === 0) {
      logError(`[VehicleNavigator] No products found in MongoDB matching categories: ${categories}`);
      return false;
    }

    const STAGES = require("./conversationStages");
    // Update session state
    await updateState(lead._id, {
      selectedCategory: categoryId,
      currentStage: STAGES.VEHICLE_MODEL,
      currentMenu: `VEHICLES_${categoryId}`
    });

    // Format list options
    const rows = vehicles.map(v => ({
      id: `VEHICLE_SELECT_${v.id}`,
      title: v.brandLine.substring(0, 24),
      description: v.tagline ? v.tagline.substring(0, 72) : v.productName.substring(0, 72)
    }));

    const sections = [
      {
        title: "Available Models",
        rows
      }
    ];

    logInfo(`[VehicleNavigator] Sending model list for ${categoryId} containing ${rows.length} items.`);
    await sendInteractiveList(
      to,
      "Please select the model to view specifications and catalog options:",
      "Choose Model",
      sections,
      "Choose Vehicle Model",
      "RoadAxe EV Lineup"
    );
    return true;
  } catch (err) {
    logError("[VehicleNavigator] Failed to render vehicle list", err);
    return false;
  }
}

module.exports = {
  renderVehicleListForCategory,
  CATEGORY_MAP
};
