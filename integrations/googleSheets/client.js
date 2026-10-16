const fs = require("fs");
const path = require("path");
const { logInfo, logError } = require("../../services/logger");

const MOCK_DB_FILE = path.join(__dirname, "../../google_sheets_mock_db.json");

// Environment variables
const SHEET_ID = process.env.GOOGLE_SHEET_ID;
const CLIENT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const PRIVATE_KEY = process.env.GOOGLE_PRIVATE_KEY;

// Check if sheets credentials are fully loaded
const hasCredentials = !!(SHEET_ID && CLIENT_EMAIL && PRIVATE_KEY);

/**
 * Initialize local mock file database if it doesn't exist
 */
function initMockDb() {
  if (!fs.existsSync(MOCK_DB_FILE)) {
    fs.writeFileSync(MOCK_DB_FILE, JSON.stringify({
      leads: [],
      conversations: [],
      analytics: [],
      executives: []
    }, null, 2), "utf8");
  }
}

/**
 * Append row to local mock file database
 */
async function appendMockRow(sheetName, rowData) {
  initMockDb();
  try {
    const data = JSON.parse(fs.readFileSync(MOCK_DB_FILE, "utf8") || "{}");
    if (!data[sheetName]) data[sheetName] = [];
    
    data[sheetName].push({
      ...rowData,
      _rowId: `${sheetName}_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toISOString()
    });
    
    fs.writeFileSync(MOCK_DB_FILE, JSON.stringify(data, null, 2), "utf8");
    logInfo(`[GoogleSheets Mock] Appended row to tab: ${sheetName}`, { rowData });
    return data[sheetName][data[sheetName].length - 1]._rowId;
  } catch (err) {
    logError(`[GoogleSheets Mock] Failed to write to mock database`, err);
    throw err;
  }
}

/**
 * Update row in local mock file database
 */
async function updateMockRow(sheetName, searchKey, searchValue, updates) {
  initMockDb();
  try {
    const data = JSON.parse(fs.readFileSync(MOCK_DB_FILE, "utf8") || "{}");
    if (!data[sheetName]) return false;

    // Headers translation mapping for mock columns mapping indexes to schema keys
    const headersMap = {
      leads: ["leadId", "date", "name", "phone", "source", "campaign", "product", "executive", "status", "lastReply", "notes"],
      conversation: ["timestamp", "leadId", "direction", "text", "type", "status"],
      analytics: ["metric", "value", "description"],
      executives: ["name", "phone", "active", "currentLoad", "specialization"]
    };

    const headers = headersMap[sheetName] || [];
    const normalizedUpdates = {};

    for (const [key, val] of Object.entries(updates)) {
      const idx = parseInt(key, 10);
      if (!isNaN(idx) && headers[idx]) {
        normalizedUpdates[headers[idx]] = val;
      } else {
        normalizedUpdates[key] = val;
      }
    }
    
    const index = data[sheetName].findIndex(row => row[searchKey] === searchValue);
    if (index !== -1) {
      data[sheetName][index] = {
        ...data[sheetName][index],
        ...normalizedUpdates,
        updatedAt: new Date().toISOString()
      };
      fs.writeFileSync(MOCK_DB_FILE, JSON.stringify(data, null, 2), "utf8");
      logInfo(`[GoogleSheets Mock] Updated row in tab: ${sheetName}`, { searchValue, updates: normalizedUpdates });
      return true;
    }
    return false;
  } catch (err) {
    logError(`[GoogleSheets Mock] Failed to update mock database`, err);
    throw err;
  }
}

/**
 * Authenticate with Google Sheets API if credentials are present.
 * Returns null if not configured or if googleapis package is missing.
 */
async function getSheetsInstance() {
  if (!hasCredentials) {
    logInfo("[GoogleSheets] Credentials not set. Running in MOCK file fallback mode.");
    return null;
  }
  try {
    // Dynamic import to avoid crash if googleapis package is not installed
    const { google } = require("googleapis");
    
    const auth = new google.auth.JWT(
      CLIENT_EMAIL,
      null,
      PRIVATE_KEY.replace(/\\n/g, "\n"),
      ["https://www.googleapis.com/auth/spreadsheets"]
    );
    
    const sheets = google.sheets({ version: "v4", auth });
    return sheets;
  } catch (err) {
    logError("[GoogleSheets] Failed to initialize Google Sheets API client (likely googleapis package is not installed). Running in mock mode.", err);
    return null;
  }
}

/**
 * Append row to the target sheet
 */
async function appendRow(sheetName, values) {
  const sheets = await getSheetsInstance();
  if (!sheets) {
    // Convert array values to key-value row for mock DB
    const keys = {
      Leads: ["leadId", "date", "name", "phone", "source", "campaign", "product", "executive", "status", "lastReply", "notes"],
      Conversation: ["timestamp", "leadId", "direction", "text", "type", "status"],
      Analytics: ["metric", "value", "description"],
      Executives: ["name", "phone", "active", "currentLoad", "specialization"]
    }[sheetName] || [];
    
    const rowObj = {};
    keys.forEach((key, i) => {
      rowObj[key] = values[i] !== undefined ? values[i] : null;
    });
    
    return await appendMockRow(sheetName.toLowerCase(), rowObj);
  }

  try {
    const range = `${sheetName}!A:A`;
    const response = await sheets.spreadsheets.values.append({
      spreadsheetId: SHEET_ID,
      range,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [values]
      }
    });
    
    // Extract row index number as GoogleSheets row ID
    const updatedRange = response.data.updates.updatedRange; // e.g. "Leads!A5:K5"
    const match = updatedRange.match(/A(\d+):/);
    const rowIndex = match ? match[1] : null;
    
    logInfo(`[GoogleSheets] Appended row to ${sheetName} on Google Sheets`, { rowIndex });
    return rowIndex;
  } catch (err) {
    logError(`[GoogleSheets] Failed to append row to Google Sheets ${sheetName}`, err);
    throw err;
  }
}

/**
 * Update cell/row matching a search key column value
 */
async function updateRow(sheetName, searchKeyColumnIndex, searchValue, updatesMap) {
  // column index: 0 = A, 1 = B, etc.
  const sheets = await getSheetsInstance();
  if (!sheets) {
    // Mock DB maps to lowercase keys
    const searchKeys = {
      Leads: "leadId",
      Conversation: "leadId",
      Analytics: "metric",
      Executives: "phone"
    };
    const keyName = searchKeys[sheetName] || "leadId";
    return await updateMockRow(sheetName.toLowerCase(), keyName, searchValue, updatesMap);
  }

  try {
    // 1. Fetch search column to locate matching row index
    const colLetter = String.fromCharCode(65 + searchKeyColumnIndex);
    const range = `${sheetName}!${colLetter}:${colLetter}`;
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range
    });
    
    const values = response.data.values || [];
    let rowIndex = -1;
    for (let i = 0; i < values.length; i++) {
      if (values[i][0] === String(searchValue)) {
        rowIndex = i + 1; // 1-indexed
        break;
      }
    }

    if (rowIndex === -1) {
      logInfo(`[GoogleSheets] Row containing search value ${searchValue} not found in ${sheetName}`);
      return false;
    }

    // 2. Perform updates for columns specified in updatesMap (columnIndex => newValue)
    for (const [colIndex, value] of Object.entries(updatesMap)) {
      const updateColLetter = String.fromCharCode(65 + parseInt(colIndex));
      const cellRange = `${sheetName}!${updateColLetter}${rowIndex}`;
      await sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: cellRange,
        valueInputOption: "RAW",
        requestBody: {
          values: [[value]]
        }
      });
    }
    
    logInfo(`[GoogleSheets] Updated row ${rowIndex} in ${sheetName} for search value ${searchValue}`);
    return true;
  } catch (err) {
    logError(`[GoogleSheets] Failed to update row in ${sheetName} for search value ${searchValue}`, err);
    throw err;
  }
}

module.exports = {
  appendRow,
  updateRow,
  hasCredentials
};
