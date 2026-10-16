/**
 * Normalize and clean phone numbers into standard E.164-like format (without plus prefix).
 * Prepend 91 for Indian numbers if length is 10.
 */
function normalizePhone(phone) {
  if (!phone) return "";
  let digits = String(phone).replace(/[^0-9]/g, "");
  
  if (digits.length === 10) {
    digits = "91" + digits;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = "91" + digits.substring(1);
  }
  return digits;
}

/**
 * Helper to extract values from Google Ads user_column_data array if present.
 */
function extractGoogleColumn(userColumnData, columnId) {
  if (!Array.isArray(userColumnData)) return null;
  const match = userColumnData.find(item => item.column_id === columnId || item.column_name === columnId);
  return match ? match.string_value : null;
}

/**
 * Helper to extract values from Facebook field_data array if present.
 */
function extractFacebookField(fieldData, name) {
  if (!Array.isArray(fieldData)) return null;
  const match = fieldData.find(item => item.name === name);
  return match && match.values && match.values.length > 0 ? match.values[0] : null;
}

function indiamartAdapter(payload) {
  const name = payload.SENDER_NAME || payload.CustomerName || payload.SENDER_NAME_1 || "Customer";
  const rawPhone = payload.SENDER_MOBILE || payload.SENDER_PHONE || payload.MOBILE || payload.senderMobile || "";
  const phone = normalizePhone(rawPhone);
  
  return {
    name: name.trim(),
    phone,
    email: (payload.SENDER_EMAIL || payload.EMAIL || "").trim().toLowerCase() || null,
    city: payload.SENDER_CITY || payload.CITY || null,
    state: payload.SENDER_STATE || payload.STATE || null,
    product: payload.QUERY_PRODUCT_NAME || payload.PRODUCT_NAME || payload.product || null,
    leadSource: {
      platform: "INDIAMART",
      campaign: (payload.CAMPAIGN || payload.campaign || "DEFAULT").toUpperCase(),
      adGroup: payload.ADGROUP || payload.adGroup || null,
      keyword: payload.KEYWORD || payload.keyword || null,
      medium: (payload.MEDIUM || payload.medium || "INDIAMART").toUpperCase(),
      content: payload.CONTENT || payload.content || null,
      landingPage: payload.landingPage || null,
      referralId: payload.referralId || null
    },
    metadata: { ...payload }
  };
}

function googleAdapter(payload) {
  // Extract either from root or from user_column_data array
  let name = payload.full_name || payload.name || "";
  let phone = payload.phone || payload.phone_number || "";
  let email = payload.email || "";
  let city = payload.city || "";
  let state = payload.state || "";
  
  if (Array.isArray(payload.user_column_data)) {
    name = extractGoogleColumn(payload.user_column_data, "FULL_NAME") || 
           ((extractGoogleColumn(payload.user_column_data, "FIRST_NAME") || "") + " " + 
            (extractGoogleColumn(payload.user_column_data, "LAST_NAME") || "")).trim() || name;
    phone = extractGoogleColumn(payload.user_column_data, "PHONE_NUMBER") || phone;
    email = extractGoogleColumn(payload.user_column_data, "EMAIL") || email;
    city = extractGoogleColumn(payload.user_column_data, "CITY") || city;
    state = extractGoogleColumn(payload.user_column_data, "STATE") || state;
  }
  
  return {
    name: name ? name.trim() : "Customer",
    phone: normalizePhone(phone),
    email: email.trim().toLowerCase() || null,
    city: city || null,
    state: state || null,
    product: payload.product || payload.product_name || null,
    leadSource: {
      platform: "GOOGLE",
      campaign: (payload.campaign_name || payload.campaign || "DEFAULT").toUpperCase(),
      adGroup: payload.adgroup_name || payload.adgroup || null,
      keyword: payload.keyword || payload.utm_term || null,
      medium: (payload.medium || payload.utm_medium || "CPC").toUpperCase(),
      content: payload.content || payload.utm_content || null,
      landingPage: payload.landing_page || payload.page || null,
      referralId: payload.gclid || payload.referral_id || null
    },
    metadata: { ...payload }
  };
}

function facebookAdapter(payload) {
  let name = payload.full_name || payload.name || "";
  let phone = payload.phone_number || payload.phone || "";
  let email = payload.email || "";
  
  if (Array.isArray(payload.field_data)) {
    name = extractFacebookField(payload.field_data, "full_name") || name;
    phone = extractFacebookField(payload.field_data, "phone_number") || 
            extractFacebookField(payload.field_data, "phone") || phone;
    email = extractFacebookField(payload.field_data, "email") || email;
  }
  
  return {
    name: name ? name.trim() : "Customer",
    phone: normalizePhone(phone),
    email: email.trim().toLowerCase() || null,
    city: payload.city || null,
    state: payload.state || null,
    product: payload.product || null,
    leadSource: {
      platform: "FACEBOOK",
      campaign: (payload.campaign_name || payload.campaign || "DEFAULT").toUpperCase(),
      adGroup: payload.adgroup_name || payload.adgroup || null,
      keyword: payload.keyword || null,
      medium: (payload.medium || "CPC").toUpperCase(),
      content: payload.content || null,
      landingPage: payload.landing_page || null,
      referralId: payload.fbclid || payload.leadgen_id || payload.ad_id || null
    },
    metadata: { ...payload }
  };
}

function websiteAdapter(payload) {
  const name = payload.name || payload.customerName || "Customer";
  const rawPhone = payload.phone || payload.mobile || "";
  
  return {
    name: name.trim(),
    phone: normalizePhone(rawPhone),
    email: (payload.email || "").trim().toLowerCase() || null,
    city: payload.city || null,
    state: payload.state || null,
    product: payload.product || payload.service || null,
    leadSource: {
      platform: "WEBSITE",
      campaign: (payload.campaign || payload.utm_campaign || "DEFAULT").toUpperCase(),
      adGroup: payload.adgroup || payload.utm_adgroup || null,
      keyword: payload.keyword || payload.utm_term || null,
      medium: (payload.medium || payload.utm_medium || "ORGANIC").toUpperCase(),
      content: payload.content || payload.utm_content || null,
      landingPage: payload.landingPage || payload.page || null,
      referralId: payload.referralId || payload.utm_id || null
    },
    metadata: { ...payload }
  };
}

function crmAdapter(payload) {
  const name = payload.name || "Customer";
  const rawPhone = payload.phone || "";
  
  return {
    name: name.trim(),
    phone: normalizePhone(rawPhone),
    email: (payload.email || "").trim().toLowerCase() || null,
    city: payload.city || null,
    state: payload.state || null,
    product: payload.product || null,
    leadSource: {
      platform: (payload.platform || "CRM").toUpperCase(),
      campaign: (payload.campaign || "DEFAULT").toUpperCase(),
      adGroup: payload.adGroup || null,
      keyword: payload.keyword || null,
      medium: (payload.medium || "MANUAL").toUpperCase(),
      content: payload.content || null,
      landingPage: payload.landingPage || null,
      referralId: payload.referralId || null
    },
    metadata: { ...payload }
  };
}

/**
 * Unified gateway normalizer.
 */
function normalizeLead(payload, source) {
  if (!source) {
    throw new Error("Missing lead source identifier");
  }
  
  const src = source.toUpperCase();
  switch (src) {
    case "INDIAMART":
      return indiamartAdapter(payload);
    case "GOOGLE":
    case "GOOGLEADS":
    case "GOOGLE_ADS":
      return googleAdapter(payload);
    case "FACEBOOK":
    case "FACEBOOKADS":
    case "FACEBOOK_ADS":
      return facebookAdapter(payload);
    case "WEBSITE":
    case "WEBSITE_FORM":
      return websiteAdapter(payload);
    case "CRM":
    case "MANUAL":
      return crmAdapter(payload);
    default:
      // Fallback adapter for unknown source types
      return crmAdapter({ ...payload, platform: src });
  }
}

module.exports = {
  normalizePhone,
  indiamartAdapter,
  googleAdapter,
  facebookAdapter,
  websiteAdapter,
  crmAdapter,
  normalizeLead
};
