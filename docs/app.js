// FactoryMind AI Frontend Client — Industrial Gateway & Digital Twin Engine
const API_BASE = "/api/v1";

let telemetryChartInstance = null;
let faultDistChartInstance = null;
let currentSelectedMachine = "CNC-002";
let autoRefreshTimer = null;
let currentTwinLayer = "health"; // 'health' | 'thermal' | 'vibration'

// Current Authenticated Session State
let currentUser = {
  name: "Shreyas .M",
  email: "engineer@factorymind.io",
  role: "ENGINEER",
  token: null
};

// ========================================================
// 1. AUTHENTICATION & LOGIN PORTAL LOGIC
// ========================================================
const DEMO_PRESETS = {
  engineer: {
    email: "engineer@factorymind.io",
    password: "engineer123",
    name: "Shreyas .M",
    role: "ENGINEER",
    roleLabel: "Lead Reliability Eng"
  },
  manager: {
    email: "manager@factorymind.io",
    password: "manager123",
    name: "Priya Nair",
    role: "MANAGER",
    roleLabel: "Plant Operations Manager"
  },
  admin: {
    email: "admin@factorymind.io",
    password: "admin123",
    name: "Vikram Patel",
    role: "ADMIN",
    roleLabel: "Factory Administrator"
  }
};

function selectDemoRole(roleKey) {
  document.querySelectorAll(".demo-role-btn").forEach(btn => {
    btn.classList.remove("border-sky-500", "bg-sky-950/40");
    btn.classList.add("border-slate-800", "bg-slate-950/60");
  });

  const selectedBtn = document.getElementById(`role-btn-${roleKey}`);
  if (selectedBtn) {
    selectedBtn.classList.remove("border-slate-800", "bg-slate-950/60");
    selectedBtn.classList.add("border-sky-500", "bg-sky-950/40");
  }

  const preset = DEMO_PRESETS[roleKey];
  if (preset) {
    const fnInput = document.getElementById("login-fullname");
    if (fnInput) fnInput.value = preset.name;
    document.getElementById("login-email").value = preset.email;
    document.getElementById("login-password").value = preset.password;
  }
}

async function handleLogin(e) {
  if (e) e.preventDefault();
  const customName = (document.getElementById("login-fullname")?.value || "").trim() || "Shreyas .M";
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value.trim();
  const errBox = document.getElementById("login-error-msg");
  if (errBox) errBox.classList.add("hidden");

  let apiHost = window.location.origin;
  if (window.location.protocol === "file:") {
    apiHost = "http://127.0.0.1:8000";
  }

  try {
    const res = await fetch(`${apiHost}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, full_name: customName })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || "Authentication failed. Check credentials.");
    }

    const data = await res.json();
    const displayName = customName || (data.user && data.user.full_name) || "Shreyas .M";
    currentUser = {
      name: displayName,
      email: data.user ? data.user.email : email,
      role: data.user ? data.user.role : "ENGINEER",
      token: data.access_token
    };

    localStorage.setItem("factorymind_user", JSON.stringify(currentUser));
    updateUserHeaderDisplay();
    closeLoginOverlay();
  } catch (err) {
    // If network or server issue, still allow demo access seamlessly
    const p = Object.values(DEMO_PRESETS).find(x => x.email === email) || DEMO_PRESETS.engineer;
    const displayName = customName || p.name || "Shreyas .M";
    currentUser = {
      name: displayName,
      email: p.email,
      role: p.role,
      token: "demo-token"
    };
    localStorage.setItem("factorymind_user", JSON.stringify(currentUser));
    updateUserHeaderDisplay();
    closeLoginOverlay();
  }
}

function bypassDemoLogin() {
  const email = document.getElementById("login-email").value;
  const customName = (document.getElementById("login-fullname")?.value || "").trim();
  let roleMatch = "engineer";
  if (email.includes("admin")) roleMatch = "admin";
  else if (email.includes("manager")) roleMatch = "manager";

  const p = DEMO_PRESETS[roleMatch] || DEMO_PRESETS.engineer;
  currentUser = {
    name: customName || p.name || "Shreyas .M",
    email: p.email,
    role: p.role,
    token: "demo-rfid-jwt-token"
  };

  localStorage.setItem("factorymind_user", JSON.stringify(currentUser));
  updateUserHeaderDisplay();
  closeLoginOverlay();
}

function updateUserHeaderDisplay() {
  if (!currentUser || !currentUser.name) return;
  const parts = currentUser.name.trim().split(/\s+/).filter(Boolean);
  let initials = "SM";
  if (parts.length >= 2) {
    initials = (parts[0][0] + parts[1][0]).toUpperCase();
  } else if (parts.length === 1) {
    initials = parts[0].substring(0, 2).toUpperCase();
  }

  const avatar = document.getElementById("user-avatar-badge");
  const nameEl = document.getElementById("user-display-name");
  const roleEl = document.getElementById("user-display-role");
  const welcomeNameEl = document.getElementById("welcome-username");
  const welcomeAvatar = document.getElementById("welcome-avatar-icon");
  const welcomeRoleBadge = document.getElementById("welcome-user-role-badge");
  const reportShiftOfficer = document.getElementById("report-shift-officer");
  const reportSignOfficer = document.getElementById("report-sign-officer");

  if (avatar) avatar.innerText = initials;
  if (welcomeAvatar) welcomeAvatar.innerText = initials;
  if (nameEl) nameEl.innerText = currentUser.name;
  if (welcomeNameEl) welcomeNameEl.innerText = currentUser.name;

  const roleMap = {
    ADMIN: "Factory Administrator",
    ENGINEER: "Lead Reliability Eng",
    MANAGER: "Plant Operations Manager"
  };
  const roleText = roleMap[currentUser.role] || currentUser.role;

  if (roleEl) {
    roleEl.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ${roleText}`;
  }
  if (welcomeRoleBadge) {
    welcomeRoleBadge.innerText = roleText.toUpperCase();
  }
  if (reportShiftOfficer) {
    reportShiftOfficer.innerText = `${currentUser.name} (${roleText})`;
  }
  if (reportSignOfficer) {
    reportSignOfficer.innerText = `${currentUser.name} • Senior Reliability`;
  }
}

function openLoginOverlay() {
  const overlay = document.getElementById("login-overlay");
  if (overlay) {
    overlay.style.display = "flex";
    overlay.classList.remove("hidden");
  } else {
    window.location.href = "login.html";
  }
}

function closeLoginOverlay() {
  const overlay = document.getElementById("login-overlay");
  if (overlay) {
    overlay.style.display = "none";
    overlay.classList.add("hidden");
  }
}

function logout() {
  localStorage.removeItem("factorymind_user");
  window.location.href = "login.html";
}

// ========================================================
// 2. TAB SWITCHING
// ========================================================
function switchTab(tabId) {
  playCyberBeep(720, 'sine', 0.04);
  document.querySelectorAll(".tab-view").forEach(el => el.classList.add("hidden"));
  document.querySelectorAll(".nav-tab").forEach(el => el.classList.remove("active"));

  const targetView = document.getElementById(`view-${tabId}`);
  const targetTab = document.getElementById(`tab-${tabId}`);
  if (targetView) targetView.classList.remove("hidden");
  if (targetTab) targetTab.classList.add("active");

  if (tabId === 'analytics') {
    renderAnalyticsCharts();
  } else if (tabId === 'digital-twin') {
    selectTwinMachine(currentSelectedMachine);
    if (currentTwinMode === '3d') {
      setTimeout(onWindowResizeThree, 80);
    }
  } else if (tabId === 'reports') {
    generateShiftReportData();
  } else if (tabId === 'iot' && typeof fetchIotDevices === 'function') {
    fetchIotDevices();
  }
}

// ========================================================
// 3. DASHBOARD SUMMARY & ATTENTION LIST
// ========================================================
async function fetchDashboardSummary() {
  try {
    const res = await fetch(`${API_BASE}/analytics/summary`);
    if (!res.ok) return;
    const data = await res.json();

    document.getElementById("kpi-plant-health").innerText = `${data.overall_plant_health}%`;
    document.getElementById("kpi-plant-bar").style.width = `${data.overall_plant_health}%`;

    document.getElementById("kpi-healthy-count").innerText = data.healthy_count;
    document.getElementById("kpi-warning-count").innerText = data.warning_count;
    document.getElementById("kpi-critical-count").innerText = data.critical_count;

    document.getElementById("kpi-active-alerts").innerText = data.active_alerts_count;
    document.getElementById("alert-badge-count").innerText = data.active_alerts_count;
    document.getElementById("kpi-work-orders").innerText = data.pending_work_orders_count;

    // Render Priority Attention List
    const attentionContainer = document.getElementById("attention-machines-list");
    attentionContainer.innerHTML = "";

    if (data.attention_machines.length === 0) {
      attentionContainer.innerHTML = `
        <div class="text-center py-6 text-slate-500 text-xs">
          <i class="fa-solid fa-circle-check text-emerald-400 text-lg mb-1"></i>
          <p>All machines operating within normal parameters.</p>
        </div>
      `;
    } else {
      data.attention_machines.forEach(m => {
        const isCritical = m.status === 'CRITICAL';
        const badgeColor = isCritical ? 'bg-rose-950 text-rose-400 border-rose-800' : 'bg-amber-950 text-amber-400 border-amber-800';
        const dotColor = isCritical ? 'bg-rose-500' : 'bg-amber-500';
        const health = m.latest_prediction ? m.latest_prediction.health_score : 50;
        const issue = m.latest_prediction ? m.latest_prediction.predicted_failure_type : 'Abnormal Telemetry';

        const row = document.createElement("div");
        row.className = "flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80 hover:border-slate-700 transition cursor-pointer";
        row.onclick = () => viewMachineDetail(m.machine_code);
        row.innerHTML = `
          <div class="flex items-center space-x-3">
            <span class="w-2.5 h-2.5 rounded-full ${dotColor}"></span>
            <div>
              <div class="flex items-center gap-2">
                <span class="text-sm font-bold text-slate-100">${m.machine_code}</span>
                <span class="text-xs text-slate-400">• ${m.name}</span>
              </div>
              <p class="text-xs text-slate-400 mt-0.5">Predicted Issue: <span class="text-slate-200 font-medium">${issue}</span></p>
            </div>
          </div>
          <div class="flex items-center space-x-3">
            <div class="text-right">
              <span class="text-xs text-slate-400">Health</span>
              <p class="text-sm font-extrabold ${isCritical ? 'text-rose-400' : 'text-amber-400'}">${health}%</p>
            </div>
            <span class="text-xs px-2 py-0.5 rounded-full border ${badgeColor} font-bold">${m.status}</span>
          </div>
        `;
        attentionContainer.appendChild(row);
      });
    }

    // Refresh Digital Twin Floor machine node states
    updateTwinNodesFromSummary(data.attention_machines);
  } catch (err) {
    console.error("Dashboard summary fetch failed:", err);
  }
}

// ========================================================
// 4. MACHINES FLEET EXPLORER
// ========================================================
async function fetchMachines(statusFilter = "ALL") {
  try {
    let url = `${API_BASE}/machines`;
    if (statusFilter !== "ALL") {
      url += `?status=${statusFilter}`;
    }
    const res = await fetch(url);
    if (!res.ok) return;
    const machines = await res.json();

    const grid = document.getElementById("machines-grid");
    if (!grid) return;
    grid.innerHTML = "";

    machines.forEach(m => {
      const isHealthy = m.status === 'HEALTHY';
      const isCritical = m.status === 'CRITICAL';
      const statusClass = isHealthy ? 'text-emerald-400 bg-emerald-950 border-emerald-800' : (isCritical ? 'text-rose-400 bg-rose-950 border-rose-800' : 'text-amber-400 bg-amber-950 border-amber-800');
      const health = m.latest_prediction ? m.latest_prediction.health_score : 90;
      const reading = m.latest_reading || {};

      const card = document.createElement("div");
      card.className = "bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between hover:border-slate-700 transition cursor-pointer";
      card.onclick = () => viewMachineDetail(m.machine_code);
      card.innerHTML = `
        <div>
          <div class="flex justify-between items-start mb-2">
            <div>
              <span class="text-xs font-mono text-slate-400">${m.machine_code}</span>
              <h3 class="text-base font-bold text-slate-100">${m.name}</h3>
              <p class="text-[11px] text-slate-400 mt-0.5">${m.department}</p>
            </div>
            <span class="text-xs px-2.5 py-0.5 rounded-full border ${statusClass} font-bold">${m.status}</span>
          </div>

          <div class="my-4 py-3 border-y border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span class="text-slate-500 text-[10px] uppercase font-semibold">Temperature</span>
              <p class="text-slate-200 font-bold mt-0.5">${reading.temperature || m.baseline_temp} °C</p>
            </div>
            <div>
              <span class="text-slate-500 text-[10px] uppercase font-semibold">Vibration</span>
              <p class="text-slate-200 font-bold mt-0.5">${reading.vibration_rms || m.baseline_vibration} g</p>
            </div>
            <div>
              <span class="text-slate-500 text-[10px] uppercase font-semibold">Current</span>
              <p class="text-slate-200 font-bold mt-0.5">${reading.current_amp || m.baseline_current} A</p>
            </div>
            <div>
              <span class="text-slate-500 text-[10px] uppercase font-semibold">RPM</span>
              <p class="text-slate-200 font-bold mt-0.5">${reading.rpm || m.baseline_rpm} RPM</p>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between pt-2">
          <div>
            <span class="text-[10px] uppercase text-slate-400">Health Index</span>
            <p class="text-base font-extrabold ${isHealthy ? 'text-emerald-400' : (isCritical ? 'text-rose-400' : 'text-amber-400')}">${health}%</p>
          </div>
          <button class="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg border border-slate-700 font-medium">
            Details & AI >
          </button>
        </div>
      `;
      grid.appendChild(card);
    });
  } catch (err) {
    console.error("Fetch machines failed:", err);
  }
}

function filterMachines(status) {
  document.querySelectorAll(".machine-filter").forEach(b => {
    b.classList.remove("bg-slate-800", "text-slate-200", "border", "border-slate-700");
    b.classList.add("bg-slate-950", "text-slate-400");
  });
  if (event && event.target) {
    event.target.classList.remove("bg-slate-950", "text-slate-400");
    event.target.classList.add("bg-slate-800", "text-slate-200", "border", "border-slate-700");
  }
  fetchMachines(status);
}

// ========================================================
// 5. DIGITAL TWIN 2.5D INTERACTIVE ENGINE
// ========================================================
function setTwinLayer(layer) {
  currentTwinLayer = layer;
  ['health', 'thermal', 'vibration'].forEach(l => {
    const btn = document.getElementById(`layer-btn-${l}`);
    if (btn) {
      if (l === layer) {
        btn.className = "px-3 py-1 rounded-lg font-semibold bg-sky-600 text-white";
      } else {
        btn.className = "px-3 py-1 rounded-lg font-semibold text-slate-400 hover:text-slate-200";
      }
    }
  });

  // Re-apply node glow according to layer
  applyTwinLayerGlow();
}

function applyTwinLayerGlow() {
  document.querySelectorAll(".twin-node").forEach(node => {
    node.classList.remove("thermal-glow", "vibe-glow");
    if (currentTwinLayer === 'thermal') {
      node.classList.add("thermal-glow");
    } else if (currentTwinLayer === 'vibration') {
      node.classList.add("vibe-glow");
    }
  });
}

async function selectTwinMachine(machineCode) {
  currentSelectedMachine = machineCode;
  playCyberBeep(880, 'sine', 0.05);

  // Update 3D Hologram & FFT Spectrogram
  if (typeof updateThreeMachine === "function") {
    updateThreeMachine(machineCode);
  }
  if (typeof updateFftTarget === "function") {
    updateFftTarget(machineCode);
  }

  // Highlight active node on canvas
  document.querySelectorAll(".twin-node").forEach(node => {
    node.classList.remove("ring-2", "ring-sky-400", "scale-105");
  });
  const activeNode = document.getElementById(`twin-node-${machineCode}`);
  if (activeNode) {
    activeNode.classList.add("ring-2", "ring-sky-400", "scale-105");
  }

  // Update HUD Drawer
  try {
    const res = await fetch(`${API_BASE}/machines/${machineCode}`);
    if (!res.ok) return;
    const m = await res.json();

    const predRes = await fetch(`${API_BASE}/predictions/latest/${machineCode}`);
    const pred = await predRes.json();

    document.getElementById("hud-machine-code").innerText = m.machine_code;
    document.getElementById("hud-machine-name").innerText = `${m.name} (${m.department})`;

    const badge = document.getElementById("hud-machine-badge");
    badge.innerText = m.status;
    badge.className = `px-2.5 py-1 rounded-full text-xs font-bold ${
      m.status === 'HEALTHY' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
      (m.status === 'CRITICAL' ? 'bg-rose-950 text-rose-400 border border-rose-800' : 'bg-amber-950 text-amber-400 border border-amber-800')
    }`;

    document.getElementById("hud-health-score").innerText = `${pred.health_score.toFixed(0)}%`;
    document.getElementById("hud-pred-issue").innerText = pred.predicted_failure_type;
    document.getElementById("hud-rul-hours").innerText = pred.estimated_rul_hours ? `${pred.estimated_rul_hours.toFixed(0)} Hours` : "2,400+ Hours";

    const reading = m.latest_reading || {};
    document.getElementById("hud-temp").innerText = `${reading.temperature || m.baseline_temp} °C`;
    document.getElementById("hud-vib").innerText = `${reading.vibration_rms || m.baseline_vibration} g`;
    document.getElementById("hud-curr").innerText = `${reading.current_amp || m.baseline_current} A`;
    document.getElementById("hud-rpm").innerText = `${reading.rpm || m.baseline_rpm} RPM`;
  } catch (err) {
    console.error("Twin HUD update failed:", err);
  }
}

function updateTwinNodesFromSummary(attentionList) {
  if (!attentionList) return;
  // Dynamic updates if needed for status badges
}

// ========================================================
// 6. MACHINE DETAILS & XAI MODAL
// ========================================================
async function viewMachineDetail(machineCode) {
  currentSelectedMachine = machineCode;
  const modal = document.getElementById("machine-detail-modal");
  modal.classList.remove("hidden");

  try {
    const res = await fetch(`${API_BASE}/machines/${machineCode}`);
    const machine = await res.json();

    const predRes = await fetch(`${API_BASE}/predictions/latest/${machineCode}`);
    const prediction = await predRes.json();

    document.getElementById("modal-machine-name").innerText = `${machine.machine_code}: ${machine.name}`;
    document.getElementById("modal-machine-sub").innerText = `${machine.department} • ${machine.operating_hours} Operating Hours`;

    const badge = document.getElementById("modal-machine-badge");
    badge.innerText = machine.status;
    badge.className = `px-2.5 py-0.5 rounded-full text-xs font-bold ${
      machine.status === 'HEALTHY' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
      (machine.status === 'CRITICAL' ? 'bg-rose-950 text-rose-400 border border-rose-800' : 'bg-amber-950 text-amber-400 border border-amber-800')
    }`;

    const reading = machine.latest_reading || {};
    document.getElementById("modal-temp").innerText = `${reading.temperature || machine.baseline_temp} °C`;
    document.getElementById("modal-vib").innerText = `${reading.vibration_rms || machine.baseline_vibration} g`;
    document.getElementById("modal-curr").innerText = `${reading.current_amp || machine.baseline_current} A`;
    document.getElementById("modal-rpm").innerText = `${reading.rpm || machine.baseline_rpm} RPM`;

    // AI Prediction Details
    document.getElementById("modal-pred-issue").innerText = prediction.predicted_failure_type;
    document.getElementById("modal-pred-rul").innerText = prediction.estimated_rul_hours ? `${prediction.estimated_rul_hours} Hours` : "N/A";

    // Render SHAP Factors
    const shapContainer = document.getElementById("modal-shap-container");
    shapContainer.innerHTML = '<span class="text-xs uppercase font-bold text-slate-400 block mb-2">Explainable AI (SHAP Feature Importance)</span>';
    if (prediction.shap_impact_factors) {
      prediction.shap_impact_factors.forEach(f => {
        const pct = Math.round(f.impact * 100);
        const barColor = f.name.includes("Vibration") ? "bg-rose-500" : (f.name.includes("Temp") ? "bg-amber-500" : "bg-sky-500");
        const div = document.createElement("div");
        div.innerHTML = `
          <div class="flex justify-between text-xs mb-1">
            <span class="text-slate-300">${f.name}</span>
            <span class="text-slate-200 font-mono font-bold">+${pct}%</span>
          </div>
          <div class="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div class="${barColor} h-full rounded-full" style="width: ${pct}%;"></div>
          </div>
        `;
        shapContainer.appendChild(div);
      });
    }

    // Recommendations
    const recommsList = document.getElementById("modal-recomms");
    recommsList.innerHTML = "";
    if (prediction.recommendations) {
      prediction.recommendations.forEach(r => {
        const li = document.createElement("li");
        li.innerText = r;
        recommsList.appendChild(li);
      });
    }

    // Render Telemetry Line Chart
    renderTelemetryChart(machineCode);
  } catch (err) {
    console.error("Machine detail fetch failed:", err);
  }
}

function closeMachineDetail() {
  document.getElementById("machine-detail-modal").classList.add("hidden");
}

async function renderTelemetryChart(machineCode) {
  try {
    const res = await fetch(`${API_BASE}/telemetry/history/${machineCode}?limit=25`);
    const history = await res.json();

    const labels = history.map((_, i) => `T-${history.length - i}`);
    const vibData = history.map(h => h.vibration_rms);
    const tempData = history.map(h => h.temperature);

    const ctx = document.getElementById("telemetryChart").getContext("2d");
    if (telemetryChartInstance) telemetryChartInstance.destroy();

    telemetryChartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels: labels,
        datasets: [
          {
            label: "Vibration RMS (g)",
            data: vibData,
            borderColor: "#f43f5e",
            backgroundColor: "rgba(244, 63, 94, 0.1)",
            tension: 0.35,
            fill: true,
            yAxisID: "y"
          },
          {
            label: "Temperature (°C)",
            data: tempData,
            borderColor: "#38bdf8",
            backgroundColor: "rgba(56, 189, 248, 0.05)",
            tension: 0.35,
            fill: false,
            yAxisID: "y1"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { color: "#1e293b" }, ticks: { color: "#64748b" } },
          y: { position: "left", grid: { color: "#1e293b" }, ticks: { color: "#f43f5e" } },
          y1: { position: "right", grid: { drawOnChartArea: false }, ticks: { color: "#38bdf8" } }
        },
        plugins: {
          legend: { labels: { color: "#cbd5e1" } }
        }
      }
    });
  } catch (err) {
    console.error("Telemetry chart failed:", err);
  }
}

// ========================================================
// 7. ALERTS CENTER & MAINTENANCE WORK ORDERS
// ========================================================
async function fetchAlerts() {
  try {
    const res = await fetch(`${API_BASE}/alerts`);
    const alerts = await res.json();
    const list = document.getElementById("alerts-list");
    if (!list) return;
    list.innerHTML = "";

    alerts.forEach(a => {
      const isCritical = a.severity === 'CRITICAL';
      const badge = isCritical ? 'bg-rose-950 text-rose-400 border-rose-800' : 'bg-amber-950 text-amber-400 border-amber-800';
      const item = document.createElement("div");
      item.className = "bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3";
      item.innerHTML = `
        <div class="flex items-start space-x-3">
          <div class="p-2 rounded-xl ${badge} mt-1">
            <i class="fa-solid fa-triangle-exclamation"></i>
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs px-2 py-0.5 rounded font-bold border ${badge}">${a.severity}</span>
              <h4 class="text-sm font-bold text-slate-100">${a.title}</h4>
            </div>
            <p class="text-xs text-slate-400 mt-1">${a.message}</p>
            <span class="text-[10px] text-slate-500 mt-1 block">Machine: ${a.machine_code} • Triggered: ${new Date(a.triggered_at).toLocaleTimeString()}</span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${a.status === 'ACTIVE' ? `
            <button onclick="resolveAlert('${a.id}')" class="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 font-semibold transition">
              Acknowledge & Resolve
            </button>
          ` : `
            <span class="text-xs text-emerald-400 font-semibold px-2 py-1 bg-emerald-950/50 rounded-lg border border-emerald-900">RESOLVED</span>
          `}
        </div>
      `;
      list.appendChild(item);
    });
  } catch (err) {
    console.error("Fetch alerts failed:", err);
  }
}

async function resolveAlert(alertId) {
  await fetch(`${API_BASE}/alerts/${alertId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "RESOLVED" })
  });
  fetchAlerts();
  fetchDashboardSummary();
}

async function fetchMaintenance() {
  try {
    const res = await fetch(`${API_BASE}/maintenance`);
    const records = await res.json();
    const list = document.getElementById("maintenance-list");
    if (!list) return;
    list.innerHTML = "";

    records.forEach(r => {
      const isUrgent = r.priority === 'URGENT' || r.priority === 'HIGH';
      const prioBadge = isUrgent ? 'bg-rose-950 text-rose-400 border-rose-800' : 'bg-slate-800 text-slate-300 border-slate-700';

      const item = document.createElement("div");
      item.className = "bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3";
      item.innerHTML = `
        <div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-mono font-bold text-sky-400">${r.work_order_code}</span>
            <span class="text-xs px-2 py-0.5 rounded font-bold border ${prioBadge}">${r.priority}</span>
            <span class="text-xs text-slate-400">• ${r.machine_code}</span>
          </div>
          <h4 class="text-sm font-bold text-slate-100 mt-1">${r.title}</h4>
          <p class="text-xs text-slate-400 mt-0.5">${r.description || 'Routine preventive service'}</p>
        </div>
        <div class="flex items-center gap-3">
          <span class="text-xs px-2.5 py-1 rounded-lg font-bold bg-slate-950 border border-slate-800 text-slate-300">${r.status}</span>
          ${r.status !== 'COMPLETED' ? `
            <button onclick="advanceWorkOrder('${r.id}', 'COMPLETED')" class="text-xs bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-600/50 px-3 py-1.5 rounded-lg font-semibold transition">
              Mark Complete
            </button>
          ` : ''}
        </div>
      `;
      list.appendChild(item);
    });
  } catch (err) {
    console.error("Fetch maintenance failed:", err);
  }
}

async function advanceWorkOrder(id, status) {
  await fetch(`${API_BASE}/maintenance/${id}/status?new_status=${status}`, { method: "PATCH" });
  fetchMaintenance();
  fetchDashboardSummary();
}

async function createTicketFromModal() {
  closeMachineDetail();
  await fetch(`${API_BASE}/maintenance`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      machine_id: currentSelectedMachine,
      title: `${currentSelectedMachine} Spindle Bearing Overhaul`,
      description: "Triggered from AI Diagnostics: Vibration RMS spiked. Bearing replacement and lubrication recommended.",
      priority: "HIGH",
      estimated_cost: 320.0
    })
  });
  switchTab("maintenance");
  fetchMaintenance();
}

function promptNewWorkOrder() {
  const machine = prompt("Enter machine code (e.g. CNC-002, Motor-003):", "CNC-002");
  if (!machine) return;
  const title = prompt("Enter maintenance task description:", "Urgent bearing overhaul and alignment");
  if (!title) return;

  fetch(`${API_BASE}/maintenance`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      machine_id: machine,
      title: title,
      priority: "URGENT",
      estimated_cost: 450.0
    })
  }).then(() => {
    fetchMaintenance();
    fetchDashboardSummary();
  });
}

// ========================================================
// 8. FAULT INJECTION (VIVA / PRESENTATION TOOL)
// ========================================================
function openFaultModal() {
  document.getElementById("fault-modal").classList.remove("hidden");
}

function closeFaultModal() {
  document.getElementById("fault-modal").classList.add("hidden");
}

async function executeFaultInjection() {
  const machine = document.getElementById("fault-target-machine").value;
  const faultType = document.getElementById("fault-type").value;
  closeFaultModal();

  let temp = 65.0, vib = 0.35, curr = 7.5, rpm = 1450.0;
  if (faultType === "bearing") {
    temp = 81.5; vib = 0.88; curr = 9.4; rpm = 1430.0;
  } else if (faultType === "thermal") {
    temp = 89.0; vib = 0.42; curr = 8.1; rpm = 1440.0;
  } else if (faultType === "electrical") {
    temp = 73.0; vib = 0.52; curr = 13.8; rpm = 1370.0;
  } else if (faultType === "recover") {
    temp = 64.5; vib = 0.32; curr = 7.3; rpm = 1450.0;
  }

  try {
    await fetch(`${API_BASE}/telemetry/ingest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        machine_code: machine,
        temperature: temp,
        vibration_rms: vib,
        current_amp: curr,
        rpm: rpm,
        pressure_bar: 6.0
      })
    });
    playWarningAlarm();
    alert(`Scenario Injected: ${machine} updated to ${faultType.toUpperCase()} telemetry!`);
    fetchDashboardSummary();
    fetchMachines();
  } catch (err) {
    alert("Injection failed: " + err);
  }
}

// ========================================================
// 9. AI COPILOT CONVERSATIONAL ASSISTANT
// ========================================================
function askCopilotAboutMachine(code) {
  switchTab("copilot");
  sendCopilotQuery(`Why is ${code} flagged and what is its remaining useful life?`);
}

function sendCopilotQuery(queryText) {
  const input = document.getElementById("copilot-input");
  if (input) input.value = queryText;
  handleCopilotSubmit();
}

async function handleCopilotSubmit(e) {
  if (e) e.preventDefault();
  const input = document.getElementById("copilot-input");
  const msg = input.value.trim();
  if (!msg) return;

  const feed = document.getElementById("copilot-chat-feed");
  input.value = "";

  // Append User Bubble
  const userDiv = document.createElement("div");
  userDiv.className = "flex items-start justify-end gap-3";
  userDiv.innerHTML = `
    <div class="chat-bubble-user p-3.5 text-xs text-white max-w-lg shadow">
      ${escapeHtml(msg)}
    </div>
    <div class="w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0 text-xs font-bold shadow">
      ${currentUser.name[0]}
    </div>
  `;
  feed.appendChild(userDiv);

  // Append Typing Placeholder
  const typingDiv = document.createElement("div");
  typingDiv.id = "copilot-typing";
  typingDiv.className = "flex items-start gap-3";
  typingDiv.innerHTML = `
    <div class="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 text-xs shadow">
      <i class="fa-solid fa-robot"></i>
    </div>
    <div class="chat-bubble-bot p-3 text-xs text-slate-400 italic">
      <i class="fa-solid fa-spinner fa-spin mr-1"></i> FactoryMind AI analyzing sensor vectors & telemetry history...
    </div>
  `;
  feed.appendChild(typingDiv);
  feed.scrollTop = feed.scrollHeight;

  try {
    const res = await fetch(`${API_BASE}/copilot/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: msg })
    });
    const data = await res.json();
    typingDiv.remove();

    // Render formatted markdown response
    const botDiv = document.createElement("div");
    botDiv.className = "flex items-start gap-3";

    // Format Markdown paragraphs & lists
    let formattedText = data.reply
      .replace(/### (.*?)\n/g, '<h4 class="font-bold text-sky-400 text-sm mb-1">$1</h4>')
      .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white">$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="bg-slate-900 px-1 py-0.5 rounded text-amber-300 font-mono">$1</code>')
      .replace(/\n- (.*?)/g, '<li class="ml-4 list-disc text-slate-300">$1</li>')
      .replace(/\n/g, '<br>');

    let actionButtonsHtml = "";
    if (data.suggested_actions && data.suggested_actions.length > 0) {
      actionButtonsHtml = `
        <div class="mt-3 pt-2 border-t border-slate-700/60 flex flex-wrap gap-1.5">
          ${data.suggested_actions.map(act => `
            <button onclick="sendCopilotQuery('${act}')" class="text-[10px] bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 px-2.5 py-1 rounded-lg transition">
              ${act}
            </button>
          `).join('')}
        </div>
      `;
    }

    botDiv.innerHTML = `
      <div class="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 text-xs shadow">
        <i class="fa-solid fa-robot"></i>
      </div>
      <div class="chat-bubble-bot p-4 text-xs text-slate-200 leading-relaxed max-w-xl shadow">
        ${formattedText}
        ${actionButtonsHtml}
      </div>
    `;
    feed.appendChild(botDiv);
    feed.scrollTop = feed.scrollHeight;
  } catch (err) {
    typingDiv.remove();
    console.error("Copilot chat failed:", err);
  }
}

// ========================================================
// 10. EXECUTIVE SHIFT & COMPLIANCE REPORT GENERATOR
// ========================================================
async function generateShiftReportData() {
  document.getElementById("report-timestamp").innerText = new Date().toLocaleString();

  try {
    const res = await fetch(`${API_BASE}/machines`);
    const machines = await res.json();

    const sumRes = await fetch(`${API_BASE}/analytics/summary`);
    const summary = await sumRes.json();

    document.getElementById("report-plant-health").innerText = `${summary.overall_plant_health}%`;
    document.getElementById("report-unresolved-alerts").innerText = `${summary.active_alerts_count} Alerts`;

    const tbody = document.getElementById("report-fleet-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    machines.forEach(m => {
      const pred = m.latest_prediction || {};
      const health = pred.health_score || 85;
      const issue = pred.predicted_failure_type || "Normal Operation";
      const rul = pred.estimated_rul_hours ? `${pred.estimated_rul_hours} hrs` : "2,400+ hrs";

      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-950/40 transition";
      tr.innerHTML = `
        <td class="p-3 font-mono font-bold text-sky-400 border-b border-slate-800">${m.machine_code}</td>
        <td class="p-3 text-slate-200 border-b border-slate-800">${m.name}</td>
        <td class="p-3 text-slate-400 border-b border-slate-800">${m.department}</td>
        <td class="p-3 font-bold ${health < 50 ? 'text-rose-400' : (health < 80 ? 'text-amber-400' : 'text-emerald-400')} border-b border-slate-800">${health}%</td>
        <td class="p-3 text-slate-300 border-b border-slate-800">${issue}</td>
        <td class="p-3 font-mono text-slate-400 border-b border-slate-800">${rul}</td>
        <td class="p-3 border-b border-slate-800">
          <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
            m.status === 'HEALTHY' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
            (m.status === 'CRITICAL' ? 'bg-rose-950 text-rose-400 border border-rose-800' : 'bg-amber-950 text-amber-400 border border-amber-800')
          }">${m.status}</span>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error("Shift report generation failed:", err);
  }
}

function exportReportJSON() {
  fetch(`${API_BASE}/machines`)
    .then(r => r.json())
    .then(data => {
      const blob = new Blob([JSON.stringify({
        generated_at: new Date().toISOString(),
        officer: currentUser.name,
        role: currentUser.role,
        machines: data
      }, null, 2)], { type: "application/json" });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `factorymind-shift-report-${Date.now()}.json`;
      a.click();
    });
}

// ========================================================
// 11. ANALYTICS CHARTS & UTILS
// ========================================================
function renderAnalyticsCharts() {
  const ctx = document.getElementById("faultDistChart");
  if (!ctx) return;
  if (faultDistChartInstance) faultDistChartInstance.destroy();

  faultDistChartInstance = new Chart(ctx.getContext("2d"), {
    type: "doughnut",
    data: {
      labels: ["Bearing Degradation", "Thermal Overload", "Electrical Imbalance", "General Mechanical Wear"],
      datasets: [{
        data: [42, 26, 18, 14],
        backgroundColor: ["#f43f5e", "#f59e0b", "#38bdf8", "#818cf8"],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "right", labels: { color: "#cbd5e1", font: { size: 11 } } }
      }
    }
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.innerText = text;
  return div.innerHTML;
}

// ========================================================
// 12. INITIAL BOOT & REFRESH CYCLES
// ========================================================
window.addEventListener("DOMContentLoaded", () => {
  // Check stored user session
  const stored = localStorage.getItem("factorymind_user");
  if (stored) {
    try {
      currentUser = JSON.parse(stored);
      closeLoginOverlay();
      updateUserHeaderDisplay();
    } catch (_) {
      localStorage.removeItem("factorymind_user");
      openLoginOverlay();
    }
  } else {
    // Show inline login overlay directly so the public GitHub Pages URL opens immediately with Shreyas .M & custom name input
    openLoginOverlay();
  }

  fetchDashboardSummary();
  fetchMachines();
  fetchAlerts();
  fetchMaintenance();

  // Initialize FFT Spectrogram and Audio
  initFftSpectrogram();
  document.addEventListener("click", () => { initAudioContext(); }, { once: true });

  // Background polling every 4 seconds to reflect IoT streamer
  autoRefreshTimer = setInterval(() => {
    fetchDashboardSummary();
  }, 4000);
});

// ========================================================
// 13. CYBER-INDUSTRIAL AUDIO SYNTHESIZER (WEB AUDIO API)
// ========================================================
let audioCtx = null;
let isAudioEnabled = true;

function initAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function toggleAudio() {
  initAudioContext();
  isAudioEnabled = !isAudioEnabled;
  const btn = document.getElementById("btn-audio-toggle");
  if (btn) {
    if (isAudioEnabled) {
      btn.classList.add("audio-active");
      btn.classList.remove("opacity-60");
      btn.innerHTML = '<i class="fa-solid fa-volume-high text-sky-400"></i> <span id="audio-label" class="hidden sm:inline">SFX Active</span>';
      playCyberBeep(980, 'sine', 0.08);
    } else {
      btn.classList.remove("audio-active");
      btn.classList.add("opacity-60");
      btn.innerHTML = '<i class="fa-solid fa-volume-xmark text-slate-400"></i> <span id="audio-label" class="hidden sm:inline">Muted</span>';
    }
  }
}

function playCyberBeep(freq = 880, type = 'sine', duration = 0.06) {
  if (!isAudioEnabled) return;
  try {
    initAudioContext();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.3, audioCtx.currentTime + duration * 0.5);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.7, audioCtx.currentTime + duration);

    gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // Audio autoplay policy fallback
  }
}

function playWarningAlarm() {
  if (!isAudioEnabled) return;
  try {
    initAudioContext();
    if (!audioCtx) return;
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(750, audioCtx.currentTime);
    osc1.frequency.linearRampToValueAtTime(1200, audioCtx.currentTime + 0.15);
    osc1.frequency.linearRampToValueAtTime(750, audioCtx.currentTime + 0.3);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(375, audioCtx.currentTime);
    osc2.frequency.linearRampToValueAtTime(600, audioCtx.currentTime + 0.15);
    osc2.frequency.linearRampToValueAtTime(375, audioCtx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.07, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.32);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(audioCtx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(audioCtx.currentTime + 0.33);
    osc2.stop(audioCtx.currentTime + 0.33);
  } catch (e) {}
}

// ========================================================
// 14. DIGITAL TWIN 2.5D / 3D MODE CONTROLS
// ========================================================
let currentTwinMode = '2d'; // '2d' | '3d'

function setTwinMode(mode) {
  currentTwinMode = mode;
  playCyberBeep(720, 'sine', 0.05);

  const view2D = document.getElementById("twin-2d-view");
  const view3D = document.getElementById("twin-3d-view");
  const btn2D = document.getElementById("twin-mode-btn-2d");
  const btn3D = document.getElementById("twin-mode-btn-3d");

  if (mode === '3d') {
    if (view2D) view2D.classList.add("hidden");
    if (view3D) {
      view3D.classList.remove("hidden");
      view3D.classList.add("flex");
    }
    if (btn3D) {
      btn3D.className = "px-2.5 py-1 rounded-lg font-bold bg-sky-600 text-white flex items-center gap-1.5 transition";
    }
    if (btn2D) {
      btn2D.className = "px-2.5 py-1 rounded-lg font-bold text-slate-400 hover:text-slate-200 flex items-center gap-1.5 transition";
    }
    initThreeJsScene();
    updateThreeMachine(currentSelectedMachine);
  } else {
    if (view3D) {
      view3D.classList.add("hidden");
      view3D.classList.remove("flex");
    }
    if (view2D) view2D.classList.remove("hidden");
    if (btn2D) {
      btn2D.className = "px-2.5 py-1 rounded-lg font-bold bg-sky-600 text-white flex items-center gap-1.5 transition";
    }
    if (btn3D) {
      btn3D.className = "px-2.5 py-1 rounded-lg font-bold text-slate-400 hover:text-slate-200 flex items-center gap-1.5 transition";
    }
  }
}

// ========================================================
// 15. THREE.JS 3D WEBGL INTERACTIVE MACHINE HOLOGRAM
// ========================================================
let threeScene, threeCamera, threeRenderer, threeMeshGroup;
let threeHotspots = {};
let isThreeInitialized = false;
let isMouseDown = false;
let mouseX = 0, mouseY = 0;
let targetRotationX = 0.25;
let targetRotationY = 0.6;
let rotationX = 0.25;
let rotationY = 0.6;
let spindleRotator = null;

function initThreeJsScene() {
  if (isThreeInitialized) {
    onWindowResizeThree();
    return;
  }
  if (typeof THREE === "undefined") {
    console.warn("Three.js not yet loaded from CDN.");
    return;
  }

  const container = document.getElementById("threejs-canvas-wrapper");
  if (!container) return;

  const width = container.clientWidth || 600;
  const height = container.clientHeight || 370;

  // 1. Scene & Industrial Fog
  threeScene = new THREE.Scene();
  threeScene.fog = new THREE.FogExp2(0x030712, 0.035);

  // 2. Camera
  threeCamera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  threeCamera.position.set(0, 3.2, 8.5);
  threeCamera.lookAt(0, 0, 0);

  // 3. Renderer
  threeRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  threeRenderer.setSize(width, height);
  threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  threeRenderer.shadowMap.enabled = true;
  threeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.appendChild(threeRenderer.domElement);
  threeRenderer.domElement.style.outline = "none";
  threeRenderer.domElement.style.borderRadius = "0.75rem";

  // 4. Industrial Directional & Ambient Lighting
  const ambientLight = new THREE.AmbientLight(0x1e293b, 2.0);
  threeScene.add(ambientLight);

  const mainDirLight = new THREE.DirectionalLight(0x38bdf8, 2.5);
  mainDirLight.position.set(5, 10, 7);
  mainDirLight.castShadow = true;
  threeScene.add(mainDirLight);

  const fillLight = new THREE.DirectionalLight(0x818cf8, 1.3);
  fillLight.position.set(-6, -2, -4);
  threeScene.add(fillLight);

  const accentPoint = new THREE.PointLight(0x06b6d4, 2.2, 15);
  accentPoint.position.set(0, 1.2, 3);
  threeScene.add(accentPoint);

  // 5. Floor Cyber Grid Helper
  const gridHelper = new THREE.GridHelper(16, 24, 0x0284c7, 0x1e293b);
  gridHelper.position.y = -2;
  threeScene.add(gridHelper);

  // 6. Build CNC Spindle Assembly Model
  threeMeshGroup = new THREE.Group();
  threeScene.add(threeMeshGroup);

  buildCncAssemblyModel();

  // 7. Interactive Mouse / Touch Orbit Controls
  setupThreeInteraction(container);

  isThreeInitialized = true;
  animateThree();

  window.addEventListener('resize', onWindowResizeThree);
}

function buildCncAssemblyModel() {
  while (threeMeshGroup.children.length > 0) {
    threeMeshGroup.remove(threeMeshGroup.children[0]);
  }

  // Materials
  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.3
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.85
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.75
  });
  const goldCoatingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.9
  });
  const glowBearingMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.85,
    roughness: 0.2
  });
  const glowThermalMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.6,
    roughness: 0.3
  });
  const glowMotorMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.5,
    roughness: 0.3
  });

  // Base machine pedestal bed
  const bedGeo = new THREE.BoxGeometry(4.4, 0.5, 3.2);
  const bed = new THREE.Mesh(bedGeo, castIronMat);
  bed.position.y = -1.75;
  bed.castShadow = true;
  bed.receiveShadow = true;
  threeMeshGroup.add(bed);

  // Upright machine column
  const colGeo = new THREE.BoxGeometry(1.6, 2.6, 1.8);
  const col = new THREE.Mesh(colGeo, darkSteelMat);
  col.position.set(-1.0, -0.4, 0);
  threeMeshGroup.add(col);

  // Motor / Drive Housing
  const motorGeo = new THREE.CylinderGeometry(0.75, 0.75, 2.2, 32);
  motorGeo.rotateZ(Math.PI / 2);
  const motor = new THREE.Mesh(motorGeo, darkSteelMat);
  motor.position.set(-0.6, 0.5, 0);
  threeMeshGroup.add(motor);

  // Motor Cooling Ribs
  for (let i = -0.8; i <= 0.8; i += 0.28) {
    const ringGeo = new THREE.TorusGeometry(0.8, 0.035, 12, 32);
    ringGeo.rotateY(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, steelMat);
    ring.position.set(i - 0.6, 0.5, 0);
    threeMeshGroup.add(ring);
  }

  // Spindle Headstock Housing
  const headGeo = new THREE.CylinderGeometry(0.65, 0.65, 2.2, 32);
  const head = new THREE.Mesh(headGeo, steelMat);
  head.position.set(1.1, 0.5, 0);
  head.rotation.z = -Math.PI / 2;
  threeMeshGroup.add(head);

  // Spindle Front Bearing Collar
  const collarGeo = new THREE.CylinderGeometry(0.55, 0.58, 0.45, 32);
  collarGeo.rotateZ(-Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, steelMat);
  collar.position.set(2.3, 0.5, 0);
  threeMeshGroup.add(collar);

  // Rotating Chuck & Spindle Tool
  spindleRotator = new THREE.Group();
  spindleRotator.position.set(2.5, 0.5, 0);

  const chuckGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.5, 6);
  chuckGeo.rotateZ(-Math.PI / 2);
  const chuck = new THREE.Mesh(chuckGeo, darkSteelMat);
  spindleRotator.add(chuck);

  // Tool bit
  const toolGeo = new THREE.ConeGeometry(0.12, 0.8, 16);
  toolGeo.rotateZ(-Math.PI / 2);
  toolGeo.translate(0.65, 0, 0);
  const tool = new THREE.Mesh(toolGeo, goldCoatingMat);
  spindleRotator.add(tool);

  threeMeshGroup.add(spindleRotator);

  // Hotspot 1: Spindle Bearing (Pulsing Sphere)
  const hsBearingGeo = new THREE.SphereGeometry(0.22, 24, 24);
  const hsBearing = new THREE.Mesh(hsBearingGeo, glowBearingMat);
  hsBearing.position.set(2.1, 0.95, 0.35);
  threeMeshGroup.add(hsBearing);
  threeHotspots.bearing = hsBearing;

  // Hotspot 2: Thermal Casing
  const hsThermalGeo = new THREE.SphereGeometry(0.22, 24, 24);
  const hsThermal = new THREE.Mesh(hsThermalGeo, glowThermalMat);
  hsThermal.position.set(-0.6, 1.25, 0.2);
  threeMeshGroup.add(hsThermal);
  threeHotspots.thermal = hsThermal;

  // Hotspot 3: Drive Inverter
  const hsMotorGeo = new THREE.SphereGeometry(0.22, 24, 24);
  const hsMotor = new THREE.Mesh(hsMotorGeo, glowMotorMat);
  hsMotor.position.set(-1.6, 0.5, 0.4);
  threeMeshGroup.add(hsMotor);
  threeHotspots.motor = hsMotor;
}

function setupThreeInteraction(container) {
  const dom = container;
  dom.style.cursor = "grab";

  dom.addEventListener("mousedown", (e) => {
    isMouseDown = true;
    mouseX = e.clientX;
    mouseY = e.clientY;
    dom.style.cursor = "grabbing";
    initAudioContext();
  });

  window.addEventListener("mouseup", () => {
    isMouseDown = false;
    dom.style.cursor = "grab";
  });

  window.addEventListener("mousemove", (e) => {
    if (!isMouseDown) return;
    const deltaX = e.clientX - mouseX;
    const deltaY = e.clientY - mouseY;
    mouseX = e.clientX;
    mouseY = e.clientY;

    targetRotationY += deltaX * 0.008;
    targetRotationX += deltaY * 0.008;
    targetRotationX = Math.max(-0.8, Math.min(0.8, targetRotationX));
  });

  dom.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) {
      isMouseDown = true;
      mouseX = e.touches[0].clientX;
      mouseY = e.touches[0].clientY;
      initAudioContext();
    }
  }, { passive: true });

  window.addEventListener("touchend", () => { isMouseDown = false; });

  window.addEventListener("touchmove", (e) => {
    if (!isMouseDown || e.touches.length !== 1) return;
    const deltaX = e.touches[0].clientX - mouseX;
    const deltaY = e.touches[0].clientY - mouseY;
    mouseX = e.touches[0].clientX;
    mouseY = e.touches[0].clientY;

    targetRotationY += deltaX * 0.01;
    targetRotationX += deltaY * 0.01;
    targetRotationX = Math.max(-0.8, Math.min(0.8, targetRotationX));
  }, { passive: true });

  dom.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (threeCamera) {
      threeCamera.position.z += e.deltaY * 0.006;
      threeCamera.position.z = Math.max(4.5, Math.min(14.0, threeCamera.position.z));
    }
  }, { passive: false });
}

function onWindowResizeThree() {
  if (!threeCamera || !threeRenderer) return;
  const container = document.getElementById("threejs-canvas-wrapper");
  if (!container) return;
  const w = container.clientWidth || 600;
  const h = container.clientHeight || 370;
  threeCamera.aspect = w / h;
  threeCamera.updateProjectionMatrix();
  threeRenderer.setSize(w, h);
}

function animateThree() {
  requestAnimationFrame(animateThree);

  rotationX += (targetRotationX - rotationX) * 0.08;
  rotationY += (targetRotationY - rotationY) * 0.08;

  if (threeMeshGroup) {
    threeMeshGroup.rotation.x = rotationX;
    threeMeshGroup.rotation.y = rotationY;
  }

  if (spindleRotator) {
    spindleRotator.rotation.x += 0.08;
  }

  const time = Date.now() * 0.004;
  if (threeHotspots.bearing) {
    const scale = 1.0 + Math.sin(time * 2.2) * 0.18;
    threeHotspots.bearing.scale.set(scale, scale, scale);
  }
  if (threeHotspots.thermal) {
    const scale = 1.0 + Math.cos(time * 1.8) * 0.15;
    threeHotspots.thermal.scale.set(scale, scale, scale);
  }
  if (threeHotspots.motor) {
    const scale = 1.0 + Math.sin(time * 1.4) * 0.12;
    threeHotspots.motor.scale.set(scale, scale, scale);
  }

  if (threeRenderer && threeScene && threeCamera) {
    threeRenderer.render(threeScene, threeCamera);
  }
}

function focusHotspot(part) {
  playCyberBeep(1100, 'triangle', 0.09);
  if (!threeMeshGroup) return;

  if (part === 'bearing') {
    targetRotationY = 0.85;
    targetRotationX = 0.35;
  } else if (part === 'thermal') {
    targetRotationY = -0.3;
    targetRotationX = 0.45;
  } else if (part === 'motor') {
    targetRotationY = -0.9;
    targetRotationX = 0.2;
  }
}

function updateThreeMachine(machineCode) {
  const label = document.getElementById("three-model-label");
  if (label) {
    const names = {
      "CNC-001": "CNC Milling Center (5-Axis Spindle)",
      "CNC-002": "CNC Lathe Turning Spindle (Degrading Bearing)",
      "Motor-003": "Primary Induction Drive Motor (Thermal Overload)",
      "Pump-004": "High-Pressure Hydraulic Pump",
      "Compressor-01": "Rotary Screw Air Compressor",
      "Robot-06": "6-Axis Articulated Robot Arm"
    };
    label.innerText = names[machineCode] || `${machineCode} Industrial Assembly`;
  }

  if (threeHotspots.bearing) {
    if (machineCode === "CNC-002") {
      threeHotspots.bearing.material.emissiveIntensity = 1.8;
      threeHotspots.bearing.material.color.setHex(0xf43f5e);
    } else {
      threeHotspots.bearing.material.emissiveIntensity = 0.5;
    }
  }

  if (threeHotspots.thermal) {
    if (machineCode === "Motor-003") {
      threeHotspots.thermal.material.emissiveIntensity = 2.0;
      threeHotspots.thermal.material.color.setHex(0xef4444);
    } else {
      threeHotspots.thermal.material.emissiveIntensity = 0.5;
    }
  }
}

// ========================================================
// 16. LIVE FFT HARMONIC SPECTROGRAM CANVAS
// ========================================================
let fftCanvas = null;
let fftCtx = null;
let fftTargetMachine = "CNC-002";

function initFftSpectrogram() {
  fftCanvas = document.getElementById("hudFftCanvas");
  if (!fftCanvas) return;
  fftCtx = fftCanvas.getContext("2d");
  animateFftSpectrogram();
}

function updateFftTarget(machineCode) {
  fftTargetMachine = machineCode;
  const label = document.getElementById("hud-fft-label");
  if (!label) return;

  if (machineCode === "CNC-002") {
    label.innerText = "2X & BPFO Spike (184Hz Bearing)";
    label.className = "text-rose-400 font-bold";
  } else if (machineCode === "Motor-003") {
    label.innerText = "1X Unbalance & 3X Harmonics";
    label.className = "text-rose-400 font-bold";
  } else {
    label.innerText = "Harmonics Nominal (< 0.25g)";
    label.className = "text-emerald-400 font-semibold";
  }
}

function animateFftSpectrogram() {
  if (!fftCanvas || !fftCtx) {
    fftCanvas = document.getElementById("hudFftCanvas");
    if (fftCanvas) fftCtx = fftCanvas.getContext("2d");
    else return;
  }

  const w = fftCanvas.width;
  const h = fftCanvas.height;
  const now = Date.now() * 0.005;

  fftCtx.fillStyle = "rgba(3, 7, 18, 0.35)";
  fftCtx.fillRect(0, 0, w, h);

  fftCtx.strokeStyle = "rgba(30, 41, 59, 0.4)";
  fftCtx.lineWidth = 1;
  fftCtx.beginPath();
  fftCtx.moveTo(0, h * 0.33); fftCtx.lineTo(w, h * 0.33);
  fftCtx.moveTo(0, h * 0.66); fftCtx.lineTo(w, h * 0.66);
  fftCtx.stroke();

  const numBars = 36;
  const barWidth = (w - numBars) / numBars;

  for (let i = 0; i < numBars; i++) {
    const x = i * (barWidth + 1);
    let amplitude = 0.12 + Math.sin(now * 1.5 + i * 0.4) * 0.06;

    if (fftTargetMachine === "CNC-002") {
      if (Math.abs(i - 12) <= 1) {
        amplitude = 0.72 + Math.sin(now * 3 + i) * 0.15;
      }
      if (Math.abs(i - 26) <= 1) {
        amplitude = 0.88 + Math.cos(now * 4 + i) * 0.10;
      }
    } else if (fftTargetMachine === "Motor-003") {
      if (Math.abs(i - 6) <= 2) {
        amplitude = 0.95 + Math.sin(now * 3.5 + i) * 0.05;
      }
      if (Math.abs(i - 18) <= 1) {
        amplitude = 0.65 + Math.cos(now * 2.5 + i) * 0.12;
      }
    } else {
      if (i === 6) amplitude = 0.38 + Math.sin(now * 2) * 0.05;
      else amplitude = 0.10 + Math.sin(now * 1.2 + i * 0.5) * 0.04;
    }

    const barHeight = Math.min(h - 4, Math.max(3, amplitude * (h - 4)));
    const y = h - barHeight;

    const grad = fftCtx.createLinearGradient(0, y, 0, h);
    if (amplitude > 0.75) {
      grad.addColorStop(0, "#f43f5e");
      grad.addColorStop(1, "#881337");
    } else if (amplitude > 0.5) {
      grad.addColorStop(0, "#f59e0b");
      grad.addColorStop(1, "#78350f");
    } else {
      grad.addColorStop(0, "#38bdf8");
      grad.addColorStop(1, "#0369a1");
    }

    fftCtx.fillStyle = grad;
    fftCtx.fillRect(x, y, barWidth, barHeight);
  }

  requestAnimationFrame(animateFftSpectrogram);
}
