// test_v2_indiamart_conversation.js
require("dotenv").config();
const assert = require("assert");
const crypto = require("crypto");
const mongoose = require("mongoose");
const axios = require("axios");

// Configure test environment ports and credentials
process.env.PORT = "3008";
process.env.ADMIN_USER = "admin";
process.env.ADMIN_PASS = "admin12345!";
process.env.VERIFY_TOKEN = "verify_token_123";
process.env.INDIAMART_SECRET = "indiamart_secret_123";
process.env.APP_SECRET = "app_secret_123";
process.env.GEMINI_API_KEY = "mock_gemini_key";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/roadxbot_v2_indiamart_test";

let totalAssertions = 0;
let passedAssertions = 0;

function check(val, msg) {
  totalAssertions++;
  try {
    assert.ok(val, msg);
    passedAssertions++;
    console.log(`  ? [Assert] ${msg}`);
  } catch (err) {
    console.error(`  ? [Assert Failed] ${msg}`);
    throw err;
  }
}

function checkEqual(a, b, msg) {
  totalAssertions++;
  try {
    assert.strictEqual(a, b, msg);
    passedAssertions++;
    console.log(`  ? [Assert] ${msg}`);
  } catch (err) {
    console.error(`  ? [Assert Failed] ${msg} (Expected: ${b}, Got: ${a})`);
    throw err;
  }
}

// Mocks for outbound API requests
const interceptedRequests = {
  whatsapp: [],
  gemini: []
};

// Mock Axios calls
const originalPost = axios.post;
axios.post = async (url, data, config) => {
  if (url.includes("graph.facebook.com")) {
    interceptedRequests.whatsapp.push({ url, data, config });
    return { data: { messages: [{ id: `wamid_mock_${Date.now()}_${Math.floor(100+Math.random()*900)}` }] } };
  }
  if (url.includes("generativelanguage.googleapis.com")) {
    interceptedRequests.gemini.push({ url, data, config });
    return {
      data: {
        candidates: [{
          content: {
            parts: [{ text: "Mock response from Gemini API" }]
          }
        }]
      }
    };
  }
  if (url.includes("localhost") || url.includes("127.0.0.1")) {
    return originalPost(url, data, config);
  }
  return { data: { success: true } };
};

const wait = (ms = 3500) => new Promise(resolve => setTimeout(resolve, ms));
const baseUrl = "http://localhost:3008";

function generateSignature(bodyString) {
  const hash = crypto
    .createHmac("sha256", process.env.APP_SECRET)
    .update(bodyString)
    .digest("hex");
  return `sha256=${hash}`;
}

async function postIndiaMartWebhook(payload, secret) {
  const url = secret ? `${baseUrl}/indiamart-lead?secret=${secret}` : `${baseUrl}/indiamart-lead`;
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

async function postTextWebhook(phone, body) {
  const payload = {
    entry: [{
      changes: [{
        value: {
          messages: [{
            id: "wamid.wa_" + crypto.randomBytes(6).toString("hex"),
            from: phone,
            type: "text",
            text: { body }
          }],
          contacts: [{ profile: { name: "Simulated Tester" } }]
        }
      }]
    }]
  };
  const bodyStr = JSON.stringify(payload);
  await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": generateSignature(bodyStr)
    },
    body: bodyStr
  });
}

async function postInteractiveWebhook(phone, type, id, title) {
  const interactiveData = { type };
  if (type === "button_reply") {
    interactiveData.button_reply = { id, title };
  } else if (type === "list_reply") {
    interactiveData.list_reply = { id, title };
  }

  const payload = {
    entry: [{
      changes: [{
        value: {
          messages: [{
            id: "wamid.wa_" + crypto.randomBytes(6).toString("hex"),
            from: phone,
            type: "interactive",
            interactive: interactiveData
          }],
          contacts: [{ profile: { name: "Simulated Tester" } }]
        }
      }]
    }]
  };
  const bodyStr = JSON.stringify(payload);
  await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": generateSignature(bodyStr)
    },
    body: bodyStr
  });
}

async function postStatusWebhook(phone, messageId, status) {
  const payload = {
    entry: [{
      changes: [{
        value: {
          statuses: [{
            id: messageId,
            recipient_id: phone,
            status: status.toLowerCase(),
            timestamp: Math.floor(Date.now() / 1000).toString()
          }]
        }
      }]
    }]
  };
  const bodyStr = JSON.stringify(payload);
  await fetch(`${baseUrl}/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": generateSignature(bodyStr)
    },
    body: bodyStr
  });
}

async function run() {
  console.log("?? STARTING SPRINT 7.1 INDIAMART STATEFUL CONVERSATION PIPELINE TESTING...");

  const fs = require("fs");
  const path = require("path");
  try {
    const queueDbPath = path.join(__dirname, "queue_fallback_db.json");
    const lockDbPath = path.join(__dirname, "lock_fallback_db.json");
    if (fs.existsSync(queueDbPath)) fs.unlinkSync(queueDbPath);
    if (fs.existsSync(lockDbPath)) fs.unlinkSync(lockDbPath);
    console.log("?? Fallback queue files deleted.");
  } catch (e) {
    console.warn("Could not delete fallback queue files:", e.message);
  }

  // 1. DB Connection
  await mongoose.connect(process.env.MONGO_URI);
  console.log("?? Connected to test database.");

  const Lead = require("./models/Lead");
  const Executive = require("./models/Executive");
  const ConversationSession = require("./models/ConversationSession");
  const ConversationState = require("./models/ConversationState");
  const ConversationFlow = require("./models/ConversationFlow");
  const Product = require("./models/Product");
  const Template = require("./models/Template");
  const MessageLog = require("./models/MessageLog");

  console.log("?? Cleaning test database records...");
  await Lead.deleteMany({});
  await Executive.deleteMany({});
  await ConversationSession.deleteMany({});
  await ConversationState.deleteMany({});
  await ConversationFlow.deleteMany({});
  await Product.deleteMany({});
  await Template.deleteMany({});
  await MessageLog.deleteMany({});

  // Seed default executive
  const testExec = new Executive({
    name: "Aman Sen",
    phone: "919999988888",
    active: true,
    specialization: ["LOADER", "FOOD", "PASSENGER"],
    currentLoad: 0
  });
  await testExec.save();

  // Seed IndiaMART template
  await Template.create({
    source: "INDIAMART",
    campaign: "DEFAULT",
    stage: "WELCOME",
    whatsappTemplate: "roadaxe_indiamart_welcome",
    language: "en",
    variables: ["customerName", "executiveName"],
    active: true
  });

  // Seed Products and flows
  console.log("?? Seeding test products and flows...");
  const { products } = require("./roadx_data");
  const productsToInsert = products.map(p => ({
    id: p.id,
    brandLine: p.brandLine,
    productName: p.productName,
    category: p.category,
    tagline: p.tagline || "",
    description: p.description || "",
    specs: {
      topSpeed_kph: p.specs.topSpeed_kph,
      motorPower_W: p.specs.motorPower_W,
      batteryVoltage_V: p.specs.batteryVoltage_V,
      batteryType: p.specs.batteryType,
      batteryCapacity_Ah: p.specs.batteryCapacity_Ah
    },
    media: {
      images: [`https://roadaxe.in/${p.id}.jpg`],
      brochure: `https://roadaxe.in/${p.id}.pdf`,
      video: `https://roadaxe.in/${p.id}.mp4`
    }
  }));
  await Product.insertMany(productsToInsert);

  await ConversationFlow.create({
    flowId: "MAIN_MENU",
    version: 1,
    active: true,
    title: "Choose Option",
    type: "LIST",
    header: "Welcome to RoadAxe EV 🚗⚡",
    body: "How can we help you today?",
    footer: "RoadAxe EV Assistant",
    options: [
      { id: "EXPLORE_VEHICLES", label: "1️⃣ Explore Vehicles", description: "Browse electric delivery vans, buggies, food vans & passenger EVs", nextFlow: "VEHICLE_CATEGORY" },
      { id: "TALK_TO_SALES", label: "2️⃣ Talk to EV Expert", description: "Get guidance on models, battery, warranty & government subsidies" },
      { id: "DOWNLOAD_CATALOGUE", label: "3️⃣ Download Catalogue", description: "Get full product catalog PDF sent directly to your WhatsApp" }
    ]
  });

  await ConversationFlow.create({
    flowId: "VEHICLE_CATEGORY",
    version: 1,
    active: true,
    title: "Choose Category",
    type: "LIST",
    header: "Choose Vehicle Category",
    body: "Please select the category that best matches your requirement.",
    footer: "RoadAxe EV Catalog",
    options: [
      { id: "CAT_COMMERCIAL", label: "🚚 Commercial Vehicles", description: "e.g. Lyca, Lyca Pro, Laplace, Laplace Pro, Laplace Ultra", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_PASSENGER", label: "🚌 Passenger Vehicles", description: "e.g. Sarathi, Sarathi Pro, Pluto School Van", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_BUSINESS", label: "🍔 Business Solutions", description: "e.g. Grill, Grill Pro, Grill Pro Max Food Van, Vegload", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_INDUSTRIAL", label: "🏭 Industrial Vehicles", description: "e.g. Liftor Platform Truck (2T / 5T Heavy Load)", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_MUNICIPAL", label: "🏙️ Municipal Vehicles", description: "e.g. WasteMover E-Garbage Collection Van", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_LEISURE", label: "⛳ Leisure Vehicles", description: "e.g. Buggy 2-Seater, 4-Seater, 6-Seater, 8-Seater Golf Carts", nextFlow: "VEHICLE_LIST" }
    ]
  });

  console.log("?? Starting Express test server on port 3008...");
  require("./index.js");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const testPhone = "919999912345";
  const indiamartPayload = {
    RESPONSE: {
      SENDER_MOBILE: "+" + testPhone,
      SENDER_NAME: "IndiaMART User",
      QUERY_TIME: new Date().toISOString()
    }
  };

  // ----------------------------------------------------
  // Group 1: IndiaMART Webhook Authentication Verification
  // ----------------------------------------------------
  console.log("\n?? Group 1: Testing IndiaMART Webhook Auth...");

  const resNoSecret = await postIndiaMartWebhook(indiamartPayload, null);
  checkEqual(resNoSecret.status, 401, "Reject IndiaMART webhook without secret");

  const resWrongSecret = await postIndiaMartWebhook(indiamartPayload, "wrong_secret");
  checkEqual(resWrongSecret.status, 401, "Reject IndiaMART webhook with wrong secret");

  const resValid = await postIndiaMartWebhook(indiamartPayload, "indiamart_secret_123");
  checkEqual(resValid.status, 200, "Accept IndiaMART webhook with valid secret");

  // Wait for queue thread execution
  await wait();

  // ----------------------------------------------------
  // Group 2: Lead Ingestion & Event Dispatch
  // ----------------------------------------------------
  console.log("\n?? Group 2: Verifying Lead Ingestion & Event dispatch...");
  const lead = await Lead.findOne({ phone: testPhone });
  check(lead !== null, "IndiaMART lead must be created in DB");
  checkEqual(lead.leadSource.platform, "INDIAMART", "Platform source must be INDIAMART");
  checkEqual(lead.source, "IndiaMART", "Source attribute must be set to IndiaMART");

  // ----------------------------------------------------
  // Group 3: Conversation Session & State Initialization
  // ----------------------------------------------------
  console.log("\n?? Group 3: Verifying Conversation Session & State Initialization...");
  const session = await ConversationSession.findOne({ leadId: lead._id, status: "ACTIVE" });
  check(session !== null, "Active session must be created");

  const state = await ConversationState.findOne({ leadId: lead._id });
  check(state !== null, "State document must exist");
  checkEqual(state.currentStage, "WELCOME", "State stage must be WELCOME");
  checkEqual(state.currentMenu, "MAIN_MENU", "State menu must be MAIN_MENU");
  checkEqual(state.waitingFor, "MENU_SELECTION", "State waitingFor must be MENU_SELECTION");

  const timelineEvents = lead.timeline.map(t => t.event);
  check(timelineEvents.includes("CONVERSATION_STARTED"), "Timeline must contain CONVERSATION_STARTED");

  // ----------------------------------------------------
  // Group 4: Template Resolution & Queueing
  // ----------------------------------------------------
  console.log("\n?? Group 4: Verifying Template Resolution & Action Queueing...");
  check(timelineEvents.includes("WELCOME_TEMPLATE_SELECTED"), "Timeline must contain WELCOME_TEMPLATE_SELECTED");
  check(timelineEvents.includes("WELCOME_TEMPLATE_QUEUED"), "Timeline must contain WELCOME_TEMPLATE_QUEUED");
  check(timelineEvents.includes("WELCOME_TEMPLATE_SENT"), "Timeline must contain WELCOME_TEMPLATE_SENT");

  const customerMessages = interceptedRequests.whatsapp.filter(req => req.data.to === testPhone);
  checkEqual(customerMessages.length, 1, "Should queue and send exactly 1 welcome WhatsApp message to the customer");
  const whatsappPayload = customerMessages[0].data;
  checkEqual(whatsappPayload.template.name, "roadaxe_indiamart_welcome", "Selected template name must be roadaxe_indiamart_welcome");
  checkEqual(whatsappPayload.template.components[0].parameters[0].text, "IndiaMART User", "Variable 1 must be customer name");
  checkEqual(whatsappPayload.template.components[0].parameters[1].text, "Aman Sen", "Variable 2 must be executive name");

  // ----------------------------------------------------
  // Group 5: Delivery & Read Status Callback Lifecycle
  // ----------------------------------------------------
  console.log("\n🧪 Group 5: Verifying Delivery & Read callbacks lifecycle...");
  const messageId = customerMessages[0].data.messageId || "wamid_mock_test";
  
  // Find MessageLog item to match status update
  const msgLog = await MessageLog.findOne({ phone: testPhone });
  check(msgLog !== null, "MessageLog must be logged");
  const msgId = msgLog.messageId;

  // Post DELIVERED status webhook
  await postStatusWebhook(testPhone, msgId, "DELIVERED");
  await wait();

  const leadDelivered = await Lead.findOne({ phone: testPhone });
  const timelineDelivered = leadDelivered.timeline.map(t => t.event);
  check(timelineDelivered.includes("WELCOME_TEMPLATE_DELIVERED"), "Timeline must contain WELCOME_TEMPLATE_DELIVERED");

  // Post READ status webhook
  await postStatusWebhook(testPhone, msgId, "READ");
  await wait();

  const leadRead = await Lead.findOne({ phone: testPhone });
  const timelineRead = leadRead.timeline.map(t => t.event);
  check(timelineRead.includes("WELCOME_TEMPLATE_READ"), "Timeline must contain WELCOME_TEMPLATE_READ");

  // ----------------------------------------------------
  // Group 6: Manual WhatsApp Reply (Resume Conversation)
  // ----------------------------------------------------
  console.log("\n🧪 Group 6: Verifying main menu UI generation and manual reply...");
  
  // Directly test sendMainMenu() payload generation
  interceptedRequests.whatsapp.length = 0;
  const { sendMainMenu } = require("./services/whatsapp");
  await sendMainMenu(testPhone, "BOT", lead._id, session._id, "TRACER-MENU");
  await wait(500);

  const menuRequest = interceptedRequests.whatsapp.find(req => req.data.type === "interactive" && req.data.interactive?.type === "list");
  check(menuRequest !== undefined, "Should dispatch main menu interactive list");
  const listRowsPayload = menuRequest.data.interactive.action.sections[0].rows;
  checkEqual(listRowsPayload.length, 3, "Interactive list payload must contain 3 options");
  checkEqual(listRowsPayload[0].id, "EXPLORE_VEHICLES", "First row ID must be EXPLORE_VEHICLES");
  checkEqual(listRowsPayload[1].id, "TALK_TO_SALES", "Second row ID must be TALK_TO_SALES");
  checkEqual(listRowsPayload[2].id, "DOWNLOAD_CATALOGUE", "Third row ID must be DOWNLOAD_CATALOGUE");

  // Clear requests and simulate interactive click webhook
  interceptedRequests.whatsapp.length = 0;
  await postInteractiveWebhook(testPhone, "button_reply", "MENU_EXPLORE", "Explore Vehicles");
  await wait();

  const sessionResume = await ConversationSession.findOne({ leadId: lead._id });
  checkEqual(sessionResume.status, "ACTIVE", "Conversation session remains ACTIVE");

  const leadResumed = await Lead.findOne({ phone: testPhone });
  const timelineResumed = leadResumed.timeline.map(t => t.event);
  check(timelineResumed.includes("CUSTOMER_REPLIED"), "Timeline must contain CUSTOMER_REPLIED");

  // Retrieve ConversationState stage and assert transition to VEHICLE_CATEGORY
  const resumedState = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(resumedState.currentStage, "VEHICLE_CATEGORY", "Tapping Explore Vehicles must transition ConversationState stage to VEHICLE_CATEGORY");

  // Verify the generated category list interactive payload
  const listRequest = interceptedRequests.whatsapp.find(req => req.data.type === "interactive" && req.data.interactive?.type === "list");
  check(listRequest !== undefined, "Should send the category list interactive document");

  // ----------------------------------------------------
  // Group 7: Duplicate IndiaMART Ingestion Protection
  // ----------------------------------------------------
  console.log("\n?? Group 7: Submitting duplicate IndiaMART enquiry...");
  const beforeDuplicateOutboundCount = interceptedRequests.whatsapp.length;

  const resDuplicate = await postIndiaMartWebhook(indiamartPayload, "indiamart_secret_123");
  checkEqual(resDuplicate.status, 200, "Accept duplicate IndiaMART webhook successfully");
  await wait();

  const leadDuplicate = await Lead.findOne({ phone: testPhone });
  const timelineDuplicate = leadDuplicate.timeline.map(t => t.event);
  check(timelineDuplicate.includes("LEAD_DUPLICATE_INGESTED"), "Timeline must contain LEAD_DUPLICATE_INGESTED");

  checkEqual(interceptedRequests.whatsapp.length, beforeDuplicateOutboundCount, "Should NOT queue or send new welcome template for duplicate enquiry");

  const sessionDuplicate = await ConversationSession.findOne({ leadId: lead._id });
  checkEqual(sessionDuplicate.status, "ACTIVE", "Active session must be maintained without recreation");

  // ----------------------------------------------------
  // Success report
  // ----------------------------------------------------
  console.log("\n=============================================");
  console.log("?? TEST RUN COMPLETED SUCCESSFULLY!");
  console.log(`Passed assertions: ${passedAssertions} / ${totalAssertions}`);
  console.log("=============================================");

  await mongoose.disconnect();
  process.exit(0);
}

run().catch(err => {
  console.error("?? Integration tests failed:", err);
  process.exit(1);
});
