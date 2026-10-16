// test_v2_conversational.js
require("dotenv").config();
const assert = require("assert");
const crypto = require("crypto");
const mongoose = require("mongoose");
const axios = require("axios");

// Configure test environment ports and credentials
process.env.PORT = "3007";
process.env.ADMIN_USER = "admin";
process.env.ADMIN_PASS = "admin12345!";
process.env.VERIFY_TOKEN = "verify_token_123";
process.env.INDIAMART_SECRET = "indiamart_secret_123";
process.env.APP_SECRET = "app_secret_123";
process.env.GEMINI_API_KEY = "mock_gemini_key";

if (!process.env.MONGO_URI) {
  process.env.MONGO_URI = "mongodb://127.0.0.1:27017/roadxbot_v2_conversational_test";
}

let totalAssertions = 0;
let passedAssertions = 0;

function check(val, msg) {
  totalAssertions++;
  try {
    assert.ok(val, msg);
    passedAssertions++;
    console.log(`  ✅ [Assert] ${msg}`);
  } catch (err) {
    console.error(`  ❌ [Assert Failed] ${msg}`);
    throw err;
  }
}

function checkEqual(a, b, msg) {
  totalAssertions++;
  try {
    assert.strictEqual(a, b, msg);
    passedAssertions++;
    console.log(`  ✅ [Assert] ${msg}`);
  } catch (err) {
    console.error(`  ❌ [Assert Failed] ${msg} (Expected: ${b}, Got: ${a})`);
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
    
    let text = "Based on your interest, here is the answer from our EV knowledge base.";
    const promptPayload = JSON.stringify(data);
    
    // Simulate recommendation explanation
    if (promptPayload.toLowerCase().includes("food business")) {
      text = "We recommend the Roadx Grill Series (Grill, Grill Pro, Grill Pro Max) because they are designed as mobile kitchens with side hatches.";
    } else if (promptPayload.toLowerCase().includes("sarathi")) {
      text = "The warranty of the Roadx Sarathi Pro includes a German motor and controller, Eastman/Exide battery.";
    }
    
    return {
      data: {
        candidates: [{
          content: {
            parts: [{ text }]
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
const baseUrl = "http://localhost:3007";

function generateSignature(bodyString) {
  const hash = crypto
    .createHmac("sha256", process.env.APP_SECRET)
    .update(bodyString)
    .digest("hex");
  return `sha256=${hash}`;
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

async function run() {
  console.log("🎬 STARTING CONVERSATIONAL ENGINE INTEGRATION TESTING...");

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

  // 1. Establish DB Connection
  await mongoose.connect(process.env.MONGO_URI);
  console.log("🔌 Connected to test database.");

  const Lead = require("./models/Lead");
  const Executive = require("./models/Executive");
  const ConversationSession = require("./models/ConversationSession");
  const ConversationState = require("./models/ConversationState");
  const ConversationFlow = require("./models/ConversationFlow");
  const Product = require("./models/Product");

  console.log("🧹 Cleaning test database records...");
  await Lead.deleteMany({});
  await Executive.deleteMany({});
  await ConversationSession.deleteMany({});
  await ConversationState.deleteMany({});
  await ConversationFlow.deleteMany({});
  await Product.deleteMany({});

  // Seed default executive
  const testExec = new Executive({
    name: "Aman Sen",
    phone: "919999988888",
    active: true,
    specialization: ["LOADER", "FOOD", "PASSENGER"],
    currentLoad: 0
  });
  await testExec.save();

  // Load seeder configurations directly to populate Products and ConversationFlows
  console.log("🌱 Seeding test products and flows...");
  const { products, companyProfile } = require("./roadx_data");
  
  // Seed Products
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

  // Seed Conversation Flows
  const flowsToInsert = [
    {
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
    },
    {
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
    },
    {
      flowId: "RECOMMENDATION_WIZARD",
      version: 1,
      active: true,
      title: "Recommendation Wizard",
      type: "LIST",
      header: "Recommendation Wizard",
      body: "What will you use the vehicle for? Select your use-case below:",
      footer: "EV Recommendation Engine",
      options: [
        { id: "REC_PASSENGER", label: "Passenger Transport", nextFlow: "RECOMMEND_RESULT" },
        { id: "REC_CARGO", label: "Cargo & Logistics", nextFlow: "RECOMMEND_RESULT" },
        { id: "REC_FOOD", label: "Food Business", nextFlow: "RECOMMEND_RESULT" }
      ]
    }
  ];
  await ConversationFlow.insertMany(flowsToInsert);

  // Boot up server
  console.log("🚀 Starting express test server...");
  require("./index.js");
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const testPhone = "919988776655";

  // ----------------------------------------------------
  // Test 1: Inbound Greeting -> Session & Welcome Render
  // ----------------------------------------------------
  console.log("\n🧪 Test 1: Simulating greeting 'Hi'...");
  interceptedRequests.whatsapp.length = 0;
  await postTextWebhook(testPhone, "Hi");
  
  // Wait for queue worker execution
  await wait();

  const lead = await Lead.findOne({ phone: testPhone });
  check(lead !== null, "Lead must be created in DB");

  const session = await ConversationSession.findOne({ leadId: lead._id, status: "ACTIVE" });
  check(session !== null, "Active session must be created");

  const state = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(state.currentMenu, "MAIN_MENU", "Current state menu must be MAIN_MENU");
  checkEqual(interceptedRequests.whatsapp.length, 1, "Should send 1 WhatsApp message");
  check(JSON.stringify(interceptedRequests.whatsapp[0].data).includes("template") || JSON.stringify(interceptedRequests.whatsapp[0].data).includes("Welcome to RoadAxe"), "WhatsApp payload should contain greeting body or template");

  // ----------------------------------------------------
  // Test 2: Button Reply (Explore Vehicles)
  // ----------------------------------------------------
  console.log("\n🧪 Test 2: Tapping 'Explore Vehicles' button...");
  interceptedRequests.whatsapp.length = 0;
  await postInteractiveWebhook(testPhone, "button_reply", "EXPLORE_VEHICLES", "Explore Vehicles");
  
  await wait();

  const stateT2 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(stateT2.currentMenu, "VEHICLE_CATEGORY", "Should transition currentMenu state to VEHICLE_CATEGORY");
  checkEqual(interceptedRequests.whatsapp.length, 1, "Should transmit category List menu to customer");
  check(JSON.stringify(interceptedRequests.whatsapp[0].data).includes("list"), "Should transmit List payload");

  // ----------------------------------------------------
  // Test 3: List Select (Loader Vehicles)
  // ----------------------------------------------------
  console.log("\n🧪 Test 3: Selecting 'Loader Vehicles' category list row...");
  interceptedRequests.whatsapp.length = 0;
  await postInteractiveWebhook(testPhone, "list_reply", "CAT_LOADER_VEHICLES", "Loader Vehicles");

  await wait();

  const stateT3 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(stateT3.selectedCategory, "CAT_LOADER_VEHICLES", "Should save selectedCategory state");
  checkEqual(stateT3.currentMenu, "VEHICLES_CAT_LOADER_VEHICLES", "Should transition menu stage");
  checkEqual(interceptedRequests.whatsapp.length, 1, "Should send list containing loader models");
  check(JSON.stringify(interceptedRequests.whatsapp[0].data).includes("VEHICLE_SELECT_roadx-laplace-ultra"), "Should contain Laplace Ultra selection row");

  // ----------------------------------------------------
  // Test 4: Model Selection (Laplace Ultra)
  // ----------------------------------------------------
  console.log("\n🧪 Test 4: Selecting 'Laplace Ultra' model...");
  interceptedRequests.whatsapp.length = 0;
  await postInteractiveWebhook(testPhone, "list_reply", "VEHICLE_SELECT_roadx-laplace-ultra", "Roadx Laplace Ultra");

  await wait();

  const stateT4 = await ConversationState.findOne({ leadId: lead._id });
  checkEqual(stateT4.selectedVehicle, "roadx-laplace-ultra", "Should save selectedVehicle context");
  checkEqual(interceptedRequests.whatsapp.length, 1, "Should send product detail specs");
  check(JSON.stringify(interceptedRequests.whatsapp[0].data).includes("48V 135Ah"), "Should print specifications of Laplace Ultra");
  check(JSON.stringify(interceptedRequests.whatsapp[0].data).includes("DETAIL_ASK_roadx-laplace-ultra"), "Should attach Ask Questions CTA button");

  // ----------------------------------------------------
  // Test 5: Contextual AI Query ("What is its battery capacity?")
  // ----------------------------------------------------
  console.log("\n🧪 Test 5: Sending contextual question 'What is its battery capacity?'...");
  interceptedRequests.whatsapp.length = 0;
  interceptedRequests.gemini.length = 0;
  await postTextWebhook(testPhone, "What is its battery capacity?");

  await wait();

  checkEqual(interceptedRequests.gemini.length, 1, "Should call Gemini API");
  const geminiPayload = JSON.stringify(interceptedRequests.gemini[0].data);
  check(geminiPayload.includes("roadx-laplace-ultra"), "Gemini context prompt must inject selected vehicle specifications context");
  checkEqual(interceptedRequests.whatsapp.length, 1, "Should respond to user over WhatsApp");

  // ----------------------------------------------------
  // Test 6: Policy Engine Intercept (Competitor inquiry)
  // ----------------------------------------------------
  console.log("\n🧪 Test 6: Sending restricted competitor question 'What is Ola EV price?'...");
  interceptedRequests.whatsapp.length = 0;
  interceptedRequests.gemini.length = 0;
  await postTextWebhook(testPhone, "What is Ola EV price?");

  await wait();

  checkEqual(interceptedRequests.gemini.length, 0, "AI Engine must NOT be called for blocked competitor rules");
  checkEqual(interceptedRequests.whatsapp.length, 1, "Should send polite block response directly");
  check(JSON.stringify(interceptedRequests.whatsapp[0].data).includes("We can only provide specifications"), "Should match policy fallback message");

  // ----------------------------------------------------
  // Test 7: Recommendation Wizard (Food Business)
  // ----------------------------------------------------
  console.log("\n🧪 Test 7: Selecting recommendation use-case 'Food Business'...");
  interceptedRequests.whatsapp.length = 0;
  interceptedRequests.gemini.length = 0;
  await postInteractiveWebhook(testPhone, "list_reply", "REC_FOOD", "Food Business");

  await wait();

  checkEqual(interceptedRequests.gemini.length, 1, "Should invoke AI to describe matching models");
  const recPayload = JSON.stringify(interceptedRequests.gemini[0].data);
  check(recPayload.includes("roadx-grill"), "AI prompt should include matching Grill series models resolved deterministically");
  checkEqual(interceptedRequests.whatsapp.length, 2, "Should send AI explanation reply + action button options");

  // ----------------------------------------------------
  // Test 8: Handover Intent Detection
  // ----------------------------------------------------
  console.log("\n🧪 Test 8: Typing 'call me to purchase'...");
  interceptedRequests.whatsapp.length = 0;
  await postTextWebhook(testPhone, "call me to purchase");

  await wait();

  const finalLead = await Lead.findById(lead._id);
  checkEqual(finalLead.status, "INTERESTED", "Lead status must become INTERESTED");
  checkEqual(finalLead.isPaused, true, "Bot automation must be paused (human takeover active)");

  const finalSession = await ConversationSession.findOne({ leadId: lead._id, startedAt: session.startedAt });
  checkEqual(finalSession.status, "HANDOVER", "Session status must be updated to HANDOVER");

  checkEqual(interceptedRequests.whatsapp.length, 2, "Should send handover assignment notices (customer + executive)");
  const customerNotice = interceptedRequests.whatsapp.find(req => req.data.to === testPhone);
  check(customerNotice !== undefined, "Should send notification to customer");
  check(JSON.stringify(customerNotice.data).includes("Aman Sen"), "Customer notification must mention assigned executive name");

  // ----------------------------------------------------
  // Test 9: 24-hour Session Expiry Timeout Verification
  // ----------------------------------------------------
  console.log("\n🧪 Test 9: Verifying 24-hour session timeout reset...");
  
  // Unpause lead so they can interact again
  finalLead.isPaused = false;
  await finalLead.save();

  // Backdate active session to simulate inactivity
  const pastDate = new Date(Date.now() - 26 * 60 * 60 * 1000); // 26 hours ago
  await ConversationSession.updateOne(
    { _id: finalSession._id },
    { $set: { status: "ACTIVE", lastMessageAt: pastDate } }
  );

  interceptedRequests.whatsapp.length = 0;
  await postTextWebhook(testPhone, "Hi");

  await wait();

  const expiredSessionStatus = await ConversationSession.findById(finalSession._id);
  checkEqual(expiredSessionStatus.status, "TIMED_OUT", "Old session must transition to TIMED_OUT status");

  const newActiveSession = await ConversationSession.findOne({ leadId: lead._id, status: "ACTIVE" });
  check(newActiveSession !== null, "A new ACTIVE session must be created for the new day's conversation");
  checkEqual(newActiveSession._id.toString() !== finalSession._id.toString(), true, "New session must have distinct ID");

  console.log("\n=============================================");
  console.log(`🎉 TEST RUN COMPLETED SUCCESSFULLY!`);
  console.log(`Passed assertions: ${passedAssertions} / ${totalAssertions}`);
  console.log("=============================================");
  process.exit(0);
}

run().catch((err) => {
  console.error("💥 Integration tests failed:", err);
  process.exit(1);
});
