// School Bus Fleet Maintenance Tracker - Core Frontend Logic
// Single-reading KM model + Compliance Tracker

// ==========================================
// STATE & CONFIG
// ==========================================
let ADMIN_PIN = localStorage.getItem("ADMIN_PIN") || "1234";

const state = {
  activeView: "km-entry",
  buses: [],
  kmEntries: [],      // { id, bus_id, date, reading, prev_reading, distance_run, note }
  fuelEntries: [],
  maintEntries: [],
  selectedKmDate: new Date().toISOString().split("T")[0],
  adminAuthorized: false,
  apiBaseUrl: ""
};

// ==========================================
// UI ELEMENTS
// ==========================================
const el = {
  navItems: document.querySelectorAll(".nav-item"),
  views: document.querySelectorAll(".view-section"),
  authBadge: document.getElementById("auth-badge"),
  authBadgeText: document.getElementById("auth-badge-text"),
  adminLoginBtn: document.getElementById("admin-login-btn"),
  adminLogoutBtn: document.getElementById("admin-logout-btn"),
  loader: document.getElementById("global-loader"),
  toastContainer: document.getElementById("toast-container"),

  // KM
  kmDateInput: document.getElementById("km-date"),
  kmGridBody: document.getElementById("km-grid-body"),
  kmSaveBtn: document.getElementById("save-km-btn"),
  kmSaveStatus: document.getElementById("km-save-status"),

  // Fuel
  fuelForm: document.getElementById("fuel-form"),
  fuelBusSelect: document.getElementById("fuel-bus"),
  fuelTableBody: document.getElementById("fuel-table-body"),
  fuelDateInput: document.getElementById("fuel-date"),
  fuelOdoInput: document.getElementById("fuel-odo"),
  fuelLastInfo: document.getElementById("fuel-last-info"),
  fuelSort: document.getElementById("fuel-sort"),

  // Maintenance
  maintForm: document.getElementById("maint-form"),
  maintBusSelect: document.getElementById("maint-bus"),
  maintTableBody: document.getElementById("maint-table-body"),
  maintDateInput: document.getElementById("maint-date"),

  // Bus Master
  busForm: document.getElementById("bus-form"),
  busEditIdx: document.getElementById("bus-edit-idx"),
  busIdInput: document.getElementById("bus-id"),
  busRegInput: document.getElementById("bus-reg"),
  busNicknameInput: document.getElementById("bus-nickname"),
  busDriverInput: document.getElementById("bus-driver"),
  busFuelSelect: document.getElementById("bus-fuel-type"),
  busStatusSelect: document.getElementById("bus-status"),
  busMakeInput: document.getElementById("bus-make"),
  busYearInput: document.getElementById("bus-year"),
  busEngineInput: document.getElementById("bus-engine-no"),
  busChassisInput: document.getElementById("bus-chassis-no"),
  busSeatingInput: document.getElementById("bus-seating"),
  busInsuranceProvider: document.getElementById("bus-insurance-provider"),
  busInsurancePolicy: document.getElementById("bus-insurance-policy"),
  busInsuranceExpiry: document.getElementById("bus-insurance-expiry"),
  busPuccNo: document.getElementById("bus-pucc-no"),
  busPuccExpiry: document.getElementById("bus-pucc-expiry"),
  busTaxReceipt: document.getElementById("bus-tax-receipt"),
  busTaxExpiry: document.getElementById("bus-tax-expiry"),
  busFitnessExpiry: document.getElementById("bus-fitness-expiry"),
  busPermitNo: document.getElementById("bus-permit-no"),
  busPermitExpiry: document.getElementById("bus-permit-expiry"),
  busFinancer: document.getElementById("bus-financer"),
  busEmiPaid: document.getElementById("bus-emi-paid"),
  busEmiTotal: document.getElementById("bus-emi-total"),
  busEmiDueDate: document.getElementById("bus-emi-due-date"),
  busTableBody: document.getElementById("bus-table-body"),
  busClearBtn: document.getElementById("bus-clear-btn"),

  // Admin Dashboard
  adminStartDate: document.getElementById("report-start-date"),
  adminEndDate: document.getElementById("report-end-date"),
  adminBusFilter: document.getElementById("report-bus-filter"),
  adminSummaryBody: document.getElementById("admin-summary-table-body"),
  registerPushBtn: document.getElementById("register-push-btn"),
  metricKm: document.getElementById("metric-total-km"),
  metricEff: document.getElementById("metric-avg-efficiency"),
  metricMaint: document.getElementById("metric-total-maint"),
  metricCostKm: document.getElementById("metric-cost-per-km"),

  // PIN
  pinModal: document.getElementById("pin-modal"),
  pinDigits: document.querySelectorAll(".pin-digit"),
  pinSubmit: document.getElementById("pin-submit-btn"),
  pinCancel: document.getElementById("pin-cancel-btn"),
  pinError: document.getElementById("pin-error-msg"),

  // Export
  exportKmBtn: document.getElementById("export-km-btn"),
  exportFuelBtn: document.getElementById("export-fuel-btn"),
  exportMaintBtn: document.getElementById("export-maint-btn"),

  // Settings
  settingApiUrl: document.getElementById("setting-api-url"),
  saveApiUrlBtn: document.getElementById("save-api-url-btn"),
  settingVapidKey: document.getElementById("setting-vapid-key"),
  saveVapidBtn: document.getElementById("save-vapid-btn"),
  settingCurrentPin: document.getElementById("setting-current-pin"),
  settingNewPin: document.getElementById("setting-new-pin"),
  changePinBtn: document.getElementById("change-pin-btn"),

  // Compliance
  complianceSummary: document.getElementById("compliance-summary-cards"),
  complianceBody: document.getElementById("compliance-table-body"),
  complianceDetails: document.getElementById("compliance-detail-cards")
};

let charts = { fuelCost: null, maintCat: null };

// ==========================================
// TOAST & LOADER
// ==========================================
function showToast(title, text, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  let icon = type === "success" ? "check-circle" : type === "warning" ? "alert-triangle" : type === "error" ? "alert-octagon" : "info";
  toast.innerHTML = `<i data-lucide="${icon}" style="width:1rem;height:1rem;flex-shrink:0;margin-top:0.1rem;"></i><div class="toast-body"><div class="toast-title">${title}</div><div class="toast-text">${text}</div></div>`;
  el.toastContainer.appendChild(toast);
  lucide.createIcons();
  const timer = setTimeout(() => toast.remove(), 4000);
  toast.addEventListener("click", () => { clearTimeout(timer); toast.remove(); });
}

function showLoader(show, text = "Loading...") {
  if (show) { el.loader.querySelector("p").innerText = text; el.loader.classList.remove("hidden"); el.loader.style.display = "flex"; }
  else { el.loader.classList.add("hidden"); el.loader.style.display = "none"; }
}

// ==========================================
// API CLIENT
// ==========================================
function detectApiUrl() {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") { state.apiBaseUrl = "http://localhost:3001/api"; }
  else { state.apiBaseUrl = localStorage.getItem("APPS_SCRIPT_URL") || ""; }
}

async function apiRequest(action, data = null, method = "GET") {
  if (!state.apiBaseUrl) {
    if (window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      const url = prompt("Enter your Google Apps Script Web App URL:");
      if (url && url.startsWith("https://script.google.com")) { localStorage.setItem("APPS_SCRIPT_URL", url); state.apiBaseUrl = url; }
      else { throw new Error("Apps Script URL is required."); }
    } else { throw new Error("API URL not configured."); }
  }
  showLoader(true, `Syncing ${action}...`);
  try {
    let url = state.apiBaseUrl;
    let options = { method: "GET", mode: "cors" };
    if (method === "GET") { url += `?action=${action}`; }
    else { options = { method: "POST", mode: "cors", body: JSON.stringify({ action, data }), headers: { "Content-Type": "text/plain;charset=utf-8" } }; }
    const response = await fetch(url, options);
    const result = await response.json();
    if (!result.success) throw new Error(result.error || "Server action failed");
    return result;
  } catch (err) { console.error(err); showToast("Sync Error", err.message, "error"); throw err; }
  finally { showLoader(false); }
}

async function syncDatabase() {
  try {
    const [busesRes, kmRes, fuelRes, maintRes] = await Promise.all([
      apiRequest("getBuses"), apiRequest("getKmEntries"), apiRequest("getFuelEntries"), apiRequest("getMaintenanceEntries")
    ]);
    state.buses = busesRes.data || [];
    state.kmEntries = kmRes.data || [];
    state.fuelEntries = fuelRes.data || [];
    state.maintEntries = maintRes.data || [];
    populateBusSelects();
    renderKmGrid();
    renderFuelTable();
    renderMaintTable();
    renderBusesTable();
    if (state.activeView === "admin" && state.adminAuthorized) renderDashboard();
    showToast("Sync Complete", "Database updated.");
  } catch (err) { console.warn("Sync failed."); }
}

// ==========================================
// NAVIGATION
// ==========================================
function initNavigation() {
  el.navItems.forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const target = item.getAttribute("data-view");
      if (item.classList.contains("admin-only") && !state.adminAuthorized) { openPinModal(target); return; }
      switchView(target);
    });
  });
}

function switchView(viewId) {
  state.activeView = viewId;
  el.navItems.forEach(item => item.classList.toggle("active", item.getAttribute("data-view") === viewId));
  el.views.forEach(v => { const vId = v.getAttribute("id").replace("view-", ""); v.classList.toggle("active", vId === viewId); });
  if (viewId === "admin" && state.adminAuthorized) renderDashboard();
  if (viewId === "history" && state.adminAuthorized) renderFullHistory("km");
  if (viewId === "compliance" && state.adminAuthorized) renderComplianceTracker();
}

// ==========================================
// ADMIN AUTH
// ==========================================
function initAdminAuth() {
  el.adminLoginBtn.addEventListener("click", () => openPinModal(null));
  el.adminLogoutBtn.addEventListener("click", () => {
    state.adminAuthorized = false; updateAdminUI(); switchView("km-entry");
    showToast("Locked", "Admin session ended.");
  });
  el.authBadge.addEventListener("click", () => {
    if (state.adminAuthorized) { state.adminAuthorized = false; updateAdminUI(); switchView("km-entry"); showToast("Locked", "Admin session ended."); }
    else openPinModal(null);
  });
}

function updateAdminUI() {
  const adminItems = document.querySelectorAll(".admin-only");
  if (state.adminAuthorized) {
    adminItems.forEach(i => i.style.display = "flex");
    el.adminLoginBtn.classList.add("hidden"); el.adminLogoutBtn.classList.remove("hidden");
    el.authBadgeText.innerText = "Admin Mode"; el.authBadge.style.background = "rgba(40, 167, 69, 0.3)";
  } else {
    adminItems.forEach(i => i.style.display = "none");
    el.adminLoginBtn.classList.remove("hidden"); el.adminLogoutBtn.classList.add("hidden");
    el.authBadgeText.innerText = "Staff Mode"; el.authBadge.style.background = "rgba(0,0,0,0.2)";
  }
}

let pendingAdminView = null;
function openPinModal(target) { pendingAdminView = target; el.pinModal.classList.remove("hidden"); el.pinDigits[0].focus(); }
function closePinModal() { el.pinModal.classList.add("hidden"); clearPin(); pendingAdminView = null; }
function clearPin() { el.pinDigits.forEach(d => d.value = ""); el.pinError.classList.add("hidden"); }

function initPinGate() {
  el.pinDigits.forEach((d, i) => {
    d.addEventListener("input", () => { if (d.value && i < 3) el.pinDigits[i + 1].focus(); });
    d.addEventListener("keydown", (e) => { if (e.key === "Backspace" && !d.value && i > 0) el.pinDigits[i - 1].focus(); if (e.key === "Enter") verifyPin(); });
  });
  el.pinSubmit.addEventListener("click", verifyPin);
  el.pinCancel.addEventListener("click", closePinModal);
}

function verifyPin() {
  let pin = ""; el.pinDigits.forEach(d => pin += d.value);
  if (pin === ADMIN_PIN) {
    state.adminAuthorized = true; updateAdminUI(); closePinModal();
    switchView(pendingAdminView || "admin");
    showToast("Access Granted", "Admin session authorized.", "success");
  } else { el.pinError.classList.remove("hidden"); clearPin(); el.pinDigits[0].focus(); }
}

// ==========================================
// BUS SELECT POPULATION
// ==========================================
function populateBusSelects() {
  const opts = state.buses.filter(b => b.status === "Active").map(b => `<option value="${b.id}">${b.id} (${b.nickname})</option>`).join("");
  el.fuelBusSelect.innerHTML = `<option value="">-- Choose Bus --</option>${opts}`;
  el.maintBusSelect.innerHTML = `<option value="">-- Choose Bus --</option>${opts}`;
  const all = state.buses.map(b => `<option value="${b.id}">${b.id} (${b.nickname})</option>`).join("");
  el.adminBusFilter.innerHTML = `<option value="all">-- All --</option>${all}`;
}

// ==========================================
// MODULE 1: DAILY KM LOG (SINGLE READING)
// ==========================================
function initDailyKmModule() {
  el.kmDateInput.value = state.selectedKmDate;
  el.kmDateInput.addEventListener("change", (e) => { state.selectedKmDate = e.target.value; renderKmGrid(); });
  el.kmSaveBtn.addEventListener("click", saveDailyKmLog);
}

// Get the most recent reading for a bus before the given date
function getPreviousReading(busId, dateStr) {
  const targetDate = new Date(dateStr);
  let best = null;
  state.kmEntries.forEach(entry => {
    if (entry.bus_id !== busId) return;
    const d = new Date(entry.date);
    if (d < targetDate) {
      if (!best || d > new Date(best.date)) best = entry;
    }
  });
  return best ? Number(best.reading) : 0;
}

// Get today's reading for a bus (if already logged)
function getTodayReading(busId, dateStr) {
  const entry = state.kmEntries.find(k => k.bus_id === busId && k.date === dateStr);
  return entry ? Number(entry.reading) : null;
}

function renderKmGrid() {
  const dateStr = state.selectedKmDate;
  const activeBuses = state.buses.filter(b => b.status === "Active");

  if (activeBuses.length === 0) {
    el.kmGridBody.innerHTML = `<div style="grid-column:span 6;text-align:center;padding:2rem;color:var(--text-muted);">No active buses. Add buses in Bus Master first.</div>`;
    return;
  }

  let html = "";
  activeBuses.forEach(bus => {
    const existing = state.kmEntries.find(k => k.bus_id === bus.id && k.date === dateStr);
    const prevReading = getPreviousReading(bus.id, dateStr);
    const todayReading = existing ? existing.reading : "";
    const distance = existing ? existing.distance_run : 0;
    const note = existing ? (existing.note || "") : "";

    html += `
      <div class="km-grid-row" data-bus-id="${bus.id}">
        <div class="km-cell-text">
          <strong>${bus.id}</strong>
          <span class="km-cell-badge active">Active</span>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.15rem;">${bus.nickname}</div>
        </div>
        <div class="km-cell-text">${bus.driver_name}</div>
        <div class="calc-cell km-prev-reading" style="color:var(--text-muted);font-weight:500;">${prevReading > 0 ? prevReading.toLocaleString() : '—'}</div>
        <div>
          <input type="number" class="km-grid-input km-today-reading" value="${todayReading}" data-bus="${bus.id}" data-prev="${prevReading}" placeholder="Enter reading">
        </div>
        <div class="calc-cell km-distance" id="dist-${bus.id}">${distance > 0 ? distance : '—'}</div>
        <div>
          <input type="text" class="km-grid-input km-note" value="${note}" data-bus="${bus.id}" placeholder="Add remark...">
        </div>
      </div>
    `;
  });

  el.kmGridBody.innerHTML = html;
  el.kmSaveStatus.innerText = "Local changes draft";
  bindGridEvents();
}

function bindGridEvents() {
  const rows = el.kmGridBody.querySelectorAll(".km-grid-row");
  rows.forEach(row => {
    const readingInput = row.querySelector(".km-today-reading");
    const distCell = row.querySelector(".km-distance");
    const prevReading = Number(readingInput.getAttribute("data-prev")) || 0;

    readingInput.addEventListener("input", () => {
      readingInput.classList.remove("invalid-cell", "warning-cell");
      if (!readingInput.value) { distCell.innerText = "—"; return; }
      const todayVal = Number(readingInput.value);
      if (prevReading > 0 && todayVal < prevReading) {
        readingInput.classList.add("invalid-cell");
        distCell.innerText = "Error";
      } else {
        const diff = prevReading > 0 ? todayVal - prevReading : 0;
        distCell.innerText = diff > 0 ? diff : "—";
        if (diff > 300) readingInput.classList.add("warning-cell");
      }
    });
  });

  // Keyboard nav
  const inputs = Array.from(el.kmGridBody.querySelectorAll("input"));
  inputs.forEach((input, idx) => {
    input.addEventListener("keydown", (e) => {
      const colW = 2; // reading + note per row
      const curRow = Math.floor(idx / colW);
      const totalRows = Math.floor(inputs.length / colW);
      let next = idx;
      if (e.key === "ArrowDown" && curRow < totalRows - 1) { next = idx + colW; e.preventDefault(); }
      else if (e.key === "ArrowUp" && curRow > 0) { next = idx - colW; e.preventDefault(); }
      else if (e.key === "Enter") { next = idx + 1; e.preventDefault(); }
      if (next !== idx && next < inputs.length) { inputs[next].focus(); inputs[next].select(); }
    });
  });
}

async function saveDailyKmLog() {
  const rows = el.kmGridBody.querySelectorAll(".km-grid-row");
  const entries = [];
  let hasError = false;

  rows.forEach(row => {
    const busId = row.getAttribute("data-bus-id");
    const readingInput = row.querySelector(".km-today-reading");
    const note = row.querySelector(".km-note").value;
    if (!readingInput.value) return;

    const reading = Number(readingInput.value);
    const prevReading = Number(readingInput.getAttribute("data-prev")) || 0;

    if (prevReading > 0 && reading < prevReading) {
      showToast("Validation", `Today's reading for ${busId} can't be less than previous reading (${prevReading}).`, "error");
      readingInput.focus();
      hasError = true;
      return;
    }

    entries.push({
      bus_id: busId,
      reading: reading,
      prev_reading: prevReading,
      distance_run: prevReading > 0 ? reading - prevReading : 0,
      note: note
    });
  });

  if (hasError) return;
  if (entries.length === 0) { showToast("Empty", "No readings entered.", "warning"); return; }

  try {
    await apiRequest("saveDailyKm", { date: state.selectedKmDate, entries }, "POST");
    entries.forEach(e => {
      const idx = state.kmEntries.findIndex(k => k.bus_id === e.bus_id && k.date === state.selectedKmDate);
      const record = { id: `KM-${e.bus_id}-${state.selectedKmDate}`, bus_id: e.bus_id, date: state.selectedKmDate, reading: e.reading, prev_reading: e.prev_reading, distance_run: e.distance_run, note: e.note };
      if (idx !== -1) state.kmEntries[idx] = record; else state.kmEntries.push(record);
    });
    el.kmSaveStatus.innerText = "All changes synced";
    showToast("Saved!", "Daily odometer log uploaded.", "success");
  } catch (err) { showToast("Save Failed", "Could not sync.", "error"); }
}

// ==========================================
// MODULE 2: FUEL LOG (with auto-odo)
// ==========================================
function initFuelModule() {
  el.fuelDateInput.value = new Date().toISOString().split("T")[0];
  el.fuelForm.addEventListener("submit", submitFuelReceipt);

  // Auto-fill odometer when bus is selected
  el.fuelBusSelect.addEventListener("change", () => {
    const busId = el.fuelBusSelect.value;
    const dateStr = el.fuelDateInput.value;
    if (!busId) { 
      el.fuelOdoInput.value = ""; 
      if(el.fuelLastInfo) el.fuelLastInfo.style.display = "none";
      return; 
    }
    // Try today's reading first, then most recent
    const todayReading = getTodayReading(busId, dateStr);
    if (todayReading !== null) { el.fuelOdoInput.value = todayReading; }
    else {
      const prev = getPreviousReading(busId, dateStr);
      el.fuelOdoInput.value = prev > 0 ? prev : "";
    }

    // Distance since last fuel
    if(el.fuelLastInfo) {
      const sortedFuel = [...state.fuelEntries].filter(f => f.bus_id === busId).sort((a,b) => new Date(b.date) - new Date(a.date));
      if (sortedFuel.length > 0) {
        const lastFuel = sortedFuel[0];
        const lastOdo = Number(lastFuel.odometer) || 0;
        const currentOdo = Number(el.fuelOdoInput.value) || 0;
        const dist = (currentOdo > 0 && lastOdo > 0 && currentOdo >= lastOdo) ? currentOdo - lastOdo : 0;
        el.fuelLastInfo.innerHTML = `<strong>Last Fueled:</strong> ${lastFuel.date}<br><strong>Distance Traveled:</strong> ${dist > 0 ? dist + ' km' : 'Unknown'}`;
        el.fuelLastInfo.style.display = "block";
      } else {
        el.fuelLastInfo.innerHTML = `<strong>No prior fuel logs found.</strong>`;
        el.fuelLastInfo.style.display = "block";
      }
    }
  });

  if (el.fuelSort) el.fuelSort.addEventListener("change", renderFuelTable);

  el.fuelDateInput.addEventListener("change", () => {
    // Re-trigger auto-fill when date changes
    if (el.fuelBusSelect.value) el.fuelBusSelect.dispatchEvent(new Event("change"));
  });
}

function renderFuelTable() {
  let sorted = [...state.fuelEntries];
  if (el.fuelSort && el.fuelSort.value === "bus") {
    sorted.sort((a, b) => {
      if (a.bus_id === b.bus_id) return new Date(b.date) - new Date(a.date);
      return a.bus_id.localeCompare(b.bus_id);
    });
  } else {
    sorted.sort((a, b) => new Date(b.date) - new Date(a.date));
  }
  sorted = sorted.slice(0, 20);
  if (sorted.length === 0) { el.fuelTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:2rem;">No fuel logs.</td></tr>`; return; }
  el.fuelTableBody.innerHTML = sorted.map(f => `<tr><td>${f.date}</td><td><strong>${f.bus_id}</strong></td><td>${Number(f.litres).toFixed(1)}</td><td>₹${Number(f.amount_paid).toLocaleString("en-IN")}</td><td>${f.odometer || "-"}</td><td>${f.vendor || "-"}</td></tr>`).join("");
}

async function submitFuelReceipt(e) {
  e.preventDefault();
  const payload = { date: el.fuelDateInput.value, bus_id: el.fuelBusSelect.value, litres: document.getElementById("fuel-litres").value, amount_paid: document.getElementById("fuel-cost").value, odometer: el.fuelOdoInput.value, vendor: document.getElementById("fuel-vendor").value };
  try {
    const res = await apiRequest("addFuel", payload, "POST");
    state.fuelEntries.push(res.data);
    renderFuelTable();
    el.fuelForm.reset();
    el.fuelDateInput.value = new Date().toISOString().split("T")[0];
    el.fuelOdoInput.value = "";
    showToast("Refuel Logged", "Receipt saved.", "success");
  } catch (err) { showToast("Error", "Failed to save fuel entry.", "error"); }
}

// ==========================================
// MODULE 3: MAINTENANCE
// ==========================================
function initMaintenanceModule() {
  el.maintDateInput.value = new Date().toISOString().split("T")[0];
  el.maintForm.addEventListener("submit", submitRepairLog);
}

function renderMaintTable() {
  const sorted = [...state.maintEntries].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 20);
  if (sorted.length === 0) { el.maintTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:2rem;">No repair logs.</td></tr>`; return; }
  el.maintTableBody.innerHTML = sorted.map(m => `<tr><td>${m.date}</td><td><strong>${m.bus_id}</strong></td><td><span class="km-cell-badge active">${m.category}</span></td><td>₹${Number(m.cost).toLocaleString("en-IN")}</td><td>${m.description}</td></tr>`).join("");
}

async function submitRepairLog(e) {
  e.preventDefault();
  const payload = { date: el.maintDateInput.value, bus_id: el.maintBusSelect.value, cost: document.getElementById("maint-cost").value, category: document.getElementById("maint-category").value, description: document.getElementById("maint-desc").value, vendor: document.getElementById("maint-vendor").value, next_due_date: document.getElementById("maint-due-date").value, next_due_km: document.getElementById("maint-due-km").value };
  try {
    const res = await apiRequest("addMaintenance", payload, "POST");
    state.maintEntries.push(res.data);
    renderMaintTable();
    el.maintForm.reset();
    el.maintDateInput.value = new Date().toISOString().split("T")[0];
    showToast("Repair Logged", "Record saved.", "success");
  } catch (err) { showToast("Error", "Failed to save.", "error"); }
}

// ==========================================
// MODULE 4: BUS MASTER (with compliance fields)
// ==========================================
function initBusModule() {
  el.busForm.addEventListener("submit", submitBusMaster);
  el.busClearBtn.addEventListener("click", () => { el.busForm.reset(); el.busEditIdx.value = ""; el.busIdInput.removeAttribute("readonly"); });
}

function renderBusesTable() {
  if (state.buses.length === 0) { el.busTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:2rem;">No buses.</td></tr>`; return; }
  el.busTableBody.innerHTML = state.buses.map((b, idx) => {
    let sc = b.status === "Under Repair" ? "repair" : b.status === "Retired" ? "retired" : "active";
    return `<tr><td><strong>${b.id}</strong><div style="font-size:0.7rem;color:var(--text-muted);">${b.registration_no}</div></td><td>${b.nickname}</td><td>${b.driver_name}</td><td><span class="km-cell-badge ${sc}">${b.status}</span></td><td><button class="btn btn-outline btn-sm edit-bus-btn" data-idx="${idx}"><i data-lucide="edit-3" style="width:0.8rem;height:0.8rem;"></i> Edit</button></td></tr>`;
  }).join("");
  el.busTableBody.querySelectorAll(".edit-bus-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const bus = state.buses[Number(btn.getAttribute("data-idx"))];
      el.busEditIdx.value = btn.getAttribute("data-idx");
      el.busIdInput.value = bus.id; el.busIdInput.setAttribute("readonly", true);
      el.busRegInput.value = bus.registration_no;
      el.busNicknameInput.value = bus.nickname;
      el.busDriverInput.value = bus.driver_name;
      el.busFuelSelect.value = bus.fuel_type;
      el.busStatusSelect.value = bus.status;
      el.busMakeInput.value = bus.make || "";
      el.busYearInput.value = bus.year || "";
      el.busEngineInput.value = bus.engine_no || "";
      el.busChassisInput.value = bus.chassis_no || "";
      el.busSeatingInput.value = bus.seating || "";
      el.busInsuranceProvider.value = bus.insurance_provider || "";
      el.busInsurancePolicy.value = bus.insurance_policy || "";
      el.busInsuranceExpiry.value = bus.insurance_expiry || "";
      el.busPuccNo.value = bus.pucc_no || "";
      el.busPuccExpiry.value = bus.pucc_expiry || "";
      el.busTaxReceipt.value = bus.tax_receipt || "";
      el.busTaxExpiry.value = bus.tax_expiry || "";
      el.busFitnessExpiry.value = bus.fitness_expiry || "";
      el.busPermitNo.value = bus.permit_no || "";
      el.busPermitExpiry.value = bus.permit_expiry || "";
      el.busFinancer.value = bus.financer || "";
      el.busEmiPaid.value = bus.emi_paid || "";
      el.busEmiTotal.value = bus.emi_total || "";
      el.busEmiDueDate.value = bus.emi_due_date || "";
      showToast("Edit Mode", `Editing ${bus.id}`);
      // Scroll form into view
      el.busForm.scrollIntoView({ behavior: "smooth" });
    });
  });
  lucide.createIcons();
}

async function submitBusMaster(e) {
  e.preventDefault();
  const editIdx = el.busEditIdx.value;
  const rec = {
    id: el.busIdInput.value.toUpperCase().trim(),
    registration_no: el.busRegInput.value.toUpperCase().trim(),
    nickname: el.busNicknameInput.value.trim(),
    driver_name: el.busDriverInput.value.trim(),
    fuel_type: el.busFuelSelect.value,
    status: el.busStatusSelect.value,
    make: el.busMakeInput.value.trim(),
    year: el.busYearInput.value,
    engine_no: el.busEngineInput.value.trim(),
    chassis_no: el.busChassisInput.value.trim(),
    seating: el.busSeatingInput.value,
    insurance_provider: el.busInsuranceProvider.value.trim(),
    insurance_policy: el.busInsurancePolicy.value.trim(),
    insurance_expiry: el.busInsuranceExpiry.value,
    pucc_no: el.busPuccNo.value.trim(),
    pucc_expiry: el.busPuccExpiry.value,
    tax_receipt: el.busTaxReceipt.value.trim(),
    tax_expiry: el.busTaxExpiry.value,
    fitness_expiry: el.busFitnessExpiry.value,
    permit_no: el.busPermitNo.value.trim(),
    permit_expiry: el.busPermitExpiry.value,
    financer: el.busFinancer.value.trim(),
    emi_paid: el.busEmiPaid.value,
    emi_total: el.busEmiTotal.value,
    emi_due_date: el.busEmiDueDate.value
  };

  if (state.buses.some((b, i) => b.registration_no === rec.registration_no && i !== Number(editIdx))) {
    showToast("Duplicate", "Registration already exists.", "error"); return;
  }

  let list = [...state.buses];
  if (editIdx !== "") { list[Number(editIdx)] = rec; }
  else { if (state.buses.some(b => b.id === rec.id)) { showToast("Duplicate", "Bus ID must be unique.", "error"); return; } list.push(rec); }

  try {
    await apiRequest("saveBuses", list, "POST");
    state.buses = list;
    renderBusesTable(); populateBusSelects();
    el.busForm.reset(); el.busEditIdx.value = ""; el.busIdInput.removeAttribute("readonly");
    showToast("Success", "Fleet database updated.", "success");
  } catch (err) { showToast("Failed", "Could not sync.", "error"); }
}

// ==========================================
// MODULE 5: COMPLIANCE TRACKER
// ==========================================
function renderComplianceTracker() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function expiryStatus(dateStr) {
    if (!dateStr) return { label: "Not Set", cls: "badge-grey" };
    const exp = new Date(dateStr);
    const diffDays = Math.floor((exp - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { label: `Expired ${Math.abs(diffDays)}d ago`, cls: "badge-red" };
    if (diffDays <= 30) return { label: `${diffDays}d left`, cls: "badge-orange" };
    return { label: `Valid (${diffDays}d)`, cls: "badge-green" };
  }

  // Summary counts
  let expired = 0, expiringSoon = 0, valid = 0;
  const fields = ["insurance_expiry", "pucc_expiry", "tax_expiry", "fitness_expiry", "permit_expiry"];
  state.buses.forEach(bus => {
    fields.forEach(f => {
      const s = expiryStatus(bus[f]);
      if (s.cls === "badge-red") expired++;
      else if (s.cls === "badge-orange") expiringSoon++;
      else if (s.cls === "badge-green") valid++;
    });
  });

  el.complianceSummary.innerHTML = `
    <div class="metric-card"><div class="metric-icon" style="background:var(--error-soft);color:var(--error);"><i data-lucide="alert-octagon"></i></div><div class="metric-data"><span class="metric-val" style="color:var(--error);">${expired}</span><span class="metric-label">Expired</span></div></div>
    <div class="metric-card"><div class="metric-icon bg-soft-orange"><i data-lucide="alert-triangle"></i></div><div class="metric-data"><span class="metric-val" style="color:var(--warning-text);">${expiringSoon}</span><span class="metric-label">Expiring ≤30 Days</span></div></div>
    <div class="metric-card"><div class="metric-icon bg-soft-green"><i data-lucide="check-circle"></i></div><div class="metric-data"><span class="metric-val" style="color:var(--success);">${valid}</span><span class="metric-label">Valid</span></div></div>
    <div class="metric-card"><div class="metric-icon bg-soft-blue"><i data-lucide="bus"></i></div><div class="metric-data"><span class="metric-val">${state.buses.length}</span><span class="metric-label">Total Buses</span></div></div>
  `;

  // Table
  el.complianceBody.innerHTML = state.buses.map(bus => {
    const ins = expiryStatus(bus.insurance_expiry);
    const pucc = expiryStatus(bus.pucc_expiry);
    const tax = expiryStatus(bus.tax_expiry);
    const fit = expiryStatus(bus.fitness_expiry);
    const perm = expiryStatus(bus.permit_expiry);
    return `<tr>
      <td><strong>${bus.id}</strong></td>
      <td>${bus.registration_no}</td>
      <td style="font-size:0.8rem;">${bus.engine_no || "—"}</td>
      <td style="font-size:0.8rem;">${bus.chassis_no || "—"}</td>
      <td style="font-size:0.8rem;">${bus.financer || "—"}</td>
      <td style="font-size:0.8rem;white-space:nowrap;">
        ${bus.emi_paid ? bus.emi_paid + '/' + bus.emi_total : "—"}
        ${bus.emi_due_date ? '<br><small>Due: ' + bus.emi_due_date + '</small>' : ''}
      </td>
      <td><span class="compliance-badge ${ins.cls}">${ins.label}</span></td>
      <td><span class="compliance-badge ${pucc.cls}">${pucc.label}</span></td>
      <td><span class="compliance-badge ${tax.cls}">${tax.label}</span></td>
      <td><span class="compliance-badge ${fit.cls}">${fit.label}</span></td>
      <td><span class="compliance-badge ${perm.cls}">${perm.label}</span></td>
    </tr>`;
  }).join("");

  // Detail cards per bus
  el.complianceDetails.innerHTML = state.buses.map(bus => {
    const ins = expiryStatus(bus.insurance_expiry);
    const pucc = expiryStatus(bus.pucc_expiry);
    const tax = expiryStatus(bus.tax_expiry);
    const fit = expiryStatus(bus.fitness_expiry);
    const perm = expiryStatus(bus.permit_expiry);
    return `
      <div class="card" style="margin-top:1rem;">
        <div class="card-header"><h3>${bus.id} — ${bus.nickname}</h3></div>
        <div class="card-body">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1rem;font-size:0.85rem;">
            <div><strong>Registration:</strong> ${bus.registration_no}</div>
            <div><strong>Make/Model:</strong> ${bus.make || "—"}</div>
            <div><strong>Year:</strong> ${bus.year || "—"}</div>
            <div><strong>Engine No:</strong> ${bus.engine_no || "—"}</div>
            <div><strong>Chassis No:</strong> ${bus.chassis_no || "—"}</div>
            <div><strong>Seating:</strong> ${bus.seating || "—"}</div>
          </div>
          <div style="margin-top:1rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.75rem;">
            <div class="compliance-item"><span class="compliance-label">EMI Tracker</span><span class="compliance-badge ${bus.emi_due_date ? expiryStatus(bus.emi_due_date).cls : 'badge-grey'}">${bus.emi_due_date ? expiryStatus(bus.emi_due_date).label : 'No EMI Data'}</span><div class="compliance-detail">${bus.financer || "Self-financed"}<br>Paid: ${bus.emi_paid || 0}/${bus.emi_total || 0}</div></div>
            <div class="compliance-item"><span class="compliance-label">Insurance</span><span class="compliance-badge ${ins.cls}">${ins.label}</span><div class="compliance-detail">${bus.insurance_provider || ""} ${bus.insurance_policy ? "• " + bus.insurance_policy : ""}</div></div>
            <div class="compliance-item"><span class="compliance-label">PUCC</span><span class="compliance-badge ${pucc.cls}">${pucc.label}</span><div class="compliance-detail">${bus.pucc_no || "—"}</div></div>
            <div class="compliance-item"><span class="compliance-label">Road Tax</span><span class="compliance-badge ${tax.cls}">${tax.label}</span><div class="compliance-detail">${bus.tax_receipt || "—"}</div></div>
            <div class="compliance-item"><span class="compliance-label">Fitness</span><span class="compliance-badge ${fit.cls}">${fit.label}</span></div>
            <div class="compliance-item"><span class="compliance-label">Permit</span><span class="compliance-badge ${perm.cls}">${perm.label}</span><div class="compliance-detail">${bus.permit_no || "—"}</div></div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  lucide.createIcons();
}

// ==========================================
// MODULE 6: ADMIN DASHBOARD
// ==========================================
function initAdminModule() {
  const today = new Date(); const past30 = new Date(); past30.setDate(today.getDate() - 30);
  el.adminStartDate.value = past30.toISOString().split("T")[0];
  el.adminEndDate.value = today.toISOString().split("T")[0];
  const reRender = () => { if (state.adminAuthorized) renderDashboard(); };
  el.adminStartDate.addEventListener("change", reRender);
  el.adminEndDate.addEventListener("change", reRender);
  el.adminBusFilter.addEventListener("change", reRender);
}

function renderDashboard() {
  const start = new Date(el.adminStartDate.value); const end = new Date(el.adminEndDate.value);
  start.setHours(0, 0, 0, 0); end.setHours(23, 59, 59, 999);
  const filterBus = el.adminBusFilter.value;
  const inRange = (d) => { const dt = new Date(d); return dt >= start && dt <= end; };
  const matchBus = (b) => filterBus === "all" || filterBus === b;

  const kmF = state.kmEntries.filter(k => inRange(k.date) && matchBus(k.bus_id));
  const fuelF = state.fuelEntries.filter(f => inRange(f.date) && matchBus(f.bus_id));
  const maintF = state.maintEntries.filter(m => inRange(m.date) && matchBus(m.bus_id));

  const totalDist = kmF.reduce((s, k) => s + Number(k.distance_run), 0);
  const totalLitres = fuelF.reduce((s, f) => s + Number(f.litres), 0);
  const totalFuelCost = fuelF.reduce((s, f) => s + Number(f.amount_paid), 0);
  const totalRepairCost = maintF.reduce((s, m) => s + Number(m.cost), 0);
  const eff = totalLitres > 0 ? (totalDist / totalLitres).toFixed(2) : "0.00";
  const cpk = totalDist > 0 ? ((totalFuelCost + totalRepairCost) / totalDist).toFixed(2) : "0.00";

  el.metricKm.innerText = `${totalDist.toLocaleString()} km`;
  el.metricEff.innerText = `${eff} km/L`;
  el.metricMaint.innerText = `₹${totalRepairCost.toLocaleString("en-IN")}`;
  el.metricCostKm.innerText = `₹${cpk}/km`;

  renderFuelChart(fuelF); renderMaintChart(maintF); renderPerformanceTable(start, end);
}

function renderFuelChart(data) {
  const sorted = [...data].sort((a, b) => new Date(a.date) - new Date(b.date));
  const cd = {}; sorted.forEach(f => { cd[f.date] = (cd[f.date] || 0) + Number(f.amount_paid); });
  if (charts.fuelCost) charts.fuelCost.destroy();
  charts.fuelCost = new Chart(document.getElementById("chart-fuel-cost").getContext("2d"), {
    type: "line", data: { labels: Object.keys(cd), datasets: [{ label: "Fuel Cost (₹)", data: Object.values(cd), borderColor: "#028090", backgroundColor: "rgba(2,128,144,0.1)", tension: 0.3, fill: true }] },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.05)" } }, x: { grid: { display: false } } }, plugins: { legend: { display: false } } }
  });
}

function renderMaintChart(data) {
  const cats = { Tyre: 0, Engine: 0, Brake: 0, Body: 0, Electrical: 0, Other: 0 };
  data.forEach(m => { const c = m.category || "Other"; cats[c] !== undefined ? cats[c] += Number(m.cost) : cats.Other += Number(m.cost); });
  if (charts.maintCat) charts.maintCat.destroy();
  charts.maintCat = new Chart(document.getElementById("chart-maint-cat").getContext("2d"), {
    type: "bar", data: { labels: Object.keys(cats), datasets: [{ data: Object.values(cats), backgroundColor: ["#0f4c81", "#028090", "#dc3545", "#28a745", "#6366f1", "#64748b"], borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.05)" } }, x: { grid: { display: false } } }, plugins: { legend: { display: false } } }
  });
}

function renderPerformanceTable(startDate, endDate) {
  el.adminSummaryBody.innerHTML = state.buses.map(bus => {
    const bk = state.kmEntries.filter(k => { const d = new Date(k.date); return k.bus_id === bus.id && d >= startDate && d <= endDate; });
    const bf = state.fuelEntries.filter(f => { const d = new Date(f.date); return f.bus_id === bus.id && d >= startDate && d <= endDate; });
    const bm = state.maintEntries.filter(m => { const d = new Date(m.date); return m.bus_id === bus.id && d >= startDate && d <= endDate; });
    const dist = bk.reduce((s, k) => s + Number(k.distance_run), 0);
    const fl = bf.reduce((s, f) => s + Number(f.litres), 0);
    const fc = bf.reduce((s, f) => s + Number(f.amount_paid), 0);
    const mc = bm.reduce((s, m) => s + Number(m.cost), 0);
    const eff = fl > 0 ? (dist / fl).toFixed(2) : "0.00";
    const cpk = dist > 0 ? ((fc + mc) / dist).toFixed(2) : "0.00";
    let idle = 0; const tmp = new Date(startDate);
    while (tmp <= endDate) { const ds = tmp.toISOString().split("T")[0]; const de = bk.find(k => k.date === ds); if (!de || Number(de.distance_run) === 0) idle++; tmp.setDate(tmp.getDate() + 1); }
    return `<tr><td><strong>${bus.id}</strong></td><td>${bus.nickname}</td><td>${dist.toLocaleString()} km</td><td>${fl.toFixed(1)} L</td><td>₹${fc.toLocaleString("en-IN")}</td><td>₹${mc.toLocaleString("en-IN")}</td><td><strong>${eff}</strong></td><td>₹${cpk}</td><td><span class="km-cell-badge ${idle > 5 ? 'repair' : 'active'}">${idle}d</span></td></tr>`;
  }).join("");
}

// ==========================================
// MODULE 7: FULL HISTORY
// ==========================================
function initFullHistory() {
  document.querySelectorAll(".history-tab-btn").forEach(tab => {
    tab.addEventListener("click", () => {
      const t = tab.getAttribute("data-history");
      document.querySelectorAll(".history-tab-btn").forEach(b => { b.className = b === tab ? "btn btn-primary btn-sm history-tab-btn active" : "btn btn-outline btn-sm history-tab-btn"; });
      document.querySelectorAll(".history-panel").forEach(p => p.style.display = "none");
      document.getElementById(`history-${t}`).style.display = "";
      renderFullHistory(t);
    });
  });
}

function renderFullHistory(type) {
  const empty = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:2rem;">No entries.</td></tr>`;
  if (type === "km") {
    const s = [...state.kmEntries].sort((a, b) => new Date(b.date) - new Date(a.date));
    document.getElementById("history-km-body").innerHTML = s.map(k => `<tr><td>${k.date}</td><td><strong>${k.bus_id}</strong></td><td>${k.reading}</td><td>${k.prev_reading || "—"}</td><td>${k.distance_run}</td><td>${k.note || "—"}</td></tr>`).join("") || empty;
  } else if (type === "fuel") {
    const s = [...state.fuelEntries].sort((a, b) => new Date(b.date) - new Date(a.date));
    document.getElementById("history-fuel-body").innerHTML = s.map(f => `<tr><td>${f.date}</td><td><strong>${f.bus_id}</strong></td><td>${Number(f.litres).toFixed(1)}</td><td>₹${Number(f.amount_paid).toLocaleString("en-IN")}</td><td>${f.odometer || "—"}</td><td>${f.vendor || "—"}</td></tr>`).join("") || empty;
  } else if (type === "maint") {
    const s = [...state.maintEntries].sort((a, b) => new Date(b.date) - new Date(a.date));
    document.getElementById("history-maint-body").innerHTML = s.map(m => `<tr><td>${m.date}</td><td><strong>${m.bus_id}</strong></td><td><span class="km-cell-badge active">${m.category}</span></td><td>₹${Number(m.cost).toLocaleString("en-IN")}</td><td>${m.description}</td><td>${m.vendor || "—"}</td></tr>`).join("") || empty;
  }
}

// ==========================================
// MODULE 8: CSV EXPORT
// ==========================================
function initExportModule() {
  const today = new Date(); const p30 = new Date(); p30.setDate(today.getDate() - 30);
  ["export-km-start", "export-fuel-start", "export-maint-start"].forEach(id => document.getElementById(id).value = p30.toISOString().split("T")[0]);
  ["export-km-end", "export-fuel-end", "export-maint-end"].forEach(id => document.getElementById(id).value = today.toISOString().split("T")[0]);

  el.exportKmBtn.addEventListener("click", () => {
    const s = document.getElementById("export-km-start").value, e = document.getElementById("export-km-end").value;
    const f = state.kmEntries.filter(k => k.date >= s && k.date <= e);
    downloadCSV("km_log.csv", [["Date", "Bus ID", "Reading", "Prev Reading", "Distance", "Notes"], ...f.map(k => [k.date, k.bus_id, k.reading, k.prev_reading || "", k.distance_run, k.note || ""])]);
    showToast("Exported", `${f.length} KM entries.`, "success");
  });

  el.exportFuelBtn.addEventListener("click", () => {
    const s = document.getElementById("export-fuel-start").value, e = document.getElementById("export-fuel-end").value;
    const f = state.fuelEntries.filter(x => x.date >= s && x.date <= e);
    downloadCSV("fuel_log.csv", [["Date", "Bus ID", "Litres", "Amount (INR)", "Odometer", "Vendor"], ...f.map(x => [x.date, x.bus_id, x.litres, x.amount_paid, x.odometer || "", x.vendor || ""])]);
    showToast("Exported", `${f.length} fuel entries.`, "success");
  });

  el.exportMaintBtn.addEventListener("click", () => {
    const s = document.getElementById("export-maint-start").value, e = document.getElementById("export-maint-end").value;
    const f = state.maintEntries.filter(x => x.date >= s && x.date <= e);
    downloadCSV("maintenance_log.csv", [["Date", "Bus ID", "Category", "Cost (INR)", "Description", "Vendor", "Next Due Date", "Next Due KM"], ...f.map(x => [x.date, x.bus_id, x.category, x.cost, x.description, x.vendor || "", x.next_due_date || "", x.next_due_km || ""])]);
    showToast("Exported", `${f.length} entries.`, "success");
  });
}

function downloadCSV(name, rows) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

// ==========================================
// MODULE 9: SETTINGS
// ==========================================
function initSettings() {
  el.settingApiUrl.value = localStorage.getItem("APPS_SCRIPT_URL") || "";
  el.settingVapidKey.value = localStorage.getItem("FCM_VAPID_KEY") || "";
  el.saveApiUrlBtn.addEventListener("click", () => { const v = el.settingApiUrl.value.trim(); if (v) { localStorage.setItem("APPS_SCRIPT_URL", v); state.apiBaseUrl = v; showToast("Saved", "API URL updated.", "success"); } else { localStorage.removeItem("APPS_SCRIPT_URL"); showToast("Cleared", "URL removed.", "warning"); } });
  el.saveVapidBtn.addEventListener("click", () => { const v = el.settingVapidKey.value.trim(); if (v) { localStorage.setItem("FCM_VAPID_KEY", v); showToast("Saved", "VAPID key updated.", "success"); } else { localStorage.removeItem("FCM_VAPID_KEY"); showToast("Cleared", "Key removed.", "warning"); } });
  el.changePinBtn.addEventListener("click", () => {
    if (el.settingCurrentPin.value !== ADMIN_PIN) { showToast("Error", "Current PIN incorrect.", "error"); return; }
    if (!/^\d{4}$/.test(el.settingNewPin.value)) { showToast("Error", "New PIN must be 4 digits.", "error"); return; }
    ADMIN_PIN = el.settingNewPin.value; localStorage.setItem("ADMIN_PIN", ADMIN_PIN);
    el.settingCurrentPin.value = ""; el.settingNewPin.value = "";
    showToast("Updated", "Admin PIN changed.", "success");
  });
}

// ==========================================
// PWA & PUSH
// ==========================================
function initPwaInstall() {
  let dp; window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); dp = e; });
}

function initPushManager() {
  el.registerPushBtn.addEventListener("click", async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) { showToast("Unsupported", "Push not supported.", "error"); return; }
    try {
      const reg = await navigator.serviceWorker.ready;
      if ((await Notification.requestPermission()) !== "granted") { showToast("Denied", "Permission not granted.", "warning"); return; }
      const vk = localStorage.getItem("FCM_VAPID_KEY");
      if (!vk) { showToast("Missing Key", "Set VAPID key in Settings first.", "warning"); switchView("app-settings"); return; }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(vk) });
      await apiRequest("registerToken", { token: JSON.stringify(sub), device_info: navigator.userAgent }, "POST");
      showToast("Done", "Push alerts configured.", "success");
    } catch (err) { showToast("Error", err.message, "error"); }
  });
}

function urlB64ToUint8Array(b64) {
  const p = '='.repeat((4 - b64.length % 4) % 4);
  const raw = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    try { await navigator.serviceWorker.register("/sw.js", { scope: "/" }); } catch (e) { console.error("SW failed:", e); }
  }
}

// ==========================================
// INIT
// ==========================================
async function initApp() {
  detectApiUrl();
  initNavigation();
  initAdminAuth();
  initPinGate();
  initDailyKmModule();
  initFuelModule();
  initMaintenanceModule();
  initBusModule();
  initAdminModule();
  initFullHistory();
  initExportModule();
  initSettings();
  initPwaInstall();
  initPushManager();
  updateAdminUI();
  await registerServiceWorker();
  await syncDatabase();
  lucide.createIcons();
}

window.addEventListener("DOMContentLoaded", initApp);
