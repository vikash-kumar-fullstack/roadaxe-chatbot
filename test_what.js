import axios from "axios";

const token = process.env.WHATSAPP_TOKEN;
const phoneNumberId = "993463297174386";

async function send() {
  const res = await axios.post(
    `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
    {
      messaging_product: "whatsapp",
      to: "918858681015", // YOUR PERSONAL NUMBER
      type: "template",
      template: {
        name: "hello_world",
        language: { code: "en_US" }
      }
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    }
  );

  console.log(res.data);
}

send();
