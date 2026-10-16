/**
 * ROAD AXE / ROADX (Nandighosh Roadx Motors Pvt Ltd)
 * Complete structured data extracted from product brochures & dealership documents.
 * Use this as a knowledge base for chatbot/automation backend.
 */

// =========================================================
// 1. COMPANY PROFILE
// =========================================================
const companyProfile = {
  legalName: "Nandighosh Roadx Motors Pvt Ltd",
  brandNames: ["Road Axe", "RoadX", "Road AXE EV"],
  tagline: "Smart Drive for Smart India",
  brandTagline2: "Pioneering India's Electric Tomorrow",
  brandTagline3: "Evolution in Motion",
  brandTagline4: "We Don't Just Sell Vehicles. We Build Mobility Businesses For Our Dealers And Their Communities.",
  slogan_WeAreRoadAxe: "WE ARE ROAD AXE — BUILT FOR BHARAT. POWERING INDIA'S ELECTRIC MOBILITY REVOLUTION",

  about: {
    whoWeAre:
      "Road AXE is an Indian electric vehicle company designing and delivering upgraded technology and reliable EVs for the everyday Indian — the auto-rickshaw driver, the loader, the last-mile delivery hero. Built on cost-saving technology, our vehicles put more money back in your pocket every day.",
    ourCommitment:
      "Headquartered and operating locally, we are not a distant corporation — we are your neighbour in business, committed to your success and profits. Our R&D is powered by Axe Group engineers in Germany, bringing world-class technology to every RoadX vehicle on Indian roads.",
  },

  vision:
    "To become a leading force in India's electric mobility revolution — building a clean, smart, and sustainable transportation ecosystem.",

  mission: [
    "Deliver innovative & cost-effective electric vehicles",
    "Support businesses with eco-friendly mobility",
    "Contribute to a greener, pollution-free future",
  ],

  purpose:
    "Road Axe exists to make electric mobility accessible to every Indian — and to build a dealer ecosystem that earns well, grows fast and is never left alone in the journey.",

  coreValues: ["Sustainability", "Innovation", "Reliability", "Customer Focus"],

  keyHighlights: [
    "Made in India",
    "Zero Emissions",
    "100% Electric",
    "Dealer-First",
    "Hyperlocal Support",
  ],

  manufacturing: {
    location: "Designed & assembled in Bhubaneswar",
    rndPartner: "Axe Group engineers in Germany (R&D)",
  },

  presence: {
    headOffice: "Patrapada, Bhubaneswar, Odisha — 751019",
    branchNetwork: ["Bihar Branch (Arrah)", "Assam Branch (Guwahati)"],
  },

  addresses: [
    "Under Sai Gouranga apartment, Patrapada, Bhubaneswar, Pin code: 751019",
    "Kalinga Vihar, Patrapada, Bhubaneswar, Odisha – 751019",
  ],

  contact: {
    phones: [
      "+91 9776442267",
      "+91 9583553382",
      "+91 79783 09060",
      "+91 94038 90774",
      "+91 95835 53382",
    ],
    email: "sales@roadaxe.in",
    websites: ["www.roadaxe.in", "www.roadx.in"],
    socials: {
      instagram: "@roadaxe",
      linkedin: "Road AXE (LinkedIn - link via QR/site)",
      youtube: "Road AXE (YouTube - link via QR/site)",
    },
  },

  certifications: ["GeM (Government e-Marketplace) listed"],

  trustedBy: ["PepsiCo", "AIIMS", "Wipro", "IRCTC", "Infosys", "Odisha Govt.", "OMC"],

  productPortfolioCategories: [
    "E-Passenger",
    "Delivery Van",
    "E-Food Van",
    "Golf Cart Buggy",
    "Shuttle Bus",
    "Platform Truck",
    "E-Rickshaw (Passenger & Cargo)",
    "Electric Delivery Vehicles",
    "Garbage & Utility EVs",
    "Platform Trucks (2T / 5T)",
    "Mini Electric Buses",
    "Golf Cart Buggies",
  ],

  companyStats: {
    productModels: "10+",
    stateBranches: 3,
    electricFleetPercent: "100%",
    govListed: "GeM",
    support: "24/7",
  },

  journeyTimeline: [
    {
      year: "2022",
      phase: "The Beginning",
      productRange: "1-2 Products",
      description: "Started with a vision to revolutionize urban mobility",
      productsLaunched: ["E-Rickshaw"],
    },
    {
      year: "2023",
      phase: "Expanding Our Range",
      productRange: "3-4 Products",
      description: "Expanded portfolio to serve more business needs",
      productsLaunched: ["E-Passenger", "Golf Cart"],
    },
    {
      year: "2024",
      phase: "Diversifying Solutions",
      productRange: "5-6 Products",
      description: "Introduced utility EVs for commercial & municipal use",
      productsLaunched: ["Delivery Van", "E-Food Van"],
    },
    {
      year: "2025",
      phase: "Powering Larger Dreams",
      productRange: "6-8 Products",
      description: "Added high-capacity vehicles for larger impact",
      productsLaunched: ["Shuttle Bus", "Platform Truck"],
    },
    {
      year: "2026+",
      phase: "Accelerating the Future",
      productRange: "7-10+ Products",
      description: "Scaling across India with expanded product range & dealer network",
      productsLaunched: ["School Bus", "WasteMover"],
    },
  ],

  roadmap: [
    {
      stage: "Market Entry & Dealer",
      description:
        "Rapid dealer network expansion. 3-wheeler & 4-wheeler dominance. Early dealer high margin potential.",
    },
    {
      stage: "Product Expansion",
      description:
        "Launch of Mini Bus (RTO Certified) for commercial use. New product categories coming soon.",
    },
    {
      stage: "Multi EV Portfolio",
      description:
        "Increased dealer earnings through product diversity. Continuous innovation & upgrades.",
    },
    {
      stage: "Sustainability",
      description:
        "Strong ESG focus. Alignment with global SDGs for sustainable growth.",
    },
  ],

  whatIsAnEV:
    "A vehicle powered entirely by electricity — no fuel, no combustion, no emissions. Just a battery, a motor, and silent, efficient motion.",

  runningCostComparison: {
    roadAxeEV: "₹0.5 – ₹1 per km",
    petrolDiesel: "₹4 – ₹6 per km",
    fuelSavingsPercent: "85%",
    savingsPerKm: "₹3 – ₹5 per km",
    zeroFuelBills: true,
    chargeAtHome: true,
  },

  batteryTechnology: {
    partner: "Exide Industries Ltd.",
    partnerNote: "Trusted Indian battery partner powering Road Axe EVs",
    capacity_Ah: 135,
    system_V: 48,
    rangePerCharge_km: "80-100",
    chargingNote: "Charge at home or office overnight — no charging station needed",
  },

  whyEVIsTheFuture: {
    indiaEVMarketExplosion:
      "Indian EV market is projected to hit ₹20 lakh crore by 2030. 3-wheeler EVs are the fastest growing segment in the country right now.",
    fuelPrices:
      "Petrol and diesel prices are at all-time highs and climbing. Every ₹1 hike in fuel makes EV more attractive to buyers — automatically.",
    governmentMandate:
      "India targets 30% EV penetration by 2030. FAME II, state subsidies, low GST (5%) and free permits make EV the most policy-supported category in auto.",
  },

  governmentSchemes: {
    fameII: {
      name: "FAME II",
      fullName: "Faster Adoption & Manufacturing of EVs",
      level: "Central Government Scheme",
      allocatedFund: "₹10,000 Crore (Nationwide EV adoption fund from Central Govt.)",
      subsidy: "Up to ₹50,000 for 3-wheeler EVs — direct upfront price reduction",
      benefits: [
        "Reduces upfront cost — lower purchase price for customers buying EVs",
        "More affordable EVs — makes electric vehicles accessible for all buyers",
      ],
    },
    odishaEVPolicy2025: {
      name: "Odisha EV Policy 2025",
      level: "State Government Scheme (State-Level EV Incentives)",
      benefits: [
        "Purchase Subsidy on Electric 2W / 3W / 4W vehicles in Odisha",
        "100% Road Tax Exemption — complete road tax waiver, massive direct savings",
        "Registration Fee Waiver — zero registration cost for all EV buyers",
        "Commercial & Rural Focus — incentives for commercial buyers & last-mile mobility",
      ],
    },
    derivedCustomerBenefits: [
      "Save up to ₹50,000 on purchase (combined subsidy from FAME II & Odisha scheme)",
      "Zero Road Tax — 100% exemption = major annual cost saving",
      "Lower Total Cost of Ownership — reduced registration + zero tax = cheaper lifecycle",
      "Faster ROI for Businesses — commercial EV buyers recover investment sooner",
    ],
  },

  uniqueness: {
    transparency:
      "We show you every number — cost price, margin breakdown, hidden charges (there are none). You know exactly what you're paying for and earning.",
    localPlayer:
      "As a local EV company, we eliminate heavy transportation costs. Lower procurement, higher margins from day one.",
    fullDealerSupport:
      "Complete dealer empowerment — USP training, sales scripts, objection handling, demo support, and marketing materials.",
    leads:
      "Qualified buyer leads from our digital presence routed directly to you. We bring customers to your door.",
  },

  afterSalesService: {
    supportRule: "24 hrs sundown rule service",
    doorstepService: true,
    breakdownResponseTime: "6 hrs breakdown response",
  },

  warranty: {
    motorAndController: "German motor & controller",
    battery: "Eastman/Exide battery (40% cost)",
    painting: "EDM painting - 5 years life",
  },

  quality: {
    materials: "JSW & TATA/POSCO material",
    inspection: "Multi-step inspection checkup",
  },

  benefits: {
    dealerRadius: "15km Dealer Radius",
    odishaLimitedOffer: "Odisha: 3 Vehicles in 3.8 lakh (Limited Time)",
    distributorOpportunities: true,
  },
};

// =========================================================
// 2. DEALER / DEALERSHIP PROGRAM
// =========================================================
const dealershipProgram = {
  applyUrl: "www.roadaxe.in",
  reviewPeriod: "4-6 Weeks",
  contact: {
    phones: ["+91 9776442267", "+91 9583553382"],
    email: "sales@roadaxe.in",
  },

  partnerTiers: [
    {
      tier: "Sub-Dealership",
      investmentCapacity: "₹5 lakh - ₹50 lakh",
      shopShowroomSpace_sqft: "1200 - 1500",
    },
    {
      tier: "Dealership",
      investmentCapacity: "₹10 lakh - ₹50 lakh",
      shopShowroomSpace_sqft: "2500 - 4000",
    },
    {
      tier: "Distributor",
      investmentCapacity: "₹20 lakh - ₹50 lakh",
      shopShowroomSpace_sqft: "8000 - 10000",
    },
  ],

  dealershipCriteria: [
    { criterion: "Location", requirement: "Main road / market area" },
    { criterion: "GST & Trade License", requirement: "Mandatory" },
    { criterion: "Staff Requirement", requirement: "2 - 10 employees" },
    { criterion: "Storage/Warehouse", requirement: "Small godown or parking area" },
    { criterion: "Service Support", requirement: "Basic service setup or technician" },
    { criterion: "Sales Targets", requirement: "Monthly/quarterly targets" },
    { criterion: "Brand Agreement", requirement: "Dealership contract with company" },
    { criterion: "Working Capital", requirement: "Cash flow for daily operations" },
    { criterion: "Marketing Ability", requirement: "Local promotion & networking" },
    { criterion: "Experience", requirement: "Sales or business experience preferred" },
  ],

  // Note: two slightly different investment figures appear across brochures
  // (Dealership_Brochure_final.pdf vs Dealership_Criteria.pdf) — both captured below.
  revenueModel_variantA: {
    source: "Dealership_Brochure_-_final.pdf (Dealer Revenue Model section)",
    dealerInvestment: "₹3,80,000 One-Time Partnership Entry",
    includes: ["3 Physical Vehicles", "No hidden charges", "No recurring fees"],
    whatYouGet: [
      "Certified Road AXE Dealership with Multiple EV Models Across Categories",
      "Plus Full Demo & Market Support",
    ],
    dealerSupportSystem: [
      "Training Support",
      "Business real Data",
      "Marketing Support (both online and offline)",
      "Physical Documentation",
      "CRM System through AI Integrated",
      "Weekly Strategy Meetings",
      "Road AXE provides leads from their info-base",
    ],
  },

  revenueModel_variantB_onboarding: {
    source: "Dealership_Brochure_-_final.pdf (Dealership Onboarding Process section)",
    label: "Limited Dealer Opportunity — Actual Business Value",
    actualBusinessValue: "₹10,00,000+",
    listedOriginalPrice: "₹10,00,000+ (struck through)",
    discountedBookingPrice: "₹5,00,000 One-Time Partnership Entry",
    offerNote: "Offer valid this month only — bookings completed within this month qualify for this exclusive onboarding price",
    limitedOfferNote: "Only select territories available. First-come, first-served.",
    roiHighlight: {
      expectedRecovery: "Under 12 months",
      note: "Fast ROI Guaranteed",
      recoverySources: [
        "Vehicle Margins",
        "Service Income",
        "Accessories Revenue",
        "Company-Generated Leads",
      ],
    },
    packageIncludes: [
      { item: "3 Vehicle Starter Package", value: "₹3,80,000" },
      { item: "Accessories Kit", value: "₹50,000" },
      { item: "Brand Setup Kit", value: "₹50,000" },
      { item: "CRM System", value: "₹50,000" },
      { item: "AI Integrated Tools", value: "₹50,000" },
      { item: "Training Program", value: "₹50,000" },
      { item: "Marketing Support", value: "₹75,000" },
      { item: "Business Analytics", value: "₹1,00,000+" },
      { item: "Lead Generation", value: "₹75,000" },
      { item: "Documentation Support", value: "₹35,000" },
    ],
    totalPackageValue: "₹10,00,000+",
    dealerSupportSystem: [
      "Training Support",
      "Marketing Support (Online + Offline)",
      "CRM System via AI Integration",
      "Business Real Data",
      "Physical Documentation",
      "Weekly Strategy Meetings",
      "Company Lead Support from Info-base - Road Axe provides leads directly",
    ],
  },

  contactCTA: ["Become a Dealer", "Partner With Us", "Drive the Future"],
};

// =========================================================
// 3. PRODUCT CATALOG
// =========================================================
// Common spec fields present on nearly every product sheet:
//   topSpeed_kph, motorPower_W, batteryType, batteryVoltage_V, batteryCapacity_Ah
// Contact info on brochures: +91 79783 09060 | +91 94038 90774 | +91 95835 53382 | www.roadx.in
// Social handle on individual product creatives: @roadaxe

const products = [
  // ---------------- DELIVERY VANS ----------------
  {
    id: "roadx-lyca",
    brandLine: "Roadx Lyca",
    productName: "Roadx Lyca Delivery Van",
    category: "Delivery Van",
    tagline: "Roadx Lyca – Built for Business, Designed for Efficiency!",
    campaignTagline: "From our factory to your success – Choose Lyca Pro for every delivery!",
    description:
      "The Roadx Lyca Delivery Van combines eco-friendly technology with powerful performance, ensuring reliable and efficient deliveries. Built for businesses, it offers unmatched mileage, durability, and sustainability for every mile delivered.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Enclosed cargo box on 3-wheel electric chassis",
    color: "Cream/beige body with green roof",
  },
  {
    id: "roadx-lyca-pro",
    brandLine: "Roadx Lyca Pro",
    productName: "Roadx Lyca Pro Super Delivery Van",
    category: "Super Delivery Van",
    tagline: "Super Delivery Van",
    campaignTagline: "From our factory to your success – Choose Lyca Pro for every delivery!",
    description:
      "The Roadx Lyca Pro Super Delivery Van combines powerful performance with efficient design, perfect for high-demand deliveries. Engineered for durability, reliability, and ease of use, it ensures every delivery is smooth and swift.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Larger enclosed cargo box, 3-wheel electric chassis",
    color: "Cream/beige body",
  },

  // ---------------- E-GOLF CARTS (Buggy) ----------------
  {
    id: "roadx-buggy-2seater",
    brandLine: "Roadx Buggy",
    productName: "Roadx 2-Seater E-Golf Cart (Buggy)",
    category: "2 Seater E-Golf Cart",
    description:
      "The Roadx 2-Seater E-Golf Cart (Buggy) offers a smooth, eco-friendly ride with zero emissions, perfect for golf courses, resorts, and personal use. Compact, efficient, and stylish for easy transportation.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    seatingCapacity: 2,
    useCases: ["Golf courses", "Resorts", "Personal use"],
    color: "White",
  },
  {
    id: "roadx-buggy-4seater",
    brandLine: "Roadx Buggy",
    productName: "Roadx 4 Seater E-Golf Cart (Buggy)",
    category: "4 Seater E-Golf Cart",
    description:
      "The Roadx 4 Seater E-Golf Cart (Buggy) offers a smooth, eco-friendly ride with silent electric operation, perfect for golf courses, resorts, and private estates, combining comfort, efficiency, and style.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    seatingCapacity: 4,
    useCases: ["Golf courses", "Resorts", "Private estates"],
    color: "White with light blue canopy",
  },
  {
    id: "roadx-buggy-6seater",
    brandLine: "Roadx Buggy",
    productName: "Roadx 6 Seater E-Golf Cart (Buggy)",
    category: "6 Seater E-Golf Cart",
    description:
      "The Roadx 6 Seater E-Golf Cart (Buggy) offers a comfortable, eco-friendly ride with spacious seating, smooth handling, and zero emissions, ideal for golf courses, resorts, and leisure spaces.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    seatingCapacity: 6,
    useCases: ["Golf courses", "Resorts", "Leisure spaces"],
    color: "White",
  },
  {
    id: "roadx-buggy-8seater",
    brandLine: "Roadx Buggy",
    productName: "Roadx 8-Seater E-Golf Cart",
    category: "8 Seater E-Golf Cart",
    description:
      "The Roadx 8-Seater E-Golf Cart combines elegance and efficiency, offering spacious seating, eco-friendly performance, and a smooth ride—perfect for resorts, golf courses, and recreational spaces.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    seatingCapacity: 8,
    useCases: ["Resorts", "Golf courses", "Recreational spaces"],
    color: "Yellow",
  },

  // ---------------- FOOD VANS / TRUCKS ----------------
  {
    id: "roadx-grill",
    brandLine: "Roadx Grill",
    productName: "Roadx Grill Food Van",
    category: "Food Van",
    campaignTagline: "Fresh Food, Less Fuel – Go Roadx Grill! / Cook Smarter, Serve Faster – The Electric Way!",
    description:
      "The Roadx Grill Food Van is an eco-friendly, electric-powered mobile kitchen designed for efficient, on-the-go grilling. Offering customizable interiors, it delivers a seamless, sustainable way to serve delicious food anywhere.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Mobile kitchen with side serving hatch and awning, 3-wheel electric chassis",
    color: "Blue and cream",
  },
  {
    id: "roadx-grill-pro",
    brandLine: "Roadx Grill Pro",
    productName: "Roadx Grill Pro Food Van",
    category: "Food Van",
    campaignTagline: "Taste the Future with Roadx Grill Pro – The Electric Food Van.",
    description:
      "Start your food business with ease using the Roadx Grill Pro Food Van. Our electric vehicle is designed for efficiency, requiring minimal experience to operate while maximizing profits and eco-friendly street food service.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Tall enclosed cargo/kitchen box, 3-wheel electric chassis",
    color: "Red",
  },
  {
    id: "roadx-grill-pro-max",
    brandLine: "Roadx Grill Pro Max",
    productName: "Roadx Grill Pro Max Butterfly Food Van",
    category: "Butterfly Food Van",
    campaignTagline: "Sustainable Street Food Revolutionized – Butterfly Food Van by RoadX.",
    description:
      "The Roadx Grill Pro Max Butterfly Food Van is an eco-friendly electric vehicle designed for mobile food businesses. It combines innovative cooking solutions with sustainability, providing a seamless, efficient, and high-performance culinary experience.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Butterfly-opening dual-side flip-up counters, 3-wheel electric chassis",
    color: "Black/dark finish",
  },
  {
    id: "roadx-grill-truck",
    brandLine: "Roadx Grill Truck",
    productName: "Roadx Grill Truck Food Truck",
    category: "Food Truck",
    campaignTagline: "Serving Hot, Running Cool – Roadx Electric Food Trucks",
    description:
      "Roadx Electric Food Trucks offer an eco-friendly, efficient solution for mobile food businesses. With zero emissions, low operational costs, and customizable features, these vehicles are designed to boost your culinary ventures sustainably and smartly.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Fully branded closed food-truck cabin, 4-wheel enclosed chassis",
    customizable: true,
    exampleBranding: ["Hunger Helpers (KK)", "HP Express"],
  },

  // ---------------- GARBAGE VAN ----------------
  {
    id: "roadx-wastemover",
    brandLine: "Roadx WasteMover",
    productName: "Roadx WasteMover E-Garbage Van",
    category: "Garbage Van",
    description:
      "The Roadx E-Garbage Van (WasteMover) is an eco-friendly, efficient waste management solution. Designed for urban sanitation, it offers zero emissions, easy maneuverability, and customizable features for seamless garbage collection.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Enclosed waste collection box, 3-wheel electric chassis",
    color: "White chassis with green waste box",
  },

  // ---------------- PLATFORM TRUCK ----------------
  {
    id: "roadx-liftor",
    brandLine: "Roadx Liftor",
    productName: "Roadx Liftor Platform Truck",
    category: "Platform Truck",
    description:
      "The Roadx Platform Truck (Liftor) is a versatile electric vehicle designed for heavy-duty lifting and transportation. It offers high load capacity, efficient performance, and eco-friendly operation for various industrial needs.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Flatbed platform truck, 4-wheel chassis, driver seat with steering wheel",
    color: "Blue",
    useCases: ["Industrial lifting", "Heavy-duty transportation"],
  },

  // ---------------- PASSENGER EV ----------------
  {
    id: "roadx-sarathi",
    brandLine: "Roadx Sarathi",
    productName: "Roadx Sarathi Passenger EV",
    category: "Passenger EV",
    campaignTagline: "Efficient. Reliable. Eco-Smart. That's Roadx Sarathi.",
    description:
      "With Roadx Sarathi, discover an electric passenger vehicle that blends sustainability and convenience. Drive smart, ride green, and embrace the future of transport.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Open-side passenger auto with mesh/window sides, 3-wheel chassis",
    color: "Blue",
  },
  {
    id: "roadx-sarathi-pro",
    brandLine: "Roadx Sarathi Pro",
    productName: "Roadx Sarathi Pro Model — Passenger Pro-SS",
    category: "Passenger Pro-SS",
    campaignTagline: "Passenger Pro-SS: Pro-Grade Performance, Zero Emissions.",
    description:
      "The Roadx Sarathi Pro Model, Passenger Pro-SS, combines premium comfort with advanced electric efficiency. Designed for smooth, eco-friendly journeys, it's the ultimate choice for sustainable, high-performance passenger transport.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Fully enclosed passenger cabin with windshield wipers, roof-mounted spotlights",
    color: "Blue (metallic)",
    features: ["Front windshield wiper", "Roof spotlights", "Enclosed cabin"],
  },

  // ---------------- LOADER EVs ----------------
  {
    id: "roadx-laplace",
    brandLine: "Roadx Laplace",
    productName: "Roadx Laplace Loader EV",
    category: "Loader EV",
    campaignTagline: "Load More, Save More – Roadx Laplace Loader EV Has You Covered!",
    description:
      "The Roadx Laplace Loader EV is a high-performance, eco-friendly electric loader designed for heavy-duty tasks. It combines power, durability, and efficiency, delivering zero emissions and reducing operational costs.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    dallaSize: "3.5' x 4'",
    bodyType: "Open cargo loader bed with canopy, 3-wheel chassis",
    color: "Red",
  },
  {
    id: "roadx-laplace-pro",
    brandLine: "Roadx Laplace Pro",
    productName: "Roadx Laplace Pro Loader EV",
    category: "Loader EV",
    campaignTagline: "Load More, Save More – Roadx Laplace Loader EV Has You Covered!",
    description:
      "The Roadx Laplace Pro Loader EV is a high-performance, eco-friendly electric loader designed for heavy-duty tasks. It combines power, durability, and efficiency, delivering zero emissions and reducing operational costs.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    dallaSize: "3.5' x 4'",
    bodyType: "Open cargo loader bed with tall side rails & canopy, 3-wheel chassis",
    color: "Red with black frame",
  },
  {
    id: "roadx-laplace-ultra",
    brandLine: "Laplace Ultra",
    productName: "Roadx Laplace Ultra Super Loader",
    category: "Super Loader",
    campaignTagline: "Laplace Ultra Loader: Strength Meets Sustainability!",
    description:
      "The Roadx Laplace Ultra Super Loader is a powerful electric loader designed for efficiency and sustainability, offering superior performance for heavy lifting while minimizing environmental impact. Ideal for modern businesses.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 48,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    dallaSize: "4' x 5'",
    bodyType: "Extended open cargo loader bed with roof cage/rack, canopy, 3-wheel chassis",
    color: "Blue",
  },

  // ---------------- SCHOOL VAN ----------------
  {
    id: "roadx-pluto",
    brandLine: "Roadx Pluto",
    productName: "Roadx Pluto School Van (3-8 Seater)",
    category: "School Van 3-8 Seater",
    campaignTagline: "Comfort, Safety, and Style: Roadx Pluto School Van Takes the Lead!",
    description:
      "The Roadx Pluto School Van is an eco-friendly, 3-8 seater electric vehicle designed for safe, comfortable, and efficient school transport, ensuring a sustainable and enjoyable ride for every student.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    seatingCapacity: "3-8",
    bodyType: "Enclosed mesh-sided passenger cabin with roof rack, 3-wheel chassis",
    color: "Yellow (school-bus style) with black mesh",
    safetyFeatures: ["Mesh side enclosures"],
  },

  // ---------------- VEGETABLE & FRUIT VAN ----------------
  {
    id: "roadx-vegload",
    brandLine: "Roadx Vegload",
    productName: "Roadx Vegload E-Vegetable and Fruit Van",
    category: "Vegetable & Fruit Van",
    description:
      "The Roadx E-Vegetable and Fruit Van (Vegload) is an eco-friendly electric vehicle designed for efficient and sustainable transportation of fresh produce, offering reliability, low maintenance, and zero emissions for businesses.",
    specs: {
      topSpeed_kph: "+25",
      motorPower_W: 1200,
      batteryVoltage_V: 60,
      batteryType: "Lead Acid",
      batteryCapacity_Ah: 135,
    },
    bodyType: "Multi-tier open display racks with canopy roof, 3-wheel chassis",
    color: "Yellow with green display racks",
  },
];

// =========================================================
// 4. EXPORTS
// =========================================================
module.exports = {
  companyProfile,
  dealershipProgram,
  products,
};

// If using ES modules instead, replace the above with:
// export { companyProfile, dealershipProgram, products };
