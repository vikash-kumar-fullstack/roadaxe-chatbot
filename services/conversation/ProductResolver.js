const Product = require("../../models/Product");

async function getByStableId(stableId) {
  if (!stableId) return null;
  let dbId = stableId.toLowerCase();
  if (dbId.startsWith("product_")) {
    dbId = dbId.replace("product_", "roadx-");
  }
  return Product.findOne({ id: dbId });
}

function toStableId(product) {
  if (!product || !product.id) return null;
  return `PRODUCT_${product.id.replace("roadx-", "").toUpperCase()}`;
}

module.exports = {
  getByStableId,
  toStableId
};
