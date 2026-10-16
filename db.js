
const mongoose = require("mongoose");

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.error("❌ Startup failed");
    console.error("Mongo unavailable");
    process.exit(1);
  }
}

module.exports = connectDB;
