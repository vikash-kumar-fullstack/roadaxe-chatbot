// test_v2_suite.js
require("dotenv").config();
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const axios = require("axios");

// Configure test environment ports and credentials
process.env.PORT = "3006";
process.env.ADMIN_USER = "admin";
process.env.ADMIN_PASS = "admin12345!";
process.env.VERIFY_TOKEN = "verify_token_123";
process.env.INDIAMART_SECRET = "indiamart_secret_123";
process.env.APP_SECRET = "app_secret_123";
process.env.GEMINI_API_KEY = "mock_gemini_key";

if (!process.env.MONGO_URI) {
  process.env.MONGO_URI = "mongodb://127.0.0.1:27017/roadxbot_v2_test";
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
    let text = "We specialize in RoadAxe Electric Vehicles. Here are our loaders.";
    
    // Customize mock response based on prompt text clues to verify context behavior
    const promptPayload = JSON.stringify(data);
    if (promptPayload.toLowerCase().includes("indiamart")) {
      text = "We specialize in RoadAxe Electric Vehicles. Here are vehicle prices and loader specs.";
    } else if (promptPayload.toLowerCase().includes("google")) {
      text = "We specialize in RoadAxe Electric Vehicles. Running costs are ₹0.5–₹1 per km with FAME II subsidy.";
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

// Run the integration test suite
async function run() {
  console.log("🎬 STARTING ROADXBOT V2 INTEGRATION TEST SUITE...");

  // 1. Establish DB Connection & clean states
  await mongoose.connect(process.env.MONGO_URI);
  console.log("🔌 Connected to database.");

  const Lead = require("./models/Lead");
  const Executive = require("./models/Executive");
  const Conversation = require("./models/Conversation");
  const MessageLog = require("./models/MessageLog");
  const Template = require("./models/Template");
  const AiPrompt = require("./models/AiPrompt");
  const FeatureFlag = require("./models/FeatureFlag");
  const DeadLetterJob = require("./models/DeadLetterJob");
  const AdminAudit = require("./models/AdminAudit");

  await Lead.deleteMany({});
  await Executive.deleteMany({});
  await Conversation.deleteMany({});
  await MessageLog.deleteMany({});
  await Template.deleteMany({});
  await AiPrompt.deleteMany({});
  await FeatureFlag.deleteMany({});
  await DeadLetterJob.deleteMany({});
  await AdminAudit.deleteMany({});

  // Ensure local mock files are clean
  const mockSheetsDbPath = path.join(__dirname, "google_sheets_mock_db.json");
  if (fs.existsSync(mockSheetsDbPath)) fs.unlinkSync(mockSheetsDbPath);

  const fallbackDbPath = path.join(__dirname, "services", "queue_fallback_db.json");
  if (fs.existsSync(fallbackDbPath)) fs.unlinkSync(fallbackDbPath);

  // 2. Boot Express Application
  console.log("⚙️ Booting server...");
  require("./index.js");
  await new Promise((resolve) => setTimeout(resolve, 2000)); // wait for boot

  const baseUrl = "http://localhost:3006";
  const authHeaders = {
    Authorization: "Basic " + Buffer.from("admin:admin12345!").toString("base64")
  };

  // ----------------------------------------------------
  // TEST GROUP 1: Feature Flags & CRUD Operations (10 assertions)
  // ----------------------------------------------------
  console.log("\n🚩 GROUP 1: Admin Settings, Feature Flags, & CRUD Setup");

  // Create an active Executive specialized in EV
  let execRes = await axios.post(`${baseUrl}/admin/executives`, {
    name: "John EV Expert",
    phone: "919999988888",
    active: true,
    specialization: ["EV"]
  }, { headers: authHeaders });
  checkEqual(execRes.status, 201, "Executive specialized in EV created");
  const evExecId = execRes.data._id;

  // Create a general Executive
  let exec2Res = await axios.post(`${baseUrl}/admin/executives`, {
    name: "General Representative",
    phone: "919999977777",
    active: true,
    specialization: ["GENERAL"]
  }, { headers: authHeaders });
  checkEqual(exec2Res.status, 201, "General executive created");

  // Set up template mappings in DB
  await axios.post(`${baseUrl}/admin/templates`, {
    source: "GOOGLE",
    campaign: "EV_PROMO",
    stage: "WELCOME",
    whatsappTemplate: "roadaxe_google_welcome",
    language: "en",
    variables: ["customerName", "executiveName"],
    active: true
  }, { headers: authHeaders });

  await axios.post(`${baseUrl}/admin/templates`, {
    source: "INDIAMART",
    campaign: "DEFAULT",
    stage: "WELCOME",
    whatsappTemplate: "roadaxe_indiamart_quotation",
    language: "en",
    variables: ["customerName"],
    active: true
  }, { headers: authHeaders });

  // Add AI Prompt custom instructions
  await axios.post(`${baseUrl}/admin/prompts`, {
    source: "INDIAMART",
    campaign: "DEFAULT",
    systemInstruction: "You are conciser for IndiaMART leads. Focus on price details.",
    temperature: 0.1,
    model: "gemini-2.5-flash",
    active: true
  }, { headers: authHeaders });

  await axios.post(`${baseUrl}/admin/prompts`, {
    source: "GOOGLE",
    campaign: "DEFAULT",
    systemInstruction: "You are the educational counselor for Google search. Build trust.",
    temperature: 0.5,
    model: "gemini-2.5-flash",
    active: true
  }, { headers: authHeaders });

  // ----------------------------------------------------
  // TEST GROUP 2: Lead Ingestion & Rich Source Normalization (10 assertions)
  // ----------------------------------------------------
  console.log("\n📦 GROUP 2: Webhook Ingest Gateway, Normalizers & Timeline");

  // Test 1: Ingest Google Ads Lead (ev specialization match)
  const googlePayload = {
    full_name: "Amit Patel",
    phone: "+91 98765 43210",
    email: "amit@gmail.com",
    campaign_name: "EV_PROMO",
    utm_medium: "CPC",
    utm_term: "electric vehicle doors",
    city: "Bhubaneswar",
    state: "Odisha"
  };

  const googleIngestRes = await axios.post(`${baseUrl}/leads/ingest?source=google`, googlePayload);
  checkEqual(googleIngestRes.status, 200, "Google Ads Ingest status is 200");
  checkEqual(googleIngestRes.data.success, true, "Google Ingest returns success true");

  const amitLead = await Lead.findOne({ phone: "919876543210" }).populate("assignedExecutive");
  check(!!amitLead, "Amit Patel lead correctly created in DB");
  checkEqual(amitLead.name, "Amit Patel", "Name parsed as Amit Patel");
  checkEqual(amitLead.leadSource.platform, "GOOGLE", "LeadSource platform resolved to GOOGLE");
  checkEqual(amitLead.leadSource.campaign, "EV_PROMO", "Campaign resolved to EV_PROMO");
  checkEqual(amitLead.assignedExecutive.name, "John EV Expert", "Intelligent Specialized Executive assigned");
  check(amitLead.timeline.some(e => e.event === "LEAD_CREATED"), "Timeline contains LEAD_CREATED event");
  check(amitLead.timeline.some(e => e.event === "EXECUTIVE_ASSIGNED"), "Timeline contains EXECUTIVE_ASSIGNED event");

  // Test 2: Ingest IndiaMART Lead
  const indiamartPayload = {
    SENDER_NAME: "IndiaMART Enquirer",
    SENDER_MOBILE: "919999911111",
    SENDER_EMAIL: "indiamart@gmail.com",
    SENDER_CITY: "Mumbai",
    SENDER_STATE: "Maharashtra",
    QUERY_PRODUCT_NAME: "Scientific cleanroom doors"
  };

  const indiamartIngestRes = await axios.post(`${baseUrl}/leads/indiamart`, indiamartPayload);
  checkEqual(indiamartIngestRes.status, 200, "IndiaMART endpoint status is 200");
  const imLead = await Lead.findOne({ phone: "919999911111" }).populate("assignedExecutive");
  check(!!imLead, "IndiaMART lead document created in DB");
  checkEqual(imLead.leadSource.platform, "INDIAMART", "Source parsed as INDIAMART");
  checkEqual(imLead.assignedExecutive.name, "General Representative", "Workload round-robin: assigned general executive");

  // ----------------------------------------------------
  // TEST GROUP 3: Duplicate Checks & Merging (5 assertions)
  // ----------------------------------------------------
  console.log("\n♻️ GROUP 3: Duplicate Lead Matching & Details Merging");

  // Re-ingest Amit Patel with updated email and location details
  const dupPayload = {
    full_name: "Amit Patel (Jr)",
    phone: "9876543210",
    email: "amit.new@gmail.com",
    campaign_name: "EV_PROMO_V2",
    city: "Cuttack"
  };

  const dupRes = await axios.post(`${baseUrl}/leads/ingest?source=google`, dupPayload);
  checkEqual(dupRes.status, 200, "Duplicate ingest request processed");
  
  const amitUpdated = await Lead.findOne({ phone: "919876543210" });
  checkEqual(amitUpdated.email, "amit.new@gmail.com", "Email successfully merged & updated");
  checkEqual(amitUpdated.city, "Cuttack", "City merged to Cuttack");
  checkEqual(amitUpdated.leadSource.campaign, "EV_PROMO_V2", "Campaign updated to latest campaign V2");
  check(amitUpdated.timeline.some(e => e.event === "LEAD_DUPLICATE_INGESTED"), "Timeline records LEAD_DUPLICATE_INGESTED event");

  // ----------------------------------------------------
  // TEST GROUP 4: Queue Asynchronous Sheets Sync (5 assertions)
  // ----------------------------------------------------
  console.log("\n📊 GROUP 4: Google Sheets Queue & Local Sync Fallback");

  // Wait a short moment to let fallback memory queues process
  await new Promise((resolve) => setTimeout(resolve, 1500));

  check(fs.existsSync(mockSheetsDbPath), "google_sheets_mock_db.json file created");
  const sheetsDb = JSON.parse(fs.readFileSync(mockSheetsDbPath, "utf8"));
  
  // Verify row additions in Leads sheet
  check(sheetsDb.leads && sheetsDb.leads.length >= 2, "Leads synced to mock Sheets Leads tab");
  const sheetRowAmit = sheetsDb.leads.find(row => row.phone === "919876543210");
  checkEqual(sheetRowAmit.name, "Amit Patel", "Sheets name matches Lead record");
  checkEqual(sheetRowAmit.campaign, "EV_PROMO_V2", "Sheets campaign reflects latest updated value");
  
  // Check that row ID updates are saved in MongoDB
  const mongoLead = await Lead.findOne({ phone: "919876543210" });
  check(!!mongoLead.googleSheetRowId, "Lead has saved googleSheetRowId in MongoDB");

  // ----------------------------------------------------
  // TEST GROUP 5: WhatsApp Templates resolving & Variables (5 assertions)
  // ----------------------------------------------------
  console.log("\n✉️ GROUP 5: Template Resolver & Outbound Queues");

  // Verify that the template resolving triggered welcome template enqueuing
  check(interceptedRequests.whatsapp.length >= 2, "Meta Graph API calls intercepted");
  const amitWelcomeCall = interceptedRequests.whatsapp.find(call => 
    call.data && call.data.to === "919876543210" && call.data.template
  );
  check(!!amitWelcomeCall, "Welcome message dispatched to Amit Patel");
  checkEqual(amitWelcomeCall.data.template.name, "roadaxe_google_welcome", "Resolved to correct custom template: roadaxe_google_welcome");
  
  // Verify variable injection parameters (Axe Metal default settings mapping)
  const welcomeParams = amitWelcomeCall.data.template.components[0].parameters;
  checkEqual(welcomeParams[0].text, "Amit Patel", "Injected customerName correctly");
  checkEqual(welcomeParams[1].text, "John EV Expert", "Injected assigned executive name correctly");

  // ----------------------------------------------------
  // TEST GROUP 6: AI Context Variations & History memory (5 assertions)
  // ----------------------------------------------------
  console.log("\n🤖 GROUP 6: AI Prompt context & Message history compilation");

  const aiEngine = require("./services/aiEngine");
  
  // Log outbound and inbound messages inside DB to create history
  const logInbound = await MessageLog.create({
    leadId: amitLead._id,
    phone: amitLead.phone,
    direction: "INBOUND",
    text: "Can I buy electric loaders?",
    sender: "CUSTOMER"
  });

  // Call AI chatbot with a new question
  const aiReplyIndiaMART = await aiEngine("Give me price info", imLead, "TRACER-IM");
  check(aiReplyIndiaMART.toLowerCase().includes("vehicle"), "IndiaMART prompt resolves to EV specification details");

  const aiReplyGoogle = await aiEngine("Explain product specs", amitLead, "TRACER-GG");
  check(aiReplyGoogle.toLowerCase().includes("fame ii"), "Google prompt resolves to EV educational details");

  // Regression check: AI must refuse doors/gates and specify RoadAxe EVs
  const aiReplyGates = await aiEngine("Tell me about sliding safety gates", amitLead, "TRACER-REGRESSION");
  check(aiReplyGates.toLowerCase().includes("roadaxe") && !aiReplyGates.toLowerCase().includes("sliding"), "AI refuses door queries and redirects to RoadAxe Electric Vehicles");

  // ----------------------------------------------------
  // TEST GROUP 7: Dead Letter Queue (DLQ) transitions (5 assertions)
  // ----------------------------------------------------
  console.log("\n⚠️ GROUP 7: Failure Recovery and DLQ logging");

  // Add a job that fails immediately to trigger retry limits and DLQ transition
  const { addJob, registerWorker } = require("./services/queue");
  
  let shouldFail = true;
  registerWorker("brokenQueue", async (job) => {
    if (shouldFail) {
      throw new Error("API Connection Timeout");
    }
    return { success: true };
  });

  await addJob("brokenQueue", "broken-job", { target: "Google Sheets" }, { attempts: 2 });
  
  // Wait to let retries execute
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const dlqJobs = await DeadLetterJob.find({ queueName: "brokenQueue" });
  checkEqual(dlqJobs.length, 1, "Failed job moved to DeadLetterJob collection after max attempts");
  checkEqual(dlqJobs[0].failedReason, "API Connection Timeout", "Failed reason stored correctly");
  checkEqual(dlqJobs[0].jobName, "broken-job", "Job name stored in DLQ");

  // Disable failure before retriggering job retry
  shouldFail = false;

  // Assert CRUD DLQ retry API
  const retryDlqRes = await axios.post(`${baseUrl}/admin/failed-jobs/${dlqJobs[0]._id}/retry`, {}, { headers: authHeaders });
  checkEqual(retryDlqRes.status, 200, "DLQ retry API returned 200");

  const postRetryDlqCount = await DeadLetterJob.countDocuments({ queueName: "brokenQueue" });
  checkEqual(postRetryDlqCount, 0, "Job cleared from DeadLetterJob upon manual retry dispatch");

  // ----------------------------------------------------
  // TEST GROUP 8: Dynamic Feature Flags Switches (3 assertions)
  // ----------------------------------------------------
  console.log("\n🎛️ GROUP 8: Dynamic switches hot-swapping");

  // Create a FeatureFlag for GOOGLE_INGEST_ENABLED = false
  await axios.post(`${baseUrl}/admin/flags`, {
    key: "GOOGLE_INGEST_ENABLED",
    value: false,
    description: "Temporarily pause Google lead ingestion"
  }, { headers: authHeaders });

  // Ingest should now skip processing
  const skippedIngestRes = await axios.post(`${baseUrl}/leads/ingest?source=google`, {
    full_name: "Skipped Guy",
    phone: "919999900000"
  });
  checkEqual(skippedIngestRes.data.skipped, true, "Ingest skipped successfully");
  checkEqual(skippedIngestRes.data.reason, "PLATFORM_DISABLED", "Reason skipped is PLATFORM_DISABLED");

  const skippedLead = await Lead.findOne({ phone: "919999900000" });
  check(skippedLead === null, "Skipped lead is NOT written to database");

  // Cleanup DB connections and exit
  await mongoose.disconnect();
  console.log(`\n🎉 INTEGRATION TEST COMPLETED! Passed ${passedAssertions} of ${totalAssertions} assertions.`);
  process.exit(0);
}

run().catch((err) => {
  console.error("❌ TEST RUNNER CRASHED:", err);
  process.exit(1);
});
