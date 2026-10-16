require("dotenv").config();
process.env.PORT = "3008";
process.env.ADMIN_USER = "admin";
process.env.ADMIN_PASS = "admin12345!";
process.env.VERIFY_TOKEN = "verify_token_123";
process.env.INDIAMART_SECRET = "indiamart_secret_123";
process.env.APP_SECRET = "app_secret_123";
process.env.GEMINI_API_KEY = "mock_gemini_key";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/roadxbot_v2_funnel_test";

const mongoose = require("mongoose");
const crypto = require("crypto");

const baseUrl = "http://localhost:3008";
let passedAssertions = 0;
let totalAssertions = 0;

function check(cond, desc) {
  totalAssertions++;
  if (cond) {
    passedAssertions++;
    console.log(`  ✅ [Assert] ${desc}`);
  } else {
    console.error(`  ❌ [Assert Failed] ${desc}`);
    throw new Error(`Assertion failed: ${desc}`);
  }
}

function checkEqual(a, b, desc) {
  totalAssertions++;
  if (a === b) {
    passedAssertions++;
    console.log(`  ✅ [Assert] ${desc}`);
  } else {
    console.error(`  ❌ [Assert Failed] ${desc} (Expected: ${b}, Got: ${a})`);
    throw new Error(`Assertion failed: ${desc}`);
  }
}

async function wait(ms = 1000) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const interceptedRequests = {
  whatsapp: []
};

const axios = require("axios");

// Mock Axios calls
const originalPost = axios.post;
axios.post = async (url, data, config) => {
  if (url.includes("graph.facebook.com")) {
    const messageId = "wamid.wa_" + crypto.randomBytes(6).toString("hex");
    interceptedRequests.whatsapp.push({
      url,
      method: "POST",
      data,
      messageId
    });
    return {
      data: {
        messaging_product: "whatsapp",
        contacts: [{ input: data.to, wa_id: data.to }],
        messages: [{ id: messageId }]
      }
    };
  }
  if (url.includes("generativelanguage.googleapis.com") || url.includes("gemini")) {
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
  return originalPost(url, data, config);
};

async function postIndiaMartWebhook(payload, secret) {
  const bodyStr = JSON.stringify(payload);
  const secretParam = secret ? `?secret=${secret}` : "";
  return fetch(`${baseUrl}/indiamart-lead${secretParam}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: bodyStr
  });
}

function generateSignature(bodyStr) {
  return "sha256=" + crypto
    .createHmac("sha256", "app_secret_123")
    .update(bodyStr)
    .digest("hex");
}

async function postTemplateButtonWebhook(phone, payload, text) {
  const webhookBody = {
    entry: [{
      changes: [{
        value: {
          messages: [{
            id: "wamid.wa_" + crypto.randomBytes(6).toString("hex"),
            from: phone,
            type: "button",
            button: {
              payload,
              text
            }
          }],
          contacts: [{ profile: { name: "Simulated Tester" } }]
        }
      }]
    }]
  };
  const bodyStr = JSON.stringify(webhookBody);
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

async function run() {
  console.log("🧪 STARTING SPRINT 7.3 DEEP FUNNEL ROUTING INTEGRATION TESTS...");

  const fs = require("fs");
  const path = require("path");
  try {
    const queueDbPath = path.join(__dirname, "queue_fallback_db.json");
    const lockDbPath = path.join(__dirname, "lock_fallback_db.json");
    if (fs.existsSync(queueDbPath)) fs.unlinkSync(queueDbPath);
    if (fs.existsSync(lockDbPath)) fs.unlinkSync(lockDbPath);
    console.log("🧹 Fallback queue files deleted.");
  } catch (e) {
    console.warn("Could not delete fallback queue files:", e.message);
  }

  // 1. DB Connection
  await mongoose.connect(process.env.MONGO_URI);
  console.log("🔌 Connected to database.");

  const Lead = require("./models/Lead");
  const Executive = require("./models/Executive");
  const ConversationSession = require("./models/ConversationSession");
  const ConversationState = require("./models/ConversationState");
  const ConversationFlow = require("./models/ConversationFlow");
  const Product = require("./models/Product");
  const Template = require("./models/Template");
  const MessageLog = require("./models/MessageLog");
  const STAGES = require("./services/conversation/conversationStages");

  console.log("🧹 Cleaning test database records...");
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

  // Seed IndiaMART welcome template
  await Template.create({
    source: "INDIAMART",
    campaign: "DEFAULT",
    stage: "WELCOME",
    whatsappTemplate: "roadaxe_indiamart_welcome",
    language: "en",
    variables: ["customerName", "executiveName"],
    active: true
  });

  // Seed Product with Laplace specifications
  await Product.create({
    id: "roadx-laplace",
    brandLine: "Roadx Laplace",
    productName: "Roadx Laplace Pro Loader",
    category: "Loader EV",
    description: "High performance heavy loader EV for industrial transportation.",
    specs: {
      topSpeed_kph: "25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135
    },
    media: {
      images: ["https://roadaxe.in/laplace.jpg"],
      brochure: "https://roadaxe.in/laplace_brochure.pdf",
      video: "https://roadaxe.in/laplace_demo.mp4"
    },
    useCases: ["Cargo Logistics", "Heavy Load Deliveries"]
  });

  // Seed flow config nodes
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
      { id: "CAT_COMMERCIAL", label: "🚚 Commercial Vehicles", description: "Lyca, Lyca Pro, Laplace, Laplace Pro, Laplace Ultra", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_PASSENGER", label: "🚌 Passenger Vehicles", description: "Sarathi, Sarathi Pro, Pluto School Van", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_BUSINESS", label: "🍔 Business Solutions", description: "Grill, Grill Pro, Grill Pro Max Butterfly Food Van, Vegload", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_INDUSTRIAL", label: "🏭 Industrial Vehicles", description: "Liftor Platform Truck (2T / 5T Heavy Load)", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_MUNICIPAL", label: "🏙️ Municipal Vehicles", description: "WasteMover E-Garbage Collection Van", nextFlow: "VEHICLE_LIST" },
      { id: "CAT_LEISURE", label: "⛳ Leisure Vehicles", description: "Buggy 2-Seater, 4-Seater, 6-Seater, 8-Seater Golf Carts", nextFlow: "VEHICLE_LIST" }
    ]
  });

  console.log("🚀 Starting Express test server on port 3008...");
  require("./index.js");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const testPhone = "919999912345";
  const indiamartPayload = {
    RESPONSE: {
      SENDER_MOBILE: "+" + testPhone,
      SENDER_NAME: "Rahul Sharma",
      QUERY_TIME: new Date().toISOString()
    }
  };

  // ----------------------------------------------------
  // Group 1: Ingest IndiaMART Webhook -> Stage WELCOME
  // ----------------------------------------------------
  console.log("\n🧪 Group 1: Verifying webhook ingestion and session initialization...");
  const resValid = await postIndiaMartWebhook(indiamartPayload, "indiamart_secret_123");
  checkEqual(resValid.status, 200, "Accept IndiaMART webhook successfully");
  await wait();

  const lead = await Lead.findOne({ phone: testPhone });
  check(lead !== null, "Lead must be created in DB");

  const session = await ConversationSession.findOne({ leadId: lead._id, status: "ACTIVE" });
  check(session !== null, "Active session must be initialized");

  const state = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(state.currentStage, STAGES.WELCOME, "Initial stage must be WELCOME");
  checkEqual(state.currentMenu, STAGES.MAIN_MENU, "Initial menu must be MAIN_MENU");

  // Verify welcome template resolved and sent
  const customerMessages = interceptedRequests.whatsapp.filter(req => req.data.to === testPhone);
  checkEqual(customerMessages.length, 1, "Should dispatch exactly 1 welcome template");
  checkEqual(customerMessages[0].data.template.name, "roadaxe_indiamart_welcome", "Template name matches roadaxe_indiamart_welcome");

  // ----------------------------------------------------
  // Group 2: Click Explore Vehicles -> Stage VEHICLE_CATEGORY
  // ----------------------------------------------------
  console.log("\n🧪 Group 2: Clicking Explore Vehicles quick-reply button...");
  interceptedRequests.whatsapp.length = 0;
  // Post template button click webhook
  await postTemplateButtonWebhook(testPhone, "MENU_EXPLORE", "Explore Vehicles");
  await wait();

  const state2 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(state2.currentStage, STAGES.VEHICLE_CATEGORY, " Tapping Explore Vehicles transitions stage to VEHICLE_CATEGORY");

  // Verify categories list is sent to customer
  const catRequest = interceptedRequests.whatsapp.find(req => req.data.type === "interactive" && req.data.interactive?.type === "list");
  check(catRequest !== undefined, "Dispatched interactive category list to customer");

  // ----------------------------------------------------
  // Group 3: Select Category -> Stage VEHICLE_MODEL
  // ----------------------------------------------------
  console.log("\n🧪 Group 3: Selecting Commercial Vehicles Category...");
  interceptedRequests.whatsapp.length = 0;
  await postInteractiveWebhook(testPhone, "list_reply", "CAT_COMMERCIAL", "Commercial Vehicles");
  await wait();

  const state3 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(state3.currentStage, STAGES.VEHICLE_MODEL, " Selecting Category transitions stage to VEHICLE_MODEL");
  checkEqual(state3.selectedCategory, "COMMERCIAL", "Stored selectedCategory matches COMMERCIAL (without CAT_ prefix)");

  // Verify models list is sent to customer
  const modelRequest = interceptedRequests.whatsapp.find(req => req.data.type === "interactive" && req.data.interactive?.type === "list");
  check(modelRequest !== undefined, "Dispatched interactive models list to customer");

  // ----------------------------------------------------
  // Group 4: Select Model -> Stage PRODUCT_DETAIL
  // ----------------------------------------------------
  console.log("\n🧪 Group 4: Selecting roadx-laplace vehicle model...");
  interceptedRequests.whatsapp.length = 0;
  await postInteractiveWebhook(testPhone, "list_reply", "VEHICLE_SELECT_roadx-laplace", "Roadx Laplace");
  await wait();

  const state4 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(state4.currentStage, STAGES.PRODUCT_DETAIL, " Selecting Model transitions stage to PRODUCT_DETAIL");
  checkEqual(state4.selectedVehicle, "PRODUCT_LAPLACE", "Stored selectedVehicle matches stable ID PRODUCT_LAPLACE");

  // Verify specifications card and details buttons sent
  const specsRequest = interceptedRequests.whatsapp.find(req => req.data.type === "interactive" && req.data.interactive?.type === "button");
  check(specsRequest !== undefined, "Dispatched specification card buttons to customer");
  const buttonsPayload = specsRequest.data.interactive.action.buttons;
  checkEqual(buttonsPayload[0].reply.id, "DETAIL_BROCHURE_roadx-laplace", "Brochure button matches");
  checkEqual(buttonsPayload[1].reply.id, "DETAIL_PRICE_roadx-laplace", "Get Price button matches");
  checkEqual(buttonsPayload[2].reply.id, "DETAIL_ASK_roadx-laplace", "Ask Questions button matches");

  // ----------------------------------------------------
  // Group 5: Click Brochure -> Stage BROCHURE_SENT
  // ----------------------------------------------------
  console.log("\n🧪 Group 5: Tapping Download Brochure...");
  interceptedRequests.whatsapp.length = 0;
  await postInteractiveWebhook(testPhone, "button_reply", "DETAIL_BROCHURE_roadx-laplace", "📄 Brochure");
  await wait();

  const state5 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(state5.currentStage, STAGES.BROCHURE_SENT, " Tapping Brochure transitions stage to BROCHURE_SENT");

  // Verify brochure document queued
  const docRequest = interceptedRequests.whatsapp.find(req => req.data.type === "document");
  check(docRequest !== undefined, "Dispatched brochure PDF document to customer");
  checkEqual(docRequest.data.document.filename, "Roadx_Laplace_Brochure.pdf", "Correct brochure PDF filename");

  // Verify brochure timeline logged
  const leadRes = await Lead.findById(lead._id);
  const timelineEvents = leadRes.timeline.map(t => t.event);
  check(timelineEvents.includes("BROCHURE_SENT"), "Lead timeline contains BROCHURE_SENT event");

  // ----------------------------------------------------
  // Group 6: Click Ask Questions -> Stage AI_QUESTIONS & Context integrity check
  // ----------------------------------------------------
  console.log("\n🧪 Group 6: Tapping Ask Questions...");
  await postInteractiveWebhook(testPhone, "button_reply", "DETAIL_ASK_roadx-laplace", "💬 Ask Questions");
  await wait();

  const state6 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(state6.currentStage, STAGES.AI_QUESTIONS, " Tapping Ask Questions transitions stage to AI_QUESTIONS");

  // Verify Context integrity using AIContextBuilder directly
  console.log("  🔍 Running Context Integrity checks...");
  const { buildAIContext } = require("./services/conversation/AIContextBuilder");
  const aiContext = await buildAIContext(state6.selectedVehicle);
  check(aiContext.includes("Roadx Laplace Pro Loader"), "Context includes product name");
  check(aiContext.includes("Loader EV"), "Context includes product category");
  check(aiContext.includes("60V 135Ah Lead Acid"), "Context includes product battery specs");
  check(aiContext.includes("https://roadaxe.in/laplace_brochure.pdf"), "Context includes brochure url");

  // ----------------------------------------------------
  // Group 7: Send customer question -> AI response
  // ----------------------------------------------------
  console.log("\n🧪 Group 7: Submitting customer query to Gemini...");
  interceptedRequests.whatsapp.length = 0;
  await postTextWebhook(testPhone, "What is its battery capacity?");
  await wait();

  const aiReply = interceptedRequests.whatsapp.find(req => req.data.type === "text" && req.data.text?.body);
  check(aiReply !== undefined, "Dispatched AI text reply to customer");
  console.log(`  💬 AI Response: "${aiReply.data.text.body}"`);

  // ----------------------------------------------------
  // Group 8: Tapping price quote -> HUMAN_HANDOVER
  // ----------------------------------------------------
  console.log("\n🧪 Group 8: Requesting price quote...");
  await postInteractiveWebhook(testPhone, "button_reply", "DETAIL_PRICE_roadx-laplace", "💰 Get Price");
  await wait();

  const finalSession = await ConversationSession.findOne({ leadId: lead._id });
  checkEqual(finalSession.status, "HANDOVER", "Tapping Price transitions session to HANDOVER");

  // ----------------------------------------------------
  // Success report
  // ----------------------------------------------------
  console.log("\n=============================================");
  console.log("🎉 DEEP FUNNEL ROUTING TEST RUN COMPLETED SUCCESSFULLY!");
  console.log(`Passed assertions: ${passedAssertions} / ${totalAssertions}`);
  console.log("=============================================");

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("❌ Test suite execution failed:", err);
  process.exit(1);
});
