// School Bus Fleet Maintenance Tracker - Google Apps Script Backend
// Store this file as Code.gs in Google Apps Script.

// ==========================================
// CONFIGURATION & SETUP
// ==========================================

// If the script is container-bound, it automatically uses the active sheet.
// If standalone, or if you want to force a specific sheet, set the ID in Script Properties: "SPREADSHEET_ID"
function getSpreadsheet() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty("SPREADSHEET_ID");
  if (sheetId) {
    try {
      return SpreadsheetApp.openById(sheetId);
    } catch(e) {
      // If the spreadsheet was deleted or access lost, fall through to recreate
    }
  }
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) return ss;
  } catch (e) {}
  
  // Auto-create database spreadsheet if running standalone and no ID set
  var newSs = SpreadsheetApp.create("School Bus Fleet Database");
  props.setProperty("SPREADSHEET_ID", newSs.getId());
  return newSs;
}

// Initialize tables (sheets) if they don't exist
function initDatabase() {
  var ss = getSpreadsheet();
  
  var sheets = {
    "Buses": ["id", "registration_no", "nickname", "driver_name", "fuel_type", "status", "make", "year", "engine_no", "chassis_no", "seating", "insurance_provider", "insurance_policy", "insurance_expiry", "pucc_no", "pucc_expiry", "tax_receipt", "tax_expiry", "fitness_expiry", "permit_no", "permit_expiry", "financer", "emi_due_date", "emi_paid", "emi_total"],
    "KmEntries": ["id", "bus_id", "date", "reading", "prev_reading", "distance_run", "note"],
    "FuelEntries": ["id", "bus_id", "date", "litres", "amount_paid", "odometer", "vendor"],
    "MaintenanceEntries": ["id", "bus_id", "date", "description", "cost", "vendor", "category", "next_due_date", "next_due_km"],
    "DeviceTokens": ["token", "device_info", "last_updated"]
  };
  
  for (var name in sheets) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(sheets[name]);
      // Format header row
      sheet.getRange(1, 1, 1, sheets[name].length).setFontWeight("bold").setBackground("#e0f2f1");
    }
  }
}

// Helper to convert sheet rows into array of objects
function getSheetData(sheetName) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return []; // Only header
  
  var headers = data[0];
  var rows = [];
  
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j];
    }
    rows.push(obj);
  }
  return rows;
}

// Helper to write objects to sheet
function appendRowData(sheetName, obj) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return;
  
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var row = [];
  for (var i = 0; i < headers.length; i++) {
    row.push(obj[headers[i]] || "");
  }
  sheet.appendRow(row);
}

// ==========================================
// API ROUTING (HTTP GET & POST)
// ==========================================

function doGet(e) {
  // CORS preflight and access support
  var action = e.parameter.action;
  
  if (!action) {
    // If no action parameters, serve frontend HTML (useful for single-file deployment)
    try {
      return HtmlService.createTemplateFromFile('index')
        .evaluate()
        .setTitle('School Bus Fleet Tracker')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    } catch(err) {
      return ContentService.createTextOutput("Frontend build not loaded in script. Please deploy frontend or use API mode. Error: " + err.message);
    }
  }
  
  var result;
  try {
    initDatabase(); // Auto-init if needed
    
    switch (action) {
      case "getBuses":
        result = { success: true, data: getSheetData("Buses") };
        break;
      case "getKmEntries":
        result = { success: true, data: getSheetData("KmEntries") };
        break;
      case "getFuelEntries":
        result = { success: true, data: getSheetData("FuelEntries") };
        break;
      case "getMaintenanceEntries":
        result = { success: true, data: getSheetData("MaintenanceEntries") };
        break;
      default:
        result = { success: false, error: "Invalid action" };
    }
  } catch (err) {
    result = { success: false, error: err.message };
  }
  
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var result;
  try {
    initDatabase();
    
    var postData;
    if (e.postData && e.postData.contents) {
      postData = JSON.parse(e.postData.contents);
    } else {
      throw new Error("No post body data found");
    }
    
    var action = postData.action;
    var data = postData.data;
    
    switch (action) {
      case "saveBuses":
        result = saveBusesTransaction(data);
        break;
      case "saveDailyKm":
        result = saveDailyKmTransaction(data);
        break;
      case "addFuel":
        result = addFuelTransaction(data);
        break;
      case "addMaintenance":
        result = addMaintenanceTransaction(data);
        break;
      case "registerToken":
        result = registerDeviceToken(data);
        break;
      default:
        result = { success: false, error: "Invalid post action: " + action };
    }
  } catch (err) {
    result = { success: false, error: err.message };
  }
  
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==========================================
// DATABASE TRANSACTIONS & VALIDATIONS
// ==========================================

function saveBusesTransaction(busList) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName("Buses");
  
  // Clear all data below header and rebuild
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
  }
  
  for (var i = 0; i < busList.length; i++) {
    appendRowData("Buses", busList[i]);
  }
  
  return { success: true, message: "Bus Master updated successfully" };
}

function saveDailyKmTransaction(payload) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName("KmEntries");
  var dateStr = payload.date; // YYYY-MM-DD
  var entries = payload.entries; // Array of {bus_id, opening_km, closing_km, distance_run, note}
  
  var existingData = sheet.getDataRange().getValues();
  var headers = existingData[0];
  var dateColIdx = headers.indexOf("date");
  var busColIdx = headers.indexOf("bus_id");
  
  if (dateColIdx === -1 || busColIdx === -1) {
    throw new Error("Invalid columns in KmEntries sheet");
  }
  
  // Create a map of existing row indices by bus_id for this date
  var existingRowsMap = {};
  for (var i = 1; i < existingData.length; i++) {
    var rowDate = Utilities.formatDate(new Date(existingData[i][dateColIdx]), Session.getScriptTimeZone(), "yyyy-MM-dd");
    var rowBus = existingData[i][busColIdx];
    if (rowDate === dateStr) {
      existingRowsMap[rowBus] = i + 1; // 1-indexed row number
    }
  }
  
  for (var j = 0; j < entries.length; j++) {
    var entry = entries[j];
    
    // Soft validation
    if (entry.prev_reading > 0 && entry.reading < entry.prev_reading) {
      throw new Error("Validation Error: Reading cannot be less than previous reading for Bus " + entry.bus_id);
    }
    
    var record = {
      id: entry.id || "KM-" + Utilities.getUuid(),
      bus_id: entry.bus_id,
      date: dateStr,
      reading: entry.reading,
      prev_reading: entry.prev_reading,
      distance_run: entry.distance_run,
      note: entry.note || ""
    };
    
    var rowNum = existingRowsMap[entry.bus_id];
    if (rowNum) {
      // Update existing row
      for (var k = 0; k < headers.length; k++) {
        var val = record[headers[k]];
        sheet.getRange(rowNum, k + 1).setValue(val !== undefined ? val : "");
      }
    } else {
      // Append new row
      appendRowData("KmEntries", record);
    }
  }
  
  return { success: true, message: "KM entries saved successfully" };
}

function addFuelTransaction(entry) {
  var record = {
    id: "FL-" + Utilities.getUuid(),
    bus_id: entry.bus_id,
    date: entry.date,
    litres: Number(entry.litres),
    amount_paid: Number(entry.amount_paid),
    odometer: entry.odometer ? Number(entry.odometer) : "",
    vendor: entry.vendor || ""
  };
  
  appendRowData("FuelEntries", record);
  return { success: true, data: record };
}

function addMaintenanceTransaction(entry) {
  var record = {
    id: "MT-" + Utilities.getUuid(),
    bus_id: entry.bus_id,
    date: entry.date,
    description: entry.description,
    cost: Number(entry.cost),
    vendor: entry.vendor || "",
    category: entry.category,
    next_due_date: entry.next_due_date || "",
    next_due_km: entry.next_due_km ? Number(entry.next_due_km) : ""
  };
  
  appendRowData("MaintenanceEntries", record);
  return { success: true, data: record };
}

function registerDeviceToken(payload) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName("DeviceTokens");
  var token = payload.token;
  
  var existingData = sheet.getDataRange().getValues();
  var found = false;
  
  for (var i = 1; i < existingData.length; i++) {
    if (existingData[i][0] === token) {
      // Update timestamp and details
      sheet.getRange(i + 1, 2).setValue(payload.device_info || "");
      sheet.getRange(i + 1, 3).setValue(new Date().toISOString());
      found = true;
      break;
    }
  }
  
  if (!found) {
    sheet.appendRow([token, payload.device_info || "", new Date().toISOString()]);
  }
  
  return { success: true, message: "Token registered successfully" };
}

// ==========================================
// DAILY SUMMARY TRIGGER & PUSH NOTIFICATIONS
// ==========================================

function runDailySummaryTrigger() {
  try {
    initDatabase();
    
    // 1. Calculate today's summary statistics
    var todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    var buses = getSheetData("Buses");
    var kmEntries = getSheetData("KmEntries");
    var fuelEntries = getSheetData("FuelEntries");
    var maintEntries = getSheetData("MaintenanceEntries");
    
    var activeBuses = buses.filter(function(b) { return b.status === "Active"; });
    var todayKms = kmEntries.filter(function(k) {
      var kDate = Utilities.formatDate(new Date(k.date), Session.getScriptTimeZone(), "yyyy-MM-dd");
      return kDate === todayStr;
    });
    
    var busesRanCount = todayKms.filter(function(k) { return Number(k.distance_run) > 0; }).length;
    var totalKmToday = todayKms.reduce(function(sum, k) { return sum + Number(k.distance_run); }, 0);
    var avgMileage = busesRanCount > 0 ? (totalKmToday / busesRanCount).toFixed(1) : 0;
    
    var todayFuels = fuelEntries.filter(function(f) {
      var fDate = Utilities.formatDate(new Date(f.date), Session.getScriptTimeZone(), "yyyy-MM-dd");
      return fDate === todayStr;
    });
    var fuelSpent = todayFuels.reduce(function(sum, f) { return sum + Number(f.amount_paid); }, 0);
    
    var todayMaints = maintEntries.filter(function(m) {
      var mDate = Utilities.formatDate(new Date(m.date), Session.getScriptTimeZone(), "yyyy-MM-dd");
      return mDate === todayStr;
    });
    var repairsLogged = todayMaints.length;
    
    // Construct message body
    // "Today: 8/9 buses ran · Avg mileage 142 km · Fuel spent ₹3,200 · 1 repair logged."
    var title = "Daily Operations Summary";
    var body = "Today: " + busesRanCount + "/" + activeBuses.length + " buses ran · " +
               "Avg " + avgMileage + " km · " +
               "Fuel ₹" + fuelSpent.toLocaleString("en-IN") + " · " +
               repairsLogged + " repair" + (repairsLogged !== 1 ? "s" : "") + " logged.";
               
    // 2. Fetch device tokens
    var tokens = getSheetData("DeviceTokens").map(function(t) { return t.token; });
    if (tokens.length === 0) {
      Logger.log("No device tokens registered. Skipping push notifications.");
      return;
    }
    
    // 3. Send via Firebase Cloud Messaging
    sendPushNotifications(tokens, title, body);
  } catch (err) {
    Logger.log("Error running daily summary trigger: " + err.message);
  }
}

function sendPushNotifications(tokens, title, body) {
  var props = PropertiesService.getScriptProperties();
  var serviceAccountJson = props.getProperty("FIREBASE_SERVICE_ACCOUNT");
  var projectId = props.getProperty("FIREBASE_PROJECT_ID");
  
  if (!serviceAccountJson || !projectId) {
    Logger.log("Firebase config missing in Script Properties. Summary: " + body);
    return;
  }
  
  var serviceAccount = JSON.parse(serviceAccountJson);
  var accessToken = getFcmAccessToken(serviceAccount);
  
  for (var i = 0; i < tokens.length; i++) {
    var token = tokens[i];
    var url = "https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send";
    
    var payload = {
      message: {
        token: token,
        notification: {
          title: title,
          body: body
        },
        webpush: {
          headers: {
            Urgency: "high"
          },
          notification: {
            body: body,
            icon: "/icons/icon-192.png",
            badge: "/icons/badge-72.png",
            click_action: "/"
          }
        }
      }
    };
    
    var options = {
      method: "POST",
      contentType: "application/json",
      headers: {
        Authorization: "Bearer " + accessToken
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };
    
    var response = UrlFetchApp.fetch(url, options);
    Logger.log("FCM Response for token " + token.substring(0, 10) + "... : " + response.getContentText());
  }
}

// Generate OAuth2 Access Token using RS256 signing of JWT in Apps Script
function getFcmAccessToken(serviceAccount) {
  var header = {
    alg: "RS256",
    typ: "JWT"
  };
  
  var now = Math.floor(Date.now() / 1000);
  var claim = {
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now
  };
  
  var headerBase64 = base64UrlEncode(JSON.stringify(header));
  var claimBase64 = base64UrlEncode(JSON.stringify(claim));
  var signatureInput = headerBase64 + "." + claimBase64;
  
  var privateKey = serviceAccount.private_key;
  var signatureBytes = Utilities.computeRsaSha256Signature(signatureInput, privateKey);
  var signatureBase64 = base64UrlEncodeBytes(signatureBytes);
  
  var jwt = signatureInput + "." + signatureBase64;
  
  var response = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    contentType: "application/x-www-form-urlencoded",
    payload: {
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt
    }
  });
  
  var result = JSON.parse(response.getContentText());
  return result.access_token;
}

// Base64 Web Safe Encoding Helpers
function base64UrlEncode(string) {
  var bytes = Utilities.newBlob(string).getBytes();
  return base64UrlEncodeBytes(bytes);
}

function base64UrlEncodeBytes(bytes) {
  var base64 = Utilities.base64Encode(bytes);
  return base64.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
