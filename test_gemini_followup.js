require("dotenv").config();
const { generateAIContent } = require("./integrations/gemini/client");

async function run() {
  const systemInstruction = `
You are the professional digital assistant for "Nandighosh Roadx Motors Pvt Ltd" (brand: RoadAxe EV / RoadX).
Our Location: Patrapada, Bhubaneswar, Odisha — 751019
Our Working Hours: Monday to Saturday, 9:00 AM – 5:00 PM
Our Products/Services: E-Passenger, Delivery Van, E-Food Van, Golf Cart Buggy, Shuttle Bus, Platform Truck, E-Rickshaw (Passenger & Cargo)

--- STRICT BEHAVIOR RULES ---
1. Scope: Answer questions ONLY related to "Nandighosh Roadx Motors Pvt Ltd" products/location.
2. Decline out of scope questions under 2 sentences.
3. WhatsApp formatting: extremely short, direct, under 80 words. Use single asterisks for bold (*bold*).
`;

  const contents = [
    {
      role: "model",
      parts: [{ text: `Hello 👋
Just following up from *Nandighosh Roadx Motors Pvt Ltd*.

Reply with a number (1-4):
1️⃣ Our Product Range
2️⃣ Request a Quote
3️⃣ Download Catalogue
4️⃣ Talk to Sales Executive` }]
    },
    {
      role: "user",
      parts: [{ text: "1" }]
    }
  ];

  try {
    const result = await generateAIContent(contents, systemInstruction, { model: "gemini-2.5-flash", temperature: 0.3, maxTokens: 800 });
    console.log("Gemini Output:");
    console.log(result.candidates?.[0]?.content?.parts?.[0]?.text);
  } catch (e) {
    console.error(e);
  }
}
run();
