// test_child.js
require("dotenv").config();
const axios = require("axios");

// Inject delay to simulate processing time
axios.post = async (url, data, config) => {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return { data: { success: true } };
};

require("./index.js");
