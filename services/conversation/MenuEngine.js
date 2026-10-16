const ConversationFlow = require("../../models/ConversationFlow");
const { renderFlowButtons, renderFlowList } = require("./FlowRenderer");
const { updateState, logMenuAction } = require("./ConversationStateManager");
const { logInfo, logError } = require("../logger");

/**
 * Render the current flow state for a lead.
 */
async function renderFlow(to, flowId, lead, state) {
  try {
    logInfo(`[MenuEngine] Rendering flow: ${flowId} for lead ${lead.leadId}`);

    // Load active version of flow
    const flow = await ConversationFlow.findOne({ flowId, active: true }).sort({ version: -1 });
    if (!flow) {
      logError(`[MenuEngine] Active flow config not found for: ${flowId}`);
      return false;
    }

    // Save current menu node in state
    await updateState(lead._id, { currentMenu: flowId });

    if (flow.type === "BUTTONS") {
      await renderFlowButtons(to, flow.body, flow.options, flow.header, flow.footer);
    } else if (flow.type === "LIST") {
      await renderFlowList(to, flow.body, flow.title || "Select Option", flow.options, flow.header, flow.footer);
    }

    return true;
  } catch (err) {
    logError(`[MenuEngine] Failed to render flow ${flowId}`, err);
    return false;
  }
}

module.exports = {
  renderFlow
};
