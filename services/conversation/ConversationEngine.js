const Lead = require("../../models/Lead");
const Product = require("../../models/Product");
const ConversationSession = require("../../models/ConversationSession");
const ConversationState = require("../../models/ConversationState");
const { getOrCreateSessionAndState, updateState, logMenuAction } = require("./ConversationStateManager");
const { routeIntent } = require("./IntentRouter");
const { evaluatePolicy } = require("./PolicyEngine");
const { getRecommendedProducts } = require("./RecommendationService");
const { renderFlow } = require("./MenuEngine");
const { renderVehicleListForCategory } = require("./VehicleNavigator");
const { renderProductDetails, sendProductBrochure, sendProductPrice } = require("./ProductDetailService");
const { sendText, sendInteractiveButtons, sendCatalog, sendDocumentMessage } = require("../whatsapp");
const { assignExecutiveToLead } = require("../leadProcessor");
const aiEngine = require("../aiEngine");
const eventBus = require("../eventBus");
const { logInfo, logError } = require("../logger");
const STAGES = require("./conversationStages");

/**
 * Main coordinator handling incoming messages.
 */
async function handleInboundMessage(userNumber, userName, message, correlationId = "") {
  try {
    const msgBody = (message.text?.body || (message.type === "button" ? message.button?.text : "") || "").trim();
    const lowerMsg = msgBody.toLowerCase();
    const isInteractive = message.type === "interactive" || message.type === "button";

    logInfo(`[ConversationEngine] Processing inbound message from ${userNumber}. Type: ${message.type}`, { correlationId });

    // 1. Fetch or create Lead
    let lead = await Lead.findOne({ phone: userNumber });
    let isNewLead = false;
    if (!lead) {
      logInfo(`[ConversationEngine] Ingesting new Lead for number ${userNumber}`);
      try {
        lead = await Lead.findOneAndUpdate(
          { phone: userNumber },
          {
            $setOnInsert: {
              leadId: `LD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
              name: userName || "Customer",
              source: "WhatsApp",
              status: "NEW",
              leadSource: { platform: "WHATSAPP", campaign: "DEFAULT", medium: "ORGANIC" }
            }
          },
          { upsert: true, new: true }
        );
      } catch (err) {
        // Fallback in case of duplicate key race condition
        lead = await Lead.findOne({ phone: userNumber });
      }
    }

    // Trigger welcome template if not sent yet
    if (lead && !lead.templateSent) {
      isNewLead = true;
      logInfo(`[ConversationEngine] Triggering welcome template for new lead: ${lead.phone}`);
      lead.templateSent = true;
      await lead.save();

      eventBus.publish("lead.created", {
        leadId: lead.leadId,
        phone: lead.phone,
        lead,
        source: "WHATSAPP",
        correlationId,
        conversationStart: true,
        templateStage: STAGES.WELCOME,
        ignoreTemplateSentCheck: true
      });
    } else {
      // Update last active message time and log customer reply
      lead.lastMessageAt = new Date();
      lead.timeline.push({
        event: "CUSTOMER_REPLIED",
        timestamp: new Date(),
        performedBy: "CUSTOMER",
        metadata: { text: msgBody, type: message.type }
      });
    }

    // 2. Fetch or create active session and state
    const { session, state } = await getOrCreateSessionAndState(lead);

    // Update session message tracker
    session.lastMessageAt = new Date();
    await Promise.all([lead.save(), session.save()]);

    // 3. Handle Opt-outs & Resumes
    if (!isInteractive && ["stop", "unsubscribe", "optout", "opt out"].includes(lowerMsg)) {
      lead.status = "OPTED_OUT";
      lead.isPaused = true;
      lead.conversationState = "TIMED_OUT";
      session.status = "TIMED_OUT";
      session.endedAt = new Date();
      await Promise.all([lead.save(), session.save()]);

      await sendText(userNumber, "You have successfully opted out of messaging. Type 'START' to subscribe again. 🚪");
      return;
    }

    if (!isInteractive && ["start", "subscribe", "restart"].includes(lowerMsg)) {
      lead.status = "RESPONDED";
      lead.isPaused = false;
      lead.conversationState = "ACTIVE";
      await lead.save();

      // Trigger main menu
      await renderFlow(userNumber, "MAIN_MENU", lead, state);
      return;
    }

    // 4. Human Takeover Check
    if (lead.isPaused) {
      if (isInteractive) {
        logInfo(`[ConversationEngine] Automation was paused for ${userNumber}, but user clicked an interactive button. Unpausing automation.`);
        lead.isPaused = false;
        await lead.save();
      } else {
        logInfo(`[ConversationEngine] Automation paused for ${userNumber} (Human takeover active). Skipping bot reply.`);
        return;
      }
    }

    // 5. Parse Interactive Click Replies
    if (isInteractive) {
      let selectionId = "";
      let selectionTitle = "";

      if (message.type === "interactive") {
        const selection = message.interactive;
        if (selection.type === "button_reply") {
          selectionId = selection.button_reply.id;
          selectionTitle = selection.button_reply.title;
        } else if (selection.type === "list_reply") {
          selectionId = selection.list_reply.id;
          selectionTitle = selection.list_reply.title;
        }
      } else if (message.type === "button") {
        selectionId = message.button?.payload || "";
        selectionTitle = message.button?.text || "";
      }

      logInfo(`[ConversationEngine] Received interactive click event: ${selectionId} ("${selectionTitle}")`);
      logMenuAction(lead._id, session._id, state.currentMenu, selectionId).catch(e => {});

      // --- Interactive Route Handler ---

      // Option A: Vehicle Categories List reply
      if (selectionId.startsWith("CAT_")) {
        await updateState(lead._id, { currentStage: STAGES.VEHICLE_MODEL });
        if (selectionId === "CAT_DEALER_OPP") {
          await renderFlow(userNumber, "DEALER_FLOW", lead, state);
        } else if (selectionId === "CAT_RECOMMEND_ME") {
          await renderFlow(userNumber, "RECOMMENDATION_WIZARD", lead, state);
        } else {
          // Normal category navigator loading list of models
          await renderVehicleListForCategory(userNumber, selectionId, lead, state);
        }
        return;
      }

      // Option B: Vehicle Model Select reply
      if (selectionId.startsWith("VEHICLE_SELECT_")) {
        await updateState(lead._id, { currentStage: STAGES.PRODUCT_DETAIL });
        const vehicleId = selectionId.replace("VEHICLE_SELECT_", "");
        await renderProductDetails(userNumber, vehicleId, lead, state);
        return;
      }

      // Option C: Recommendation Use Case list reply
      if (selectionId.startsWith("REC_")) {
        if (selectionId === "REC_DEALER") {
          await renderFlow(userNumber, "DEALER_FLOW", lead, state);
          return;
        }

        // Deterministic matching followed by AI engine context description
        const matchedProducts = await getRecommendedProducts(selectionId);
        const productListString = matchedProducts.map(p => `- ${p.productName} (${p.category}) [ID: ${p.id}]`).join("\n");
        
        logInfo(`[ConversationEngine] Deterministic recommendation generated for ${selectionId}: ${productListString}`);

        // Update state
        await updateState(lead._id, {
          currentStage: STAGES.VEHICLE_MODEL,
          currentMenu: "RECOMMEND_RESULT",
          context: { ...state.context, recommendedIds: matchedProducts.map(p => p.id) }
        });

        // Query AI model to explain why these models match
        const queryText = `Recommend vehicles for use-case: ${selectionTitle}. Matched models in DB:\n${productListString}`;
        const aiExplainReply = await aiEngine(queryText, lead, correlationId);
        
        await sendText(userNumber, aiExplainReply);
        
        // Return to main menu buttons or offer human assistance
        const menuButtons = [
          { id: "EXPLORE_VEHICLES", title: "🚗 Explore Vehicles" },
          { id: "TALK_TO_SALES", title: "📞 Talk to Sales" }
        ];
        await sendInteractiveButtons(
          userNumber, 
          "Would you like to explore these vehicles in detail or connect with our sales team?", 
          menuButtons, 
          "Recommendation Results", 
          "RoadAxe EV Assistant"
        );
        return;
      }

      // Option D: Product details interactive CTAs
      if (selectionId.startsWith("DETAIL_BROCHURE_")) {
        const vehicleId = selectionId.replace("DETAIL_BROCHURE_", "");
        await sendProductBrochure(userNumber, vehicleId, lead, session, correlationId);
        return;
      }

      if (selectionId.startsWith("DETAIL_PRICE_")) {
        const vehicleId = selectionId.replace("DETAIL_PRICE_", "");
        await sendProductPrice(userNumber, vehicleId, lead, session, correlationId);
        return;
      }

      if (selectionId.startsWith("DETAIL_ASK_")) {
        const vehicleId = selectionId.replace("DETAIL_ASK_", "");
        await updateState(lead._id, {
          selectedVehicle: vehicleId,
          currentStage: STAGES.AI_QUESTIONS
        });
        await sendText(userNumber, `Great! What questions do you have about the *${vehicleId}*? You can type them now. (e.g., "What is the warranty?", "What is the battery range?", or "Can I charge at home?")`);
        return;
      }

      // Option E: Flow options
      if (selectionId === "MENU_EXPLORE" || selectionId === "EXPLORE_VEHICLES" || selectionId === "Explore Vehicles") {
        await updateState(lead._id, { currentStage: STAGES.VEHICLE_CATEGORY });
        await renderFlow(userNumber, "VEHICLE_CATEGORY", lead, state);
        return;
      }

      if (selectionId === "MENU_CATALOG" || selectionId === "DOWNLOAD_CATALOGUE" || selectionId === "Get Catalogue") {
        await updateState(lead._id, { currentStage: STAGES.MAIN_MENU });
        await sendCatalog(userNumber, "BOT", lead._id, session._id, correlationId);
        return;
      }

      // EV Expert Support Menu
      if (selectionId === "MENU_EXPERT" || selectionId === "TALK_TO_SALES" || selectionId === "Talk to EV Expert") {
        const expertButtons = [
          { id: "EXPERT_ASK", title: "💬 Ask Questions" },
          { id: "EXPERT_HANDOVER", title: "📞 Talk to Human" },
          { id: "MAIN_MENU", title: "🏠 Main Menu" }
        ];
        await sendInteractiveButtons(
          userNumber,
          `Our EV Expert can help you with:\n\n• Vehicle Recommendations\n• Subsidies & Tax Benefits\n• Charging & Battery Specs\n• ROI & Fleet Planning\n• Dealer Opportunities\n\nHow would you like to proceed?`,
          expertButtons,
          "EV Expert Support",
          "RoadAxe EV Assistant"
        );
        return;
      }

      if (selectionId === "EXPERT_ASK") {
        await updateState(lead._id, { currentStage: STAGES.AI_QUESTIONS });
        await sendText(userNumber, "Great! Ask me anything about our electric vehicles, charging, subsidies, or running costs. ⚡");
        return;
      }

      if (selectionId === "EXPERT_HANDOVER" || selectionId === "DEALER_APPLY" || selectionId === "DEALER_CALL_REQ") {
        await triggerExecutiveHandover(userNumber, lead, session, `Customer requested human handover: ${selectionId}`, correlationId);
        return;
      }

      if (selectionId === "DEALER_BROCHURE") {
        await sendDocumentMessage(
          userNumber,
          "dealer_brochure_media_id_placeholder",
          "RoadAxe_Dealer_Brochure.pdf",
          "Here is our dealership program brochure! 📄 Learn about investment packages, ROI timeline, and business tools support.",
          "BOT",
          lead._id,
          session._id,
          correlationId
        );
        return;
      }

      // Dealership program tiers list click
      if (selectionId.startsWith("DEAL_")) {
        const tierName = selectionId.replace("DEAL_", "").replace("_", " ");
        let investment = "₹5 Lakh - ₹50 Lakh";
        if (selectionId === "DEAL_SUB_DEALER") investment = "₹5 Lakh - ₹10 Lakh";
        if (selectionId === "DEAL_DEALER") investment = "₹10 Lakh - ₹20 Lakh";
        if (selectionId === "DEAL_DISTRIBUTOR") investment = "₹20 Lakh - ₹50 Lakh";

        const dealerCtaButtons = [
          { id: "DEALER_CALL_REQ", title: "📞 Request Dealer Call" },
          { id: "DEALER_BROCHURE", title: "📄 Dealer Brochure" },
          { id: "MAIN_MENU", title: "🏠 Main Menu" }
        ];

        await sendInteractiveButtons(
          userNumber,
          `*Become a RoadAXE Partner — ${tierName}*\n\nInvestment: Starts from ${investment}.\n\n*Benefits:*\n✓ Exclusive 15km territory radius\n✓ CRM Software & AI tools\n✓ Online & Offline marketing support\n✓ Free training & sales scripts\n✓ Qualified buyer leads routed to you\n✓ Weekly business strategy meetings`,
          dealerCtaButtons,
          "Partnership Options",
          "RoadAxe Dealer Program"
        );
        return;
      }

      if (selectionId === "PRICING_FINANCE") {
        await renderFlow(userNumber, "PRICING_FINANCE_MENU", lead, state);
        return;
      }

      if (selectionId === "BECOME_DEALER") {
        await renderFlow(userNumber, "DEALER_FLOW", lead, state);
        return;
      }

      // Check fallback flow options from DB
      const targetFlow = await ConversationFlow.findOne({ flowId: selectionId, active: true });
      if (targetFlow) {
        await renderFlow(userNumber, selectionId, lead, state);
        return;
      }
    }

    // Intercept numeric choices for main menu options (1-3)
    if (!isInteractive) {
      const cleanInput = msgBody.trim().replace(/[\.\s]/g, "");
      let numChoice = "";
      if (cleanInput === "1" || cleanInput.includes("1️⃣")) numChoice = "1";
      else if (cleanInput === "2" || cleanInput.includes("2️⃣")) numChoice = "2";
      else if (cleanInput === "3" || cleanInput.includes("3️⃣")) numChoice = "3";

      if (numChoice) {
        logInfo(`[ConversationEngine] Processing numeric choice: ${numChoice} for ${userNumber}`);
        if (numChoice === "1") {
          await updateState(lead._id, { currentStage: STAGES.VEHICLE_CATEGORY });
          await renderFlow(userNumber, "VEHICLE_CATEGORY", lead, state);
          return;
        } else if (numChoice === "2") {
          const expertButtons = [
            { id: "EXPERT_ASK", title: "💬 Ask Questions" },
            { id: "EXPERT_HANDOVER", title: "📞 Talk to Human" },
            { id: "MAIN_MENU", title: "🏠 Main Menu" }
          ];
          await sendInteractiveButtons(
            userNumber,
            `Our EV Expert can help you with:\n\n• Vehicle Recommendations\n• Subsidies & Tax Benefits\n• Charging & Battery Specs\n• ROI & Fleet Planning\n\nHow would you like to proceed?`,
            expertButtons,
            "EV Expert Support",
            "RoadAxe EV Assistant"
          );
          return;
        } else if (numChoice === "3") {
          await updateState(lead._id, { currentStage: STAGES.MAIN_MENU });
          await sendCatalog(userNumber, "BOT", lead._id, session._id, correlationId);
          return;
        }
      }
    }

    // 6. Handle Free Text Input (Heuristics + Intent routing + Policy)
    // A. Evaluate safety/off-topic policies FIRST
    const policyResult = evaluatePolicy(msgBody);
    if (!policyResult.allowed) {
      await sendText(userNumber, policyResult.fallbackResponse);
      return;
    }

    const { intent, confidence } = routeIntent(msgBody);
    logInfo(`[ConversationEngine] Resolved intent: ${intent} with confidence ${confidence}`);

    if (intent === "GREETING") {
      if (isNewLead) {
        logInfo("[ConversationEngine] New lead created, welcome template sent. Skipping redundant main menu render.");
        return;
      }
      await renderFlow(userNumber, "MAIN_MENU", lead, state);
      return;
    }

    if (intent === "HANDOVER") {
      await triggerExecutiveHandover(userNumber, lead, session, `Customer high-intent text: "${msgBody}"`, correlationId);
      return;
    }

    if (intent === "DISAMBIGUATE") {
      const confirmButtons = [
        { id: "TALK_TO_SALES", title: "Yes, connect executive" },
        { id: "MAIN_MENU", title: "No, keep exploring" }
      ];
      await sendInteractiveButtons(
        userNumber,
        "It sounds like you might be interested in speak to our sales team or dealership options. Would you like us to assign an executive to contact you?",
        confirmButtons,
        "Connect with Sales?",
        "RoadAxe EV Assistant"
      );
      return;
    }

    // B. Contextual injection (current selected vehicle)
    let aiTextWithContext = msgBody;
    if (state.selectedVehicle) {
      const product = await Product.findOne({ id: state.selectedVehicle });
      if (product) {
        // Prepend contextual information so AI knows which vehicle is selected
        aiTextWithContext = `[Context: Selected Vehicle is ${product.productName}. Description: ${product.description}. Top Speed: ${product.specs.topSpeed_kph}. Motor: ${product.specs.motorPower_W}W. Battery: ${product.specs.batteryVoltage_V}V ${product.specs.batteryCapacity_Ah}Ah.]\n\nQuestion: ${msgBody}`;
      }
    }

    logInfo(`[ConversationEngine] Forwarding query to AI Engine with context...`);
    const aiResponse = await aiEngine(aiTextWithContext, lead, correlationId);
    await sendText(userNumber, aiResponse);

  } catch (err) {
    logError("[ConversationEngine] Failed to process incoming message", err, { correlationId });
  }
}

/**
 * Execute executive assignment and notification.
 */
async function triggerExecutiveHandover(to, lead, session, reason, correlationId = "") {
  logInfo(`[ConversationEngine] Initiating human handover for ${lead.phone}. Reason: ${reason}`);

  // Set session outcome
  session.status = "HANDOVER";
  session.outcome = reason;
  session.endedAt = new Date();
  await session.save();

  // Assign executive
  const exec = await assignExecutiveToLead(lead);
  
  // Pause automated flow
  lead.isPaused = true;
  lead.status = "INTERESTED";
  
  if (exec) {
    lead.assignedExecutive = exec._id;
    lead.timeline.push({
      event: "EXECUTIVE_ASSIGNED_HANDOVER",
      timestamp: new Date(),
      performedBy: "SYSTEM",
      metadata: { executiveName: exec.name, reason }
    });
    await lead.save();

    await sendText(to, `📞 *Request Received.*\n\nOur EV Sales Consultant *${exec.name}* has been assigned to assist you and will call you shortly on this number. Thank you!`);
    
    // Publish events for Google sheets, timeline and CRM dashboards
    eventBus.publish("lead.updated", { leadId: lead.leadId, phone: lead.phone, lead, correlationId });
    eventBus.publish("lead.assigned", {
      leadId: lead.leadId,
      executiveId: exec._id,
      executiveName: exec.name,
      executivePhone: exec.phone,
      correlationId
    });
  } else {
    lead.timeline.push({
      event: "HANDOVER_QUEUED_NO_EXEC",
      timestamp: new Date(),
      performedBy: "SYSTEM",
      metadata: { reason }
    });
    await lead.save();
    
    await sendText(to, "📞 *Request Received.* Our sales representative will review your request and contact you shortly. Thank you!");
    eventBus.publish("lead.updated", { leadId: lead.leadId, phone: lead.phone, lead, correlationId });
  }
}

module.exports = {
  handleInboundMessage,
  triggerExecutiveHandover
};

// Subscribe to lead.created to run the welcome template orchestration flow
eventBus.subscribe("lead.created", async ({ lead, leadId, phone, source, correlationId, conversationStart, templateStage, ignoreTemplateSentCheck }) => {
  try {
    logInfo(`[ConversationEngine] Received lead.created event for lead ${leadId} (${source})`, { correlationId });

    if (conversationStart !== true) {
      logInfo(`[ConversationEngine] Event does not require conversation start. Skipping.`, { correlationId });
      return;
    }

    // Refresh lead from DB
    const currentLead = await Lead.findOne({ leadId });
    if (!currentLead) {
      logInfo(`[ConversationEngine] Lead ${leadId} not found in DB`, { correlationId });
      return;
    }

    if (currentLead.templateSent && !ignoreTemplateSentCheck) {
      logInfo(`[ConversationEngine] Welcome template already sent/queued for lead ${leadId}. Skipping.`, { correlationId });
      return;
    }

    const stage = templateStage || STAGES.WELCOME;
    const lang = (currentLead.metadata && currentLead.metadata.language) || "en";

    // 1. Resolve template
    const { resolveTemplate } = require("../templateResolver");
    const platform = source || currentLead.leadSource?.platform || "DEFAULT";
    const campaign = currentLead.leadSource?.campaign || "DEFAULT";
    
    const template = await resolveTemplate(
      platform,
      campaign,
      stage,
      lang
    );

    if (!template) {
      logInfo(`[ConversationEngine] No template resolved for platform ${platform}, stage ${stage}`, { correlationId });
      return;
    }

    logInfo(`[ConversationEngine] Template Selected: ${template.template}`, { correlationId });

    // Append WELCOME_TEMPLATE_SELECTED event
    currentLead.timeline.push({
      event: "WELCOME_TEMPLATE_SELECTED",
      timestamp: new Date(),
      performedBy: "SYSTEM",
      metadata: { templateName: template.template }
    });
    await currentLead.save();

    // 2. Ensure session and state exists
    const { getOrCreateSessionAndState } = require("./ConversationStateManager");
    const { session } = await getOrCreateSessionAndState(currentLead);

    // 3. Resolve variables
    const { resolveVariables } = require("../templateResolver");
    const parameters = await resolveVariables(template.variables, currentLead);

    // 4. Construct ConversationAction
    const ConversationAction = require("./ConversationAction");
    const action = ConversationAction.template(
      currentLead.phone,
      template.template,
      template.language,
      parameters,
      currentLead._id,
      session._id,
      correlationId,
      { templateStage: STAGES.WELCOME }
    );

    // 5. Enqueue to queue
    const { addJob } = require("../queue");
    logInfo(`[ConversationEngine] Queueing welcome template "${template.template}" for ${currentLead.phone}`, { correlationId });
    await addJob(action.queue, action.jobName, action.payload);

    // 6. Update lead templateSent and timeline
    currentLead.templateSent = true;
    currentLead.timeline.push({
      event: "WELCOME_TEMPLATE_QUEUED",
      timestamp: new Date(),
      performedBy: "SYSTEM",
      metadata: { templateName: template.template }
    });
    await currentLead.save();

  } catch (err) {
    logError("[ConversationEngine] Failed to process lead.created event", err, { correlationId });
  }
});
