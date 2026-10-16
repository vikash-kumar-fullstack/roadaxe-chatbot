require("dotenv").config();
const mongoose = require("mongoose");
const Lead = require("./models/Lead");
const ConversationSession = require("./models/ConversationSession");
const ConversationState = require("./models/ConversationState");
const MessageLog = require("./models/MessageLog");

async function reset() {
  const phone = process.argv[2] || "919142913106";
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to DB.");

    console.log(`\n--- RESETTING DATA FOR PHONE: ${phone} ---`);

    const lead = await Lead.findOne({ phone });
    if (lead) {
      console.log(`Found lead ${lead.leadId}. Deleting...`);
      await Lead.deleteOne({ phone });
      await ConversationSession.deleteMany({ leadId: lead._id });
      await ConversationState.deleteOne({ leadId: lead._id });
      await MessageLog.deleteMany({ phone });
      console.log("✅ Lead, Session, State, and Message logs deleted successfully.");
    } else {
      console.log("❌ No Lead record found for this phone number.");
    }

    await mongoose.disconnect();
    console.log("Reset finished.");
  } catch (err) {
    console.error("Reset script failed:", err);
  }
}

reset();
