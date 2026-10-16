const { companyProfile, dealershipProgram } = require("../../roadx_data");

function routeKnowledge(question) {
  const query = (question || "").toLowerCase();
  const contextParts = [];

  // 1. Government Schemes / Subsidies / FAME II / Odisha EV Policy
  if (
    query.includes("subsidy") ||
    query.includes("subsidies") ||
    query.includes("fame") ||
    query.includes("scheme") ||
    query.includes("tax") ||
    query.includes("registration") ||
    query.includes("incentive") ||
    query.includes("incentives") ||
    query.includes("odisha ev") ||
    query.includes("benefit")
  ) {
    let fameSubsidy = "Up to ₹50,000 for 3-wheeler EVs — direct upfront price reduction";
    let odishaBenefits = "100% Road Tax Exemption & Registration Fee Waiver for EV buyers in Odisha";
    
    if (companyProfile.governmentSchemes) {
      if (companyProfile.governmentSchemes.fameII) {
        fameSubsidy = companyProfile.governmentSchemes.fameII.subsidy;
      }
      if (companyProfile.governmentSchemes.odishaEVPolicy2025) {
        odishaBenefits = companyProfile.governmentSchemes.odishaEVPolicy2025.benefits.join(", ");
      }
    }
    
    contextParts.push(`--- GOVERNMENT SCHEMES & SUBSIDIES ---
- FAME II Subsidy: ${fameSubsidy}
- Odisha EV Policy: ${odishaBenefits}
- Overall Benefits: Customers can save up to ₹50,000 on purchase (combined subsidy from FAME II Central Govt & Odisha scheme), zero road tax, and zero registration fees.`);
  }

  // 2. Dealership Program / Distributor / Franchise / Investment / Partner
  if (
    query.includes("dealer") ||
    query.includes("dealership") ||
    query.includes("franchise") ||
    query.includes("partner") ||
    query.includes("distributor") ||
    query.includes("sub-dealership") ||
    query.includes("investment") ||
    query.includes("apply") ||
    query.includes("criteria") ||
    query.includes("show-room") ||
    query.includes("showroom")
  ) {
    let tiers = "Sub-Dealership, Dealership, and Distributor opportunities available.";
    let variants = "Investment starts from ₹5 Lakh depending upon partnership type. Packages include physical vehicles, marketing kits, CRM system, and training support.";
    
    if (dealershipProgram && dealershipProgram.partnerTiers) {
      tiers = dealershipProgram.partnerTiers.map(t => `${t.tier} (Space: ${t.shopShowroomSpace_sqft} sqft, Investment: ${t.investmentCapacity})`).join("; ");
    }
    if (dealershipProgram && dealershipProgram.revenueModel_variantA) {
      variants = `Investment Options: One-time entry starts at ${dealershipProgram.revenueModel_variantA.dealerInvestment}. Includes: ${dealershipProgram.revenueModel_variantA.includes.join(", ")}. Support provided: ${dealershipProgram.revenueModel_variantA.dealerSupportSystem.join(", ")}.`;
    }

    contextParts.push(`--- DEALERSHIP PROGRAM & PARTNERSHIPS ---
Opportunities: ${tiers}
Details: ${variants}
Dealership Criteria: Shop space on main road, GST & Trade License mandatory, basic service setup, and staff of 2-10 employees.`);
  }

  // 3. Battery Technology / Charging / Capacity / Exide / Partner
  if (
    query.includes("battery") ||
    query.includes("charge") ||
    query.includes("charging") ||
    query.includes("exide") ||
    query.includes("capacity") ||
    query.includes("range") ||
    query.includes("km") ||
    query.includes("eastman") ||
    query.includes("controller") ||
    query.includes("motor")
  ) {
    let batteryDetails = "Exide Industries Ltd. is our trusted battery partner. Standard capacity is 135Ah (48V or 60V). Range is 80-100 km per charge.";
    let chargingDetails = "Charge at home or office overnight using standard sockets — no expensive charging station needed.";
    
    if (companyProfile.batteryTechnology) {
      batteryDetails = `Partner: ${companyProfile.batteryTechnology.partner} (${companyProfile.batteryTechnology.partnerNote}). Capacity: ${companyProfile.batteryTechnology.capacity_Ah}Ah (${companyProfile.batteryTechnology.system_V}V). Range: ${companyProfile.batteryTechnology.rangePerCharge_km} km per charge.`;
      chargingDetails = companyProfile.batteryTechnology.chargingNote;
    }

    contextParts.push(`--- BATTERY TECHNOLOGY & RANGE ---
Details: ${batteryDetails}
Charging instructions: ${chargingDetails}`);
  }

  // 4. Running Cost / Cost / Save / Savings / Expense
  if (
    query.includes("cost") ||
    query.includes("running cost") ||
    query.includes("saving") ||
    query.includes("savings") ||
    query.includes("expense") ||
    query.includes("petrol") ||
    query.includes("diesel") ||
    query.includes("price") ||
    query.includes("savings")
  ) {
    let costDetails = "RoadAxe EV running cost is ₹0.5 – ₹1 per km. Petrol/diesel vehicles cost ₹4 – ₹6 per km. Customers save up to 85% on operating expenses.";
    
    if (companyProfile.runningCostComparison) {
      costDetails = `RoadAxe EV running cost is ${companyProfile.runningCostComparison.roadAxeEV} per km, compared to petrol/diesel costing ${companyProfile.runningCostComparison.petrolDiesel} per km. This represents a ${companyProfile.runningCostComparison.fuelSavingsPercent} savings per km (saves around ${companyProfile.runningCostComparison.savingsPerKm} per km). Zero fuel bills.`;
    }

    contextParts.push(`--- RUNNING COST COMPARISON (EV vs Fuel) ---
Details: ${costDetails}`);
  }

  // 5. Company Profile / Founder / Location / Factory / Germany / German / Address
  if (
    query.includes("company") ||
    query.includes("factory") ||
    query.includes("location") ||
    query.includes("manufacture") ||
    query.includes("manufactured") ||
    query.includes("germany") ||
    query.includes("german") ||
    query.includes("bhubaneswar") ||
    query.includes("address") ||
    query.includes("about") ||
    query.includes("trust") ||
    query.includes("trusted") ||
    query.includes("who") ||
    query.includes("nandighosh")
  ) {
    contextParts.push(`--- COMPANY PROFILE & BACKGROUND ---
Legal Name: ${companyProfile.legalName}. Brand names: ${companyProfile.brandNames.join(", ")}.
Taglines: ${companyProfile.tagline}; ${companyProfile.brandTagline2}.
About: ${companyProfile.about.whoWeAre}
Germany connection (R&D): ${companyProfile.about.ourCommitment} (German Axe Group engineers partner)
Factory / Assembling location: ${companyProfile.manufacturing.location}. R&D partner: ${companyProfile.manufacturing.rndPartner}.
Head office address: ${companyProfile.presence.headOffice}. Branch network: ${companyProfile.presence.branchNetwork.join(", ")}.
Addresses: ${companyProfile.addresses.join("; ")}
Trusted by client logos: ${companyProfile.trustedBy.join(", ")}`);
  }

  // 6. After Sales Service & Warranty / Repair / Controller / Motor
  if (
    query.includes("service") ||
    query.includes("support") ||
    query.includes("warranty") ||
    query.includes("repair") ||
    query.includes("controller") ||
    query.includes("motor") ||
    query.includes("painting")
  ) {
    let warrantyDetails = "Warranty covers German motor & controller, Exide/Eastman battery, and EDM painting (5 years life).";
    let serviceDetails = "After sales support includes 24 hours sundown rule, doorstep service, and 6 hours breakdown response time.";
    
    if (companyProfile.warranty) {
      warrantyDetails = `Warranty details: Motor & Controller: ${companyProfile.warranty.motorAndController}; Battery: ${companyProfile.warranty.battery}; Painting: ${companyProfile.warranty.painting}.`;
    }
    if (companyProfile.afterSalesService) {
      serviceDetails = `After sales service details: Support rule: ${companyProfile.afterSalesService.supportRule}; Doorstep Service: ${companyProfile.afterSalesService.doorstepService ? "Yes" : "No"}; Breakdown response time: ${companyProfile.afterSalesService.breakdownResponseTime}.`;
    }

    contextParts.push(`--- WARRANTY & AFTER SALES SERVICE ---
${warrantyDetails}
${serviceDetails}`);
  }

  // 7. E-Golf Carts / Buggies (2, 4, 6, 8-seater models)
  if (
    query.includes("golf cart") ||
    query.includes("buggy") ||
    query.includes("buggies") ||
    query.includes("2 seater") ||
    query.includes("2-seater") ||
    query.includes("4 seater") ||
    query.includes("4-seater") ||
    query.includes("6 seater") ||
    query.includes("6-seater") ||
    query.includes("8 seater") ||
    query.includes("8-seater") ||
    query.includes("resort")
  ) {
    contextParts.push(`--- E-GOLF CARTS & BUGGIES (2, 4, 6, 8-SEATER MODELS) ---
- Roadx 2-Seater E-Golf Cart (Buggy): 1200W motor, 48V 135Ah Lead Acid battery, +25 km/h top speed, 2 seating capacity, White color. Ideal for golf courses, resorts, campuses, and personal use.
- Roadx 4-Seater E-Golf Cart (Buggy): 1200W motor, 48V 135Ah Lead Acid battery, +25 km/h top speed, 4 seating capacity, White with light blue canopy. Ideal for resorts and private estates.
- Roadx 6-Seater E-Golf Cart (Buggy): 1200W motor, 60V 135Ah Lead Acid battery, +25 km/h top speed, 6 seating capacity, White color. Ideal for resorts and campuses.
- Roadx 8-Seater E-Golf Cart (Buggy): 1200W motor, 60V 135Ah Lead Acid battery, +25 km/h top speed, 8 seating capacity, Yellow color. Ideal for resorts and recreational spaces.`);
  }

  return contextParts.join("\n\n");
}

module.exports = {
  routeKnowledge
};
