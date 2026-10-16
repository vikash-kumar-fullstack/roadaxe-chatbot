require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../db");
const Product = require("../models/Product");
const ConversationFlow = require("../models/ConversationFlow");
const CompanySettings = require("../models/CompanySettings");
const { products, companyProfile, dealershipProgram } = require("../roadx_data");

async function seed() {
  try {
    await connectDB();
    console.log("Connected to MongoDB for seeding...");

    // 1. Seed Products
    console.log("Clearing existing products...");
    await Product.deleteMany({});
    
    console.log("Inserting new products...");
    const productsToInsert = products.map(p => ({
      id: p.id,
      brandLine: p.brandLine,
      productName: p.productName,
      category: p.category,
      tagline: p.tagline || "",
      campaignTagline: p.campaignTagline || "",
      description: p.description || "",
      specs: {
        topSpeed_kph: p.specs.topSpeed_kph,
        motorPower_W: p.specs.motorPower_W,
        batteryVoltage_V: p.specs.batteryVoltage_V,
        batteryType: p.specs.batteryType,
        batteryCapacity_Ah: p.specs.batteryCapacity_Ah
      },
      bodyType: p.bodyType || "",
      color: p.color || "",
      seatingCapacity: p.seatingCapacity || null,
      dallaSize: p.dallaSize || "",
      useCases: p.useCases || [],
      customizable: p.customizable || false,
      exampleBranding: p.exampleBranding || [],
      safetyFeatures: p.safetyFeatures || [],
      media: {
        images: [
          `https://roadaxe.in/media/${p.id}/img1.jpg`,
          `https://roadaxe.in/media/${p.id}/img2.jpg`
        ],
        brochure: `https://roadaxe.in/media/${p.id}/brochure.pdf`,
        video: `https://roadaxe.in/media/${p.id}/video.mp4`,
        priceSheet: `https://roadaxe.in/media/${p.id}/pricing.pdf`
      }
    }));

    await Product.insertMany(productsToInsert);
    console.log(`Successfully seeded ${productsToInsert.length} products.`);

    // 2. Seed Conversation Flows (Version 1, Active)
    console.log("Clearing existing conversation flows...");
    await ConversationFlow.deleteMany({});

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
          { id: "REC_FOOD", label: "Food Business", nextFlow: "RECOMMEND_RESULT" },
          { id: "REC_SCHOOL", label: "School Transport", nextFlow: "RECOMMEND_RESULT" },
          { id: "REC_TOURISM", label: "Tourism & Resorts", nextFlow: "RECOMMEND_RESULT" },
          { id: "REC_MUNICIPAL", label: "Municipal Work", nextFlow: "RECOMMEND_RESULT" },
          { id: "REC_DEALER", label: "Become a Dealer", nextFlow: "DEALER_FLOW" },
          { id: "REC_NOT_SURE", label: "I'm Not Sure", nextFlow: "RECOMMEND_RESULT" }
        ]
      },
      {
        flowId: "DEALER_FLOW",
        version: 1,
        active: true,
        title: "Become Partner",
        type: "LIST",
        header: "Become a RoadAXE Partner",
        body: "Select the partnership model you are interested in:",
        footer: "RoadAxe Dealership Program",
        options: [
          { id: "DEAL_SUB_DEALER", label: "🏪 Sub Dealer" },
          { id: "DEAL_DEALER", label: "🏢 Dealer" },
          { id: "DEAL_DISTRIBUTOR", label: "🌎 Distributor" }
        ]
      }
    ];

    await ConversationFlow.insertMany(flowsToInsert);
    console.log("Successfully seeded conversation flows.");

    // 3. Update Company Settings (Insert runningCost, warranty, and dealership rules if empty)
    console.log("Updating CompanySettings in DB with brand attributes...");
    await CompanySettings.findOneAndUpdate(
      {},
      {
        $set: {
          companyName: companyProfile.legalName,
          company: { name: companyProfile.legalName },
          services: companyProfile.productPortfolioCategories,
          location: companyProfile.presence.headOffice,
          metadata: {
            profile: companyProfile,
            dealership: dealershipProgram
          }
        }
      },
      { upsert: true, new: true }
    );
    console.log("Seeding process completed successfully.");
    process.exit(0);
  } catch (err) {
    console.error("Seeding failed:", err);
    process.exit(1);
  }
}

seed();
