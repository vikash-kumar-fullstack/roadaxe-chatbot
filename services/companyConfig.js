const CompanySettings = require("../models/CompanySettings");

let cache = null;
let loading = false;

async function loadCompanySettings(force = false) {
  if (cache && !force) return cache;
  if (loading) return cache;

  loading = true;
  const settingsDoc = await CompanySettings.findOne().lean();
  loading = false;

  if (!settingsDoc) {
    console.warn("⚠️ No company settings found in DB");
    cache = null;
  } else {
    cache = {
      ...settingsDoc,
      featureFlags: {
        botEnabled: true,
        aiEnabled: true,
        followupsEnabled: true,
        maintenanceMode: false,
        dashboardEnabled: true,
        ...(settingsDoc.featureFlags || {})
      },
      catalog: {
        version: 1,
        path: "",
        uploadedAt: new Date(),
        mediaId: "",
        status: "ACTIVE",
        ...(settingsDoc.catalog || {})
      }
    };
    console.log("✅ Company settings loaded");
  }

  return cache;
}

async function getCompanySettings() {
  if (!cache) {
    await loadCompanySettings();
  }
  return cache;
}

module.exports = {
  loadCompanySettings,
  getCompanySettings
};
