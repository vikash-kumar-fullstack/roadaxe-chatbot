const Lead = require("../models/Lead");
const Executive = require("../models/Executive");
const FeatureFlag = require("../models/FeatureFlag");
const eventBus = require("./eventBus");
const { normalizeLead } = require("./adapters");
const { logInfo, logError } = require("./logger");

/**
 * Check if lead ingestion for the given platform is enabled via Feature Flags.
 */
async function isPlatformIngestEnabled(platform) {
  try {
    const flagKey = `${platform.toUpperCase()}_INGEST_ENABLED`;
    const flag = await FeatureFlag.findOne({ key: flagKey });
    if (flag) {
      return flag.value === true || flag.value === "true";
    }
    // Default to true if flag not defined
    return true;
  } catch (err) {
    logError("Error checking feature flag, default to true", err);
    return true;
  }
}

/**
 * Find the best executive based on specialization match and lowest workload.
 */
async function assignExecutiveToLead(normalizedLead) {
  try {
    const activeExecutives = await Executive.find({ active: true });
    if (activeExecutives.length === 0) {
      return null;
    }

    let candidates = activeExecutives;
    const leadProduct = normalizedLead.product ? normalizedLead.product.toUpperCase() : "";
    const leadCampaign = normalizedLead.leadSource.campaign ? normalizedLead.leadSource.campaign.toUpperCase() : "";

    // Specialization match: filter candidates who have a matching specialization
    const specialized = activeExecutives.filter(exec =>
      Array.isArray(exec.specialization) && exec.specialization.some(spec => {
        const s = spec.toUpperCase();
        return leadProduct.includes(s) || leadCampaign.includes(s);
      })
    );

    if (specialized.length > 0) {
      candidates = specialized;
    }

    // Pick candidate with the lowest current workload
    candidates.sort((a, b) => a.currentLoad - b.currentLoad);
    const chosen = candidates[0];

    // Increment workload
    chosen.currentLoad += 1;
    await chosen.save();

    return chosen;
  } catch (err) {
    logError("Error in executive assignment", err);
    return null;
  }
}

/**
 * Generate a unique lead ID string.
 */
function generateLeadId() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `LD-${dateStr}-${randomDigits}`;
}

/**
 * Main ingestion pipeline.
 */
async function processLead(payload, source, options = {}) {
  const correlationId = options.correlationId || "SYSTEM";
  
  logInfo(`[LeadProcessor] Ingesting lead from source: ${source}`, { correlationId });

  // 1. Normalize
  const normalized = normalizeLead(payload, source);

  // 2. Validate
  if (!normalized.phone || normalized.phone.length < 10) {
    const err = new Error(`Validation failed: Invalid phone number: "${normalized.phone}"`);
    logError(`[LeadProcessor] Phone validation failed`, err, { correlationId });
    throw err;
  }

  // 3. Feature Flag Check
  const enabled = await isPlatformIngestEnabled(normalized.leadSource.platform);
  if (!enabled) {
    logInfo(`[LeadProcessor] Ingestion for platform ${normalized.leadSource.platform} is disabled via feature flags. Ingest skipped.`, { correlationId });
    return { skipped: true, reason: "PLATFORM_DISABLED" };
  }

  // 4. Duplicate Check
  let lead = await Lead.findOne({ phone: normalized.phone });
  
  if (lead) {
    // Lead exists (Duplicate)
    logInfo(`[LeadProcessor] Duplicate lead detected for phone: ${normalized.phone}. Updating details.`, { leadId: lead.leadId, correlationId });

    // Update name only if it was default or empty
    if ((lead.name === "Customer" || !lead.name) && normalized.name !== "Customer") {
      lead.name = normalized.name;
    }
    
    if (normalized.email) lead.email = normalized.email;
    if (normalized.city) lead.city = normalized.city;
    if (normalized.state) lead.state = normalized.state;
    if (normalized.product) lead.product = normalized.product;

    // Merge leadSource values
    lead.leadSource = {
      ...lead.leadSource.toObject(),
      ...normalized.leadSource,
      // Platform doesn't change unless new campaign is dominant
      platform: normalized.leadSource.platform
    };

    // Merge metadata
    lead.metadata = {
      ...lead.metadata,
      ...normalized.metadata
    };

    // Add Timeline Event
    lead.timeline.push({
      event: "LEAD_DUPLICATE_INGESTED",
      timestamp: new Date(),
      performedBy: "SYSTEM",
      metadata: {
        source,
        campaign: normalized.leadSource.campaign,
        medium: normalized.leadSource.medium
      }
    });

    // Reset opt-out if they contact again
    if (lead.status === "OPTED_OUT") {
      lead.status = "NEW";
      lead.isPaused = false;
      lead.conversationState = "ACTIVE";
    }

    // Push duplicate ingestion timeline event
    lead.timeline.push({
      event: "LEAD_DUPLICATE_INGESTED",
      timestamp: new Date(),
      performedBy: "SYSTEM",
      metadata: { source, leadId: lead.leadId }
    });

    await lead.save();

    // Publish event
    eventBus.publish("lead.updated", {
      leadId: lead.leadId,
      phone: lead.phone,
      lead,
      correlationId
    });

    return lead;
  } else {
    // New Lead
    const leadId = generateLeadId();
    logInfo(`[LeadProcessor] Creating new lead: ${leadId} for phone: ${normalized.phone}`, { leadId, correlationId });

    lead = new Lead({
      leadId,
      name: normalized.name,
      phone: normalized.phone,
      email: normalized.email,
      city: normalized.city,
      state: normalized.state,
      product: normalized.product,
      status: "NEW",
      source: (source || "").toLowerCase() === "indiamart" ? "IndiaMART" : ((source || "").toLowerCase() === "google" ? "Google" : ((source || "").toLowerCase() === "facebook" ? "Facebook" : source)),
      leadSource: normalized.leadSource,
      metadata: normalized.metadata,
      timeline: []
    });

    // Add creation timeline event
    lead.timeline.push({
      event: "LEAD_CREATED",
      timestamp: new Date(),
      performedBy: "SYSTEM",
      metadata: {
        source,
        leadId,
        campaign: normalized.leadSource.campaign
      }
    });

    // 5. Assign Executive
    const executive = await assignExecutiveToLead(normalized);
    if (executive) {
      lead.assignedExecutive = executive._id;
      lead.timeline.push({
        event: "EXECUTIVE_ASSIGNED",
        timestamp: new Date(),
        performedBy: "SYSTEM",
        metadata: {
          executiveId: executive._id,
          executiveName: executive.name,
          executivePhone: executive.phone
        }
      });
      logInfo(`[LeadProcessor] Assigned lead ${leadId} to executive: ${executive.name}`, { leadId, executive: executive.name, correlationId });
    } else {
      logInfo(`[LeadProcessor] No active executive available for assignment.`, { leadId, correlationId });
    }

    await lead.save();

    // Publish events
    eventBus.publish("lead.created", {
      leadId,
      phone: lead.phone,
      lead,
      source,
      correlationId,
      conversationStart: true,
      templateStage: "WELCOME"
    });

    if (executive) {
      eventBus.publish("lead.assigned", {
        leadId,
        executiveId: executive._id,
        executiveName: executive.name,
        executivePhone: executive.phone,
        correlationId
      });
    }

    return lead;
  }
}

module.exports = {
  processLead,
  isPlatformIngestEnabled,
  assignExecutiveToLead,
  generateLeadId
};
