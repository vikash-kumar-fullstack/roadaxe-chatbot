const Product = require("../../models/Product");

const USE_CASE_MAPPING = {
  REC_PASSENGER: ["roadx-sarathi", "roadx-sarathi-pro"],
  REC_CARGO: ["roadx-laplace", "roadx-laplace-pro", "roadx-laplace-ultra", "roadx-lyca", "roadx-lyca-pro"],
  REC_FOOD: ["roadx-grill", "roadx-grill-pro", "roadx-grill-pro-max", "roadx-grill-truck"],
  REC_SCHOOL: ["roadx-pluto"],
  REC_TOURISM: ["roadx-buggy-2seater", "roadx-buggy-4seater", "roadx-buggy-6seater", "roadx-buggy-8seater"],
  REC_MUNICIPAL: ["roadx-wastemover", "roadx-liftor"]
};

/**
 * Deterministically resolve products for a given use-case ID.
 */
async function getRecommendedProducts(useCaseId) {
  const productIds = USE_CASE_MAPPING[useCaseId];
  if (!productIds || productIds.length === 0) {
    // Default fallback: return a few popular models
    return Product.find({ id: { $in: ["roadx-laplace-pro", "roadx-sarathi-pro", "roadx-lyca-pro"] } });
  }

  // Load from MongoDB
  return Product.find({ id: { $in: productIds } });
}

module.exports = {
  getRecommendedProducts,
  USE_CASE_MAPPING
};
