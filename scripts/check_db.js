require("dotenv").config();
const mongoose = require("mongoose");
const Lead = require("../models/Lead");

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to DB");
    const leads = await Lead.find({});
    console.log("Leads count:", leads.length);
    leads.forEach(l => {
      console.log(`- ID: ${l._id}, Name: ${l.name}, Phone: ${l.phone}, Status: ${l.status}`);
    });
    process.exit(0);
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
})();
