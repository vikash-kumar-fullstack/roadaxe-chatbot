const { sendInteractiveButtons, sendInteractiveList } = require("../whatsapp");

/**
 * Format options into Meta-compatible reply buttons.
 */
async function renderFlowButtons(to, bodyText, options = [], headerText = "", footerText = "") {
  const formattedButtons = options.map(opt => ({
    id: opt.id,
    title: opt.label.substring(0, 20) // Meta limit: 20 chars
  }));

  return sendInteractiveButtons(to, bodyText, formattedButtons, headerText, footerText);
}

/**
 * Format options into Meta-compatible list messages.
 */
async function renderFlowList(to, bodyText, buttonText, options = [], titleText = "", footerText = "") {
  // If options exceed 10 rows, Meta will reject. 
  // We partition options into sections. If they contain categorizations, we handle them.
  // For the default VEHICLE_CATEGORY list:
  let sections = [];

  let listButtonText = buttonText || "Choose Option";
  if (listButtonText.length > 20) {
    if (listButtonText.toLowerCase().includes("category")) {
      listButtonText = "Choose Category";
    } else if (listButtonText.toLowerCase().includes("model")) {
      listButtonText = "Choose Model";
    } else {
      listButtonText = listButtonText.substring(0, 20);
    }
  }

  if (options.some(opt => opt.id.startsWith("CAT_"))) {
    sections = [
      {
        title: "Available Categories",
        rows: options.map(opt => ({
          id: opt.id,
          title: opt.label.substring(0, 24),
          description: opt.description ? opt.description.substring(0, 72) : ""
        }))
      }
    ];
  } else {
    // Default flat list structure under single section
    sections = [
      {
        title: titleText || "Please Select",
        rows: options.map(opt => ({
          id: opt.id,
          title: opt.label.substring(0, 24),
          description: opt.description ? opt.description.substring(0, 72) : ""
        }))
      }
    ];
  }

  return sendInteractiveList(to, bodyText, listButtonText, sections, titleText, footerText);
}

module.exports = {
  renderFlowButtons,
  renderFlowList
};
