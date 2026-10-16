const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");

let CACHED_CATALOG_ID = null;

// Configuration
const REFRESH_INTERVAL = 7 * 24 * 60 * 60 * 1000; // Refresh every 7 Days

const uploadCatalog = async () => {
  const PHONE_ID = process.env.WHATSAPP_PHONE_ID || process.env.PHONE_NUMBER_ID;
  const TOKEN = process.env.WHATSAPP_TOKEN;
  const filePath = path.join(__dirname, "../public/catalog.pdf");

  if (!fs.existsSync(filePath)) {
    console.error("❌ CATALOG FILE MISSING: Please put 'catalog.pdf' in the 'public' folder.");
    return;
  }

  console.log("⏳ Uploading/Refreshing Catalog on WhatsApp Server...");

  try {
    const data = new FormData();
    data.append("messaging_product", "whatsapp");
    data.append("file", fs.createReadStream(filePath));
    data.append("type", "application/pdf");

    const response = await axios.post(
      `https://graph.facebook.com/v19.0/${PHONE_ID}/media`,
      data,
      {
        headers: {
          ...data.getHeaders(),
          Authorization: `Bearer ${TOKEN}`,
        },
      }
    );

    CACHED_CATALOG_ID = response.data.id;
    console.log(`✅ Catalog Refreshed! New ID: ${CACHED_CATALOG_ID}`);
    console.log(`📅 Next refresh scheduled in 7 days.`);
    
  } catch (err) {
    console.error("❌ Upload Failed:", err.response ? err.response.data : err.message);
    // If it fails, retry in 1 hour
    setTimeout(uploadCatalog, 60 * 60 * 1000); 
  }
};

// Start the upload immediately, then repeat every 7 days
const initMediaStore = () => {
    uploadCatalog(); // Run once on start
    setInterval(uploadCatalog, REFRESH_INTERVAL); // Run every 7 days
};

const getCatalogId = () => CACHED_CATALOG_ID;

const uploadMediaFile = async (filePath) => {
  const PHONE_ID = process.env.WHATSAPP_PHONE_ID || process.env.PHONE_NUMBER_ID;
  const TOKEN = process.env.WHATSAPP_TOKEN;

  if (!fs.existsSync(filePath)) {
    throw new Error(`File missing: ${filePath}`);
  }

  const data = new FormData();
  data.append("messaging_product", "whatsapp");
  data.append("file", fs.createReadStream(filePath));
  data.append("type", "application/pdf");

  const response = await axios.post(
    `https://graph.facebook.com/v19.0/${PHONE_ID}/media`,
    data,
    {
      headers: {
        ...data.getHeaders(),
        Authorization: `Bearer ${TOKEN}`,
      },
    }
  );

  return response.data.id;
};

module.exports = { initMediaStore, getCatalogId, uploadMediaFile };