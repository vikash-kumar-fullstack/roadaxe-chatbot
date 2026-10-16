const ConversationSession = require("../../models/ConversationSession");
const ConversationState = require("../../models/ConversationState");
const ConversationMenuLog = require("../../models/ConversationMenuLog");
const Lead = require("../../models/Lead");
const { logInfo, logError } = require("../logger");
const STAGES = require("./conversationStages");

/**
 * Get or create the active session and state for a lead.
 * Enforces 24-hour session expiry.
 */
async function getOrCreateSessionAndState(lead) {
  const leadId = lead._id;
  const now = new Date();
  const sessionTimeoutMs = 24 * 60 * 60 * 1000; // 24 hours

  // 1. Find active session
  let session = await ConversationSession.findOne({ leadId, status: "ACTIVE" });

  if (session) {
    // Check if session has expired (no message in last 24h)
    const timeDiff = now - session.lastMessageAt;
    if (timeDiff > sessionTimeoutMs) {
      logInfo(`[SessionManager] Closing expired session for lead ${lead.leadId}`);
      session.status = "TIMED_OUT";
      session.endedAt = now;
      session.durationSeconds = Math.round((now - session.startedAt) / 1000);
      await session.save();
      session = null;
    }
  }

  // 2. If no active session, start a new one
  if (!session) {
    logInfo(`[SessionManager] Starting new session for lead ${lead.leadId}`);
    session = new ConversationSession({
      leadId,
      status: "ACTIVE",
      startedAt: now
    });
    await session.save();

    // Reset ConversationState stage to WELCOME for new session
    await ConversationState.findOneAndUpdate(
      { leadId },
      {
        $set: {
          sessionId: session._id,
          currentStage: STAGES.WELCOME,
          currentMenu: STAGES.MAIN_MENU,
          selectedCategory: null,
          selectedVehicle: null,
          context: {},
          waitingFor: "MENU_SELECTION"
        }
      },
      { upsert: true }
    );

    // Timeline event
    await Lead.findByIdAndUpdate(leadId, {
      $push: {
        timeline: {
          event: "CONVERSATION_STARTED",
          timestamp: now,
          performedBy: "SYSTEM",
          metadata: { sessionId: session._id }
        }
      }
    });
  }

  // 3. Fetch state
  let state = await ConversationState.findOne({ leadId });
  if (!state) {
    state = new ConversationState({
      leadId,
      sessionId: session._id
    });
    await state.save();
  }

  return { session, state };
}

/**
 * Update state fields.
 */
async function updateState(leadId, updates) {
  return ConversationState.findOneAndUpdate(
    { leadId },
    { $set: updates },
    { new: true }
  );
}

/**
 * Log menu option click for analytics.
 */
async function logMenuAction(leadId, sessionId, flowId, actionId) {
  const log = new ConversationMenuLog({
    leadId,
    sessionId,
    flowId,
    actionId
  });
  await log.save();
}

module.exports = {
  getOrCreateSessionAndState,
  updateState,
  logMenuAction
};
