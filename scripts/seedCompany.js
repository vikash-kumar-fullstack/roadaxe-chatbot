require("dotenv").config();
const mongoose = require("mongoose");
const CompanySettings = require("../models/CompanySettings");
const Product = require("../models/Product");
const AiPrompt = require("../models/AiPrompt");
const Template = require("../models/Template");

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    // Clear old data
    await CompanySettings.deleteMany();
    await Product.deleteMany();
    await AiPrompt.deleteMany();
    await Template.deleteMany();

    // 1. Company Settings
    await CompanySettings.create({
      companyName: "Nandighosh Roadx Motors Pvt Ltd",
      company: {
        name: "Nandighosh Roadx Motors Pvt Ltd",
        description: "Nandighosh Roadx Motors Pvt Ltd (brand: RoadAxe EV / RoadX) specializes in electric three-wheelers, delivery vans, passenger loader EVs, and recreational golf carts."
      },
      pricingText: `💰 *RoadAxe EV Pricing*
Running costs are only ₹0.5 – ₹1 per km. Range is 80-100 km per charge.
Reply with the model category you are interested in (Delivery Van, Golf Cart, Food Van, Passenger EV, Loader EV) to receive a custom quote!`,
      services: [
        "Roadx Lyca Delivery Van 📦",
        "Roadx Sarathi Passenger EV 🛺",
        "Roadx Laplace Loader EV 🚜",
        "Roadx Buggy E-Golf Cart ⛳",
        "Roadx Grill Food Van 🍔"
      ],
      autoReplies: {
        greeting: `Hello 👋  
Welcome to *RoadAxe EV*
_"Smart Drive for Smart India"_

Please reply with a number (1-4):
1️⃣ Our EV Product Range 🚛
2️⃣ Request EV Quotation 📝
3️⃣ Download EV Catalogue 📂
4️⃣ Talk to EV Sales Consultant 📞`,
        fallback: "Thank you. Our EV sales representative will review your message and contact you shortly. 🚛"
      },
      workingHours: "Monday to Saturday, 9:00 AM – 5:00 PM",
      location: "Patrapada, Bhubaneswar, Odisha — 751019",
      ai: { enabled: true, provider: "gemini" },
      followUpTimings: { first: 2, second: 24, third: 72 }
    });

    // 2. Product Catalog (10+ models)
    const evProducts = [
      { name: "Roadx Lyca Delivery Van", priceText: "₹1,80,000 approx", description: "Eco-friendly enclosed delivery van, 1200W motor, 48V 135Ah battery, 80-100km range.", keywords: ["delivery", "van", "lyca", "box", "cargo"], priority: 10 },
      { name: "Roadx Lyca Pro Super Delivery Van", priceText: "₹2,10,000 approx", description: "Extended cargo enclosed delivery van, 1200W motor, 60V 135Ah battery, 80-100km range.", keywords: ["super", "delivery", "van", "lyca", "pro"], priority: 9 },
      { name: "Roadx 2-Seater E-Golf Cart (Buggy)", priceText: "₹2,50,000 approx", description: "Compact electric buggy with zero emissions, 1200W motor, 48V 135Ah battery.", keywords: ["golf", "cart", "buggy", "2-seater", "resort"], priority: 8 },
      { name: "Roadx 4-Seater E-Golf Cart (Buggy)", priceText: "₹2,90,000 approx", description: "Comfortable four-seater electric cart for resorts and private estates.", keywords: ["golf", "cart", "buggy", "4-seater"], priority: 7 },
      { name: "Roadx 6-Seater E-Golf Cart (Buggy)", priceText: "₹3,40,000 approx", description: "Spacious six-seater buggy, 1200W motor, 60V 135Ah battery, smooth handling.", keywords: ["golf", "cart", "buggy", "6-seater"], priority: 6 },
      { name: "Roadx 8-Seater E-Golf Cart (Buggy)", priceText: "₹3,90,000 approx", description: "Large eight-seater leisure buggy with elegant profile.", keywords: ["golf", "cart", "buggy", "8-seater"], priority: 5 },
      { name: "Roadx Grill Food Van", priceText: "₹2,20,000 approx", description: "Mobile kitchen with side serving hatch and awning, 1200W motor, 60V 135Ah.", keywords: ["food", "van", "grill", "kitchen", "street"], priority: 4 },
      { name: "Roadx Grill Pro Food Van", priceText: "₹2,40,000 approx", description: "Enclosed food service van designed for maximum counter height & space.", keywords: ["food", "van", "grill", "pro", "kitchen"], priority: 3 },
      { name: "Roadx Grill Pro Max Butterfly Food Van", priceText: "₹2,80,000 approx", description: "Butterfly side counter openings, 1200W motor, 60V 135Ah battery.", keywords: ["butterfly", "food", "van", "grill", "pro", "max"], priority: 2 },
      { name: "Roadx WasteMover E-Garbage Van", priceText: "₹1,95,000 approx", description: "Electric garbage collection utility van for eco-friendly municipal waste handling.", keywords: ["garbage", "waste", "mover", "utility", "sanitation"], priority: 1 },
      { name: "Roadx Liftor Platform Truck", priceText: "₹2,60,000 approx", description: "4-wheel electric flatbed platform truck for industrial heavy-duty cargo lifting.", keywords: ["platform", "truck", "liftor", "industrial", "flatbed"], priority: 0 },
      { name: "Roadx Sarathi Passenger EV", priceText: "₹1,65,000 approx", description: "Open-side passenger electric auto with protective side mesh screens.", keywords: ["sarathi", "passenger", "ev", "rickshaw", "auto"], priority: 11 },
      { name: "Roadx Sarathi Pro Model (Passenger Pro-SS)", priceText: "₹1,90,000 approx", description: "Fully enclosed passenger auto, windshield wipers, roof spotlights.", keywords: ["sarathi", "pro", "enclosed", "passenger", "spotlights"], priority: 12 },
      { name: "Roadx Laplace Loader EV", priceText: "₹1,70,000 approx", description: "Cargo loader bed (3.5' x 4') with protective driver canopy.", keywords: ["laplace", "loader", "ev", "dalla", "cargo"], priority: 13 },
      { name: "Roadx Laplace Pro Loader EV", priceText: "₹1,85,000 approx", description: "Cargo loader bed (3.5' x 4') with tall side rails, driver canopy.", keywords: ["laplace", "pro", "loader", "ev", "rails"], priority: 14 },
      { name: "Roadx Laplace Ultra Super Loader", priceText: "₹2,05,000 approx", description: "Extended cargo loader bed (4' x 5') with roof rack & canopy.", keywords: ["laplace", "ultra", "loader", "super", "extended"], priority: 15 }
    ];
    await Product.create(evProducts);

    // 3. AI Prompts Configuration (EV context rules)
    await AiPrompt.create([
      {
        source: "DEFAULT",
        campaign: "DEFAULT",
        systemInstruction: `You are the friendly Electric Vehicle Sales Consultant for RoadAxe EV (Nandighosh Roadx Motors Pvt Ltd).
We specialize in electric passenger vehicles, loaders, delivery vans, food trucks, and resorts golf carts.
Exide Industries Ltd is our battery partner. High-capacity 135Ah setup offers 80-100 km range per charge. Running cost is ₹0.5–₹1 per km.
FAME II central subsidy offers up to ₹50,000 off, and Odisha EV Policy 2025 waives all road taxes and registration fees.

RULES:
1. Always present details about RoadAxe EVs.
2. If the user asks about doors, safety doors, or gates, reply politely that we specialize exclusively in RoadAxe Electric Vehicles.
3. Keep responses under 80 words. Use single asterisks (*word*) for bold.`,
        temperature: 0.3,
        model: "gemini-2.5-flash",
        maxTokens: 800,
        active: true
      },
      {
        source: "GOOGLE",
        campaign: "DEFAULT",
        systemInstruction: `You are the educational EV Consultant for Google Leads. Explain our running cost savings (85% cheaper than fuel) and subsidies (FAME II & Odisha registration waivers). If they ask about gates or doors, redirect to electric vehicles. Keep under 80 words.`,
        temperature: 0.4,
        model: "gemini-2.5-flash",
        maxTokens: 800,
        active: true
      },
      {
        source: "INDIAMART",
        campaign: "DEFAULT",
        systemInstruction: `You are the quotation-focused EV Agent for IndiaMART leads. Provide specifications of our Laplace loader EVs, Lyca delivery vans, or Sarathi passenger vehicles. Focus on pricing and catalog options. If they ask about gates or doors, state that we specialize in RoadAxe EVs. Keep under 80 words.`,
        temperature: 0.1,
        model: "gemini-2.5-flash",
        maxTokens: 800,
        active: true
      },
      {
        source: "FACEBOOK",
        campaign: "DEFAULT",
        systemInstruction: `You are the promotional EV Agent for Facebook Leads. Present our limited-time dealer package: 3 vehicles for ₹3.8 Lakh (Odisha special onboarding offer). Explain how they can join our dealership program. If they ask about gates or doors, redirect to EV options. Keep under 80 words.`,
        temperature: 0.5,
        model: "gemini-2.5-flash",
        maxTokens: 800,
        active: true
      }
    ]);

    // 4. Mapped WhatsApp Welcome/Follow-up Templates
    await Template.create([
      { source: "GOOGLE", campaign: "DEFAULT", stage: "WELCOME", whatsappTemplate: "roadaxe_google_welcome", language: "en", variables: ["customerName"], active: true },
      { source: "FACEBOOK", campaign: "DEFAULT", stage: "WELCOME", whatsappTemplate: "roadaxe_facebook_offer", language: "en", variables: ["customerName"], active: true },
      { source: "INDIAMART", campaign: "DEFAULT", stage: "WELCOME", whatsappTemplate: "roadaxe_indiamart_quotation", language: "en", variables: ["customerName"], active: true },
      { source: "DEFAULT", campaign: "DEFAULT", stage: "WELCOME", whatsappTemplate: "roadaxe_welcome_general", language: "en", variables: ["customerName"], active: true }
    ]);

    console.log("✅ RoadAxe EV Company, Products, AI Prompts & Templates seeded successfully!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Seeding failed:", err);
    process.exit(1);
  }
})();
