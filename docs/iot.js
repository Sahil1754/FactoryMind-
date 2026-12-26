// =============================================================================
// FactoryMind AI — IoT Edge Device Hub & Web Serial Hardware Bridge (iot.js)
// Supports:
//  1. Real ESP32 / Arduino USB connection via Web Serial API (Chrome / Edge)
//  2. Live Device Registry & Heartbeat Monitor (REST /api/v1/iot/devices)
//  3. 2-Way Actuator / Relay Controls (Cooling Fan, E-Stop, Buzzer, LED)
//  4. Interactive Sensor Simulator Sliders & Auto-Stream Mode
//  5. Live Raw Telemetry Terminal (HTTP / Serial / MQTT log)
//  6. Dynamic ESP32 Firmware Code Generator (.ino download & copy)
// =============================================================================

let iotDevices = [];
let iotActiveDeviceId = "ESP32-CNC-001";
let iotSerialPort = null;
let iotSerialReader = null;
let iotSerialWriter = null;
let iotSerialConnected = false;
let iotAutoStreamTimer = null;
let iotPacketCount = 0;

function iotLog(line, level = "info") {
  const term = document.getElementById("iot-serial-terminal");
  if (!term) return;
  const ts = new Date().toLocaleTimeString();
  const color =
    level === "ok" ? "text-emerald-400" :
    level === "warn" ? "text-amber-400" :
    level === "err" ? "text-rose-400" :
    level === "tx" ? "text-indigo-300" :
    "text-sky-300";

  const row = document.createElement("div");
  row.className = `font-mono text-[11px] leading-relaxed ${color} break-all`;
  row.textContent = `[${ts}] ${line}`;
  term.appendChild(row);
  while (term.children.length > 80) {
    term.removeChild(term.firstChild);
  }
  term.scrollTop = term.scrollHeight;
}

function clearIotTerminal() {
  const term = document.getElementById("iot-serial-terminal");
  if (term) term.innerHTML = "";
  iotLog("Terminal cleared. Ready for ESP32 USB Serial or HTTP packets.", "info");
}

async function fetchIotDevices() {
  try {
    const res = await fetch(`${API_BASE}/iot/devices`);
    if (!res.ok) return;
    iotDevices = await res.json();
    renderIotDevices();
    updateIotHeaderKpis();
    if (iotDevices.length > 0 && !iotDevices.some(d => d.device_id === iotActiveDeviceId)) {
      iotActiveDeviceId = iotDevices[0].device_id;
    }
    syncIotActuatorButtons();
    updateIotFirmwarePreview();
  } catch (err) {
    console.error("Failed to fetch IoT devices:", err);
  }
}

function updateIotHeaderKpis() {
  const totalEl = document.getElementById("iot-kpi-total");
  const onlineEl = document.getElementById("iot-kpi-online");
  const pktsEl = document.getElementById("iot-kpi-packets");
  const usbEl = document.getElementById("iot-kpi-usb");
  const navDot = document.getElementById("iot-nav-dot");

  const onlineCount = iotDevices.filter(d => d.status === "ONLINE").length;
  const totalPackets = iotDevices.reduce((s, d) => s + (d.packet_count || 0), 0) + iotPacketCount;

  if (totalEl) totalEl.innerText = iotDevices.length;
  if (onlineEl) onlineEl.innerText = onlineCount;
  if (pktsEl) pktsEl.innerText = totalPackets;
  if (usbEl) {
    usbEl.innerText = iotSerialConnected ? "CONNECTED" : "DISCONNECTED";
    usbEl.className = iotSerialConnected ? "text-base font-extrabold text-emerald-400" : "text-base font-extrabold text-slate-400";
  }
  if (navDot) {
    navDot.className = iotSerialConnected
      ? "w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"
      : "w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse";
  }
}

function renderIotDevices() {
  const grid = document.getElementById("iot-devices-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const selectEl = document.getElementById("iot-control-device");
  if (selectEl) {
    const prev = selectEl.value;
    selectEl.innerHTML = iotDevices.map(d =>
      `<option value="${d.device_id}">${d.device_id} → ${d.machine_code}</option>`
    ).join("");
    if (iotDevices.some(d => d.device_id === prev)) selectEl.value = prev;
    else selectEl.value = iotActiveDeviceId;
  }

  iotDevices.forEach(d => {
    const isOnline = d.status === "ONLINE";
    const isSelected = d.device_id === iotActiveDeviceId;
    const statusCls = isOnline
      ? "bg-emerald-950 text-emerald-400 border-emerald-800"
      : "bg-amber-950 text-amber-400 border-amber-800";

    const rssiPct = Math.max(10, Math.min(100, Math.round((d.rssi_dbm + 100) * 1.6)));
    const acts = d.actuators || {};

    const card = document.createElement("div");
    card.className = `bg-slate-900 border ${isSelected ? "border-sky-500 ring-1 ring-sky-500/40" : "border-slate-800"} p-4 rounded-2xl space-y-3 cursor-pointer transition hover:border-slate-600`;
    card.onclick = () => selectIotDevice(d.device_id);

    card.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="font-mono text-xs font-bold text-sky-400">${d.device_id}</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full border font-bold ${statusCls}">${d.status}</span>
          </div>
          <h4 class="text-sm font-bold text-white mt-1">${d.name}</h4>
          <p class="text-[11px] text-slate-400">${d.hardware} • Linked: <strong class="text-slate-200">${d.machine_code}</strong></p>
        </div>
        ${d.device_id.startsWith("ESP32-CNC") || d.device_id.startsWith("ESP32-MTR") || d.device_id === "JAVA-GW-01" ? "" : `
          <button onclick="event.stopPropagation(); removeIotDevice('${d.device_id}')" class="text-slate-500 hover:text-rose-400 text-xs p-1" title="Remove device">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        `}
      </div>

      <div class="grid grid-cols-3 gap-2 text-[11px] bg-slate-950 p-2.5 rounded-xl border border-slate-800/80">
        <div>
          <span class="text-slate-500 block text-[9px] uppercase">Wi-Fi RSSI</span>
          <span class="font-mono font-bold text-slate-200">${d.rssi_dbm} dBm (${rssiPct}%)</span>
        </div>
        <div>
          <span class="text-slate-500 block text-[9px] uppercase">Supply</span>
          <span class="font-mono font-bold text-emerald-400">${Number(d.voltage || 3.3).toFixed(2)} V</span>
        </div>
        <div>
          <span class="text-slate-500 block text-[9px] uppercase">Packets</span>
          <span class="font-mono font-bold text-sky-400">${d.packet_count || 0}</span>
        </div>
      </div>

      <div class="flex flex-wrap gap-1">
        ${(d.sensors || []).map(s => `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">${s}</span>`).join("")}
      </div>

      <div class="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/70">
        <span><i class="fa-solid fa-satellite-dish text-sky-400 mr-1"></i>${d.protocol}</span>
        <span class="font-mono">
          Fan:${acts.cooling_fan ? "<b class='text-emerald-400'>ON</b>" : "OFF"} ·
          EStop:${acts.estop ? "<b class='text-rose-400'>ON</b>" : "OFF"}
        </span>
      </div>
    `;
    grid.appendChild(card);
  });
}

function selectIotDevice(deviceId) {
  iotActiveDeviceId = deviceId;
  const sel = document.getElementById("iot-control-device");
  if (sel) sel.value = deviceId;
  renderIotDevices();
  syncIotActuatorButtons();
  updateIotFirmwarePreview();
}

function syncIotActuatorButtons() {
  const dev = iotDevices.find(d => d.device_id === iotActiveDeviceId);
  if (!dev || !dev.actuators) return;
  const label = document.getElementById("iot-target-label");
  if (label) label.innerText = `${dev.device_id} (${dev.machine_code})`;

  const map = [
    ["cooling_fan", "btn-act-fan", "Fan Relay", "fa-fan", "bg-emerald-600/30 border-emerald-500 text-emerald-300"],
    ["estop", "btn-act-estop", "E-Stop", "fa-power-off", "bg-rose-600/30 border-rose-500 text-rose-300"],
    ["buzzer", "btn-act-buzzer", "Buzzer Alarm", "fa-bell", "bg-amber-600/30 border-amber-500 text-amber-300"],
    ["status_led", "btn-act-led", "Status LED", "fa-lightbulb", "bg-sky-600/30 border-sky-500 text-sky-300"]
  ];

  map.forEach(([key, btnId, title, icon, activeCls]) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const isOn = !!dev.actuators[key];
    btn.className = `p-3 rounded-xl border text-xs font-bold flex items-center justify-between transition ${
      isOn ? activeCls : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600"
    }`;
    btn.innerHTML = `<span><i class="fa-solid ${icon} mr-1.5"></i>${title}</span><span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/30">${isOn ? "ON" : "OFF"}</span>`;
  });
}

async function toggleIotActuator(actuator) {
  const dev = iotDevices.find(d => d.device_id === iotActiveDeviceId);
  if (!dev) return;
  const newState = !dev.actuators[actuator];

  try {
    const res = await fetch(`${API_BASE}/iot/devices/${encodeURIComponent(dev.device_id)}/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actuator, state: newState })
    });
    const data = await res.json();
    dev.actuators = data.actuators || { ...dev.actuators, [actuator]: newState };
    syncIotActuatorButtons();
    renderIotDevices();

    const cmdStr = data.command || `CMD:${actuator.toUpperCase()}=${newState ? "ON" : "OFF"}`;
    iotLog(`TX → ${dev.device_id}: ${cmdStr}`, "tx");

    // Also push immediately over real USB Serial if connected!
    if (iotSerialConnected && iotSerialWriter) {
      const encoded = new TextEncoder().encode(cmdStr + "\n");
      await iotSerialWriter.write(encoded);
      iotLog(`USB Serial sent: ${cmdStr}`, "ok");
    }

    if (typeof playCyberBeep === "function") {
      playCyberBeep(newState ? 920 : 520, actuator === "estop" ? "sawtooth" : "sine", 0.08);
    }
  } catch (err) {
    iotLog(`Actuator command failed: ${err.message}`, "err");
  }
}

async function registerNewIotDevice(e) {
  if (e) e.preventDefault();
  const device_id = document.getElementById("new-iot-id").value.trim();
  const name = document.getElementById("new-iot-name").value.trim();
  const hardware = document.getElementById("new-iot-hw").value;
  const machine_code = document.getElementById("new-iot-machine").value;

  if (!device_id || !name) return;

  try {
    const res = await fetch(`${API_BASE}/iot/devices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id,
        name,
        hardware,
        machine_code,
        protocol: "Wi-Fi HTTP + USB Serial",
        sensors: ["MPU-6050", "DS18B20", "ACS712", "LM393"]
      })
    });
    if (res.ok) {
      const created = await res.json();
      iotActiveDeviceId = created.device_id;
      document.getElementById("new-iot-id").value = "";
      document.getElementById("new-iot-name").value = "";
      iotLog(`Registered new IoT node: ${created.device_id} → ${created.machine_code}`, "ok");
      await fetchIotDevices();
    }
  } catch (err) {
    iotLog(`Register failed: ${err.message}`, "err");
  }
}

async function removeIotDevice(deviceId) {
  try {
    await fetch(`${API_BASE}/iot/devices/${encodeURIComponent(deviceId)}`, { method: "DELETE" });
    iotLog(`Removed device ${deviceId}`, "warn");
    fetchIotDevices();
  } catch (err) {
    iotLog(`Delete failed: ${err.message}`, "err");
  }
}

// =============================================================================
// REAL HARDWARE CONNECTION: WEB SERIAL API (USB ESP32 / ARDUINO IN CHROME/EDGE)
// =============================================================================
async function toggleUsbSerialConnection() {
  const btn = document.getElementById("btn-usb-connect");
  if (iotSerialConnected) {
    await disconnectUsbSerial();
    return;
  }

  if (!("serial" in navigator)) {
    iotLog("Web Serial API not supported in this browser. Open in Google Chrome or Microsoft Edge.", "warn");
    alert("To connect a real ESP32/Arduino via USB cable, please use Google Chrome or Microsoft Edge on desktop.");
    return;
  }

  try {
    iotLog("Requesting USB Serial port (select your ESP32 COM port)...", "info");
    iotSerialPort = await navigator.serial.requestPort();
    await iotSerialPort.open({ baudRate: 115200 });
    iotSerialConnected = true;
    iotSerialWriter = iotSerialPort.writable.getWriter();

    if (btn) {
      btn.innerHTML = `<i class="fa-solid fa-plug-circle-xmark"></i> Disconnect USB`;
      btn.className = "px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 transition shadow-lg";
    }
    iotLog("USB Serial connected at 115200 baud! Listening for JSON sensor packets...", "ok");
    updateIotHeaderKpis();
    readUsbSerialLoop();
  } catch (err) {
    iotLog(`USB connection cancelled/failed: ${err.message}`, "warn");
  }
}

async function disconnectUsbSerial() {
  iotSerialConnected = false;
  try {
    if (iotSerialReader) { await iotSerialReader.cancel(); iotSerialReader = null; }
    if (iotSerialWriter) { iotSerialWriter.releaseLock(); iotSerialWriter = null; }
    if (iotSerialPort) { await iotSerialPort.close(); iotSerialPort = null; }
  } catch (_) {}

  const btn = document.getElementById("btn-usb-connect");
  if (btn) {
    btn.innerHTML = `<i class="fa-brands fa-usb"></i> Connect ESP32 USB`;
    btn.className = "px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-2 transition shadow-lg shadow-sky-600/25";
  }
  iotLog("USB Serial disconnected.", "warn");
  updateIotHeaderKpis();
}

async function readUsbSerialLoop() {
  const decoder = new TextDecoderStream();
  iotSerialPort.readable.pipeTo(decoder.writable).catch(() => {});
  const reader = decoder.readable.getReader();
  iotSerialReader = reader;
  let buffer = "";

  try {
    while (iotSerialConnected) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";

      for (const raw of lines) {
        const line = raw.trim();
        if (!line) continue;
        if (line.startsWith("{") && line.endsWith("}")) {
          try {
            const payload = JSON.parse(line);
            await ingestIotPacket(payload, "USB-SERIAL");
          } catch (_) {
            iotLog(`RAW: ${line}`, "info");
          }
        } else {
          iotLog(`ESP32: ${line}`, "info");
        }
      }
    }
  } catch (err) {
    if (iotSerialConnected) {
      iotLog(`Serial read error: ${err.message}`, "err");
      disconnectUsbSerial();
    }
  }
}

async function ingestIotPacket(payload, sourceLabel = "HTTP-TEST") {
  const dev = iotDevices.find(d => d.device_id === (payload.device_id || iotActiveDeviceId));
  const body = {
    device_id: payload.device_id || (dev ? dev.device_id : iotActiveDeviceId),
    machine_code: payload.machine_code || (dev ? dev.machine_code : "CNC-001"),
    temperature: Number(payload.temperature ?? 65.0),
    vibration_rms: Number(payload.vibration_rms ?? 0.35),
    vibration_peak: Number(payload.vibration_peak ?? (Number(payload.vibration_rms ?? 0.35) * 1.414).toFixed(3)),
    current_amp: Number(payload.current_amp ?? 7.4),
    rpm: Number(payload.rpm ?? 1450),
    pressure_bar: Number(payload.pressure_bar ?? 6.0),
    rssi_dbm: payload.rssi_dbm ?? -54,
    voltage: payload.voltage ?? 3.3
  };

  try {
    const res = await fetch(`${API_BASE}/telemetry/ingest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const out = await res.json();
    iotPacketCount++;

    const statusLevel = out.machine_status === "CRITICAL" ? "err" : out.machine_status === "WARNING" ? "warn" : "ok";
    iotLog(
      `[${sourceLabel}] ${body.machine_code} T=${body.temperature}°C V=${body.vibration_rms}g I=${body.current_amp}A RPM=${body.rpm} → Health ${out.health_score}% (${out.machine_status})`,
      statusLevel
    );

    // Forward any queued backend commands to USB Serial device automatically
    if (iotSerialConnected && iotSerialWriter && Array.isArray(out.commands)) {
      for (const cmd of out.commands) {
        await iotSerialWriter.write(new TextEncoder().encode(cmd + "\n"));
        iotLog(`TX→USB: ${cmd}`, "tx");
      }
    }

    if (out.machine_status === "CRITICAL" && typeof playWarningAlarm === "function") {
      playWarningAlarm();
    }

    // Refresh dashboard data so 3D Twin & charts reflect real hardware live
    if (typeof fetchDashboardSummary === "function") fetchDashboardSummary();
    if (typeof fetchMachines === "function") fetchMachines();
    if (typeof fetchAlerts === "function") fetchAlerts();
    if (typeof currentSelectedMachine !== "undefined" && currentSelectedMachine === body.machine_code && typeof selectTwinMachine === "function") {
      selectTwinMachine(body.machine_code);
    }
    updateIotHeaderKpis();
  } catch (err) {
    iotLog(`Ingest failed: ${err.message}`, "err");
  }
}

// =============================================================================
// INTERACTIVE SLIDERS & AUTO-STREAM SIMULATOR
// =============================================================================
function syncSliderLabel(id, suffix) {
  const el = document.getElementById(`iot-slider-${id}`);
  const lbl = document.getElementById(`iot-val-${id}`);
  if (el && lbl) lbl.innerText = `${el.value}${suffix}`;
}

async function sendManualIotPacket() {
  const dev = iotDevices.find(d => d.device_id === iotActiveDeviceId);
  const payload = {
    device_id: iotActiveDeviceId,
    machine_code: dev ? dev.machine_code : "CNC-001",
    temperature: Number(document.getElementById("iot-slider-temp")?.value || 65),
    vibration_rms: Number(document.getElementById("iot-slider-vib")?.value || 0.35),
    current_amp: Number(document.getElementById("iot-slider-curr")?.value || 7.4),
    rpm: Number(document.getElementById("iot-slider-rpm")?.value || 1450),
    pressure_bar: Number(document.getElementById("iot-slider-press")?.value || 6.0)
  };
  await ingestIotPacket(payload, "MANUAL-IOT");
}

function toggleIotAutoStream() {
  const btn = document.getElementById("btn-iot-autostream");
  if (iotAutoStreamTimer) {
    clearInterval(iotAutoStreamTimer);
    iotAutoStreamTimer = null;
    if (btn) {
      btn.innerHTML = `<i class="fa-solid fa-play"></i> Start Auto-Stream`;
      btn.className = "flex-1 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-600/50 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 transition";
    }
    iotLog("Simulated IoT auto-stream stopped.", "warn");
    return;
  }

  if (btn) {
    btn.innerHTML = `<i class="fa-solid fa-stop"></i> Stop Auto-Stream`;
    btn.className = "flex-1 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-600/50 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 transition";
  }
  iotLog("Simulated ESP32 auto-stream started (2.5s cadence).", "ok");
  iotAutoStreamTimer = setInterval(() => {
    const dev = iotDevices.find(d => d.device_id === iotActiveDeviceId);
    const baseTemp = Number(document.getElementById("iot-slider-temp")?.value || 65);
    const baseVib = Number(document.getElementById("iot-slider-vib")?.value || 0.35);
    const baseCurr = Number(document.getElementById("iot-slider-curr")?.value || 7.4);
    const baseRpm = Number(document.getElementById("iot-slider-rpm")?.value || 1450);

    ingestIotPacket({
      device_id: iotActiveDeviceId,
      machine_code: dev ? dev.machine_code : "CNC-001",
      temperature: Number((baseTemp + (Math.random() - 0.5) * 1.8).toFixed(1)),
      vibration_rms: Number(Math.max(0.1, baseVib + (Math.random() - 0.5) * 0.08).toFixed(3)),
      current_amp: Number((baseCurr + (Math.random() - 0.5) * 0.4).toFixed(2)),
      rpm: Math.round(baseRpm + (Math.random() - 0.5) * 20),
      pressure_bar: 6.0,
      rssi_dbm: -52 + Math.round((Math.random() - 0.5) * 6),
      voltage: Number((3.3 + (Math.random() - 0.5) * 0.06).toFixed(2))
    }, "AUTO-SIM");
  }, 2500);
}

// =============================================================================
// DYNAMIC ESP32 ARDUINO FIRMWARE GENERATOR
// =============================================================================
function buildEsp32Sketch() {
  const dev = iotDevices.find(d => d.device_id === iotActiveDeviceId);
  const deviceId = dev ? dev.device_id : "ESP32-CNC-001";
  const machineCode = dev ? dev.machine_code : "CNC-001";
  const ssid = document.getElementById("fw-ssid")?.value || "Your_WiFi_Name";
  const pass = document.getElementById("fw-pass")?.value || "Your_WiFi_Password";
  const serverUrl = document.getElementById("fw-server")?.value || (
    window.location.hostname.endsWith(".github.io")
      ? "http://YOUR_LAPTOP_IP:8000/api/v1/telemetry/ingest"
      : `${window.location.origin}/api/v1/telemetry/ingest`
  );

  return `// FactoryMind AI — Auto-Generated ESP32 Firmware (${deviceId} → ${machineCode})
// Supports BOTH Wi-Fi HTTP POST AND Chrome/Edge Web Serial USB Streaming + 2-Way Relay Control
#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <ArduinoJson.h>

const char* DEVICE_ID    = "${deviceId}";
const char* MACHINE_CODE = "${machineCode}";
const char* WIFI_SSID    = "${ssid}";
const char* WIFI_PASS    = "${pass}";
const char* SERVER_URL   = "${serverUrl}";

#define RELAY_FAN_PIN 26
#define BUZZER_PIN    25
#define STATUS_LED    2
#define CURRENT_PIN   34
#define TEMP_PIN      35
#define RPM_PIN       18

volatile unsigned int pulses = 0;
unsigned long lastSend = 0;
void IRAM_ATTR onPulse() { pulses++; }

void applyCommand(const String& cmd) {
  if (cmd.indexOf("COOLING_FAN=ON") >= 0)  digitalWrite(RELAY_FAN_PIN, HIGH);
  if (cmd.indexOf("COOLING_FAN=OFF") >= 0) digitalWrite(RELAY_FAN_PIN, LOW);
  if (cmd.indexOf("BUZZER=ON") >= 0)       digitalWrite(BUZZER_PIN, HIGH);
  if (cmd.indexOf("BUZZER=OFF") >= 0)      digitalWrite(BUZZER_PIN, LOW);
  if (cmd.indexOf("STATUS_LED=ON") >= 0)   digitalWrite(STATUS_LED, HIGH);
  if (cmd.indexOf("STATUS_LED=OFF") >= 0)  digitalWrite(STATUS_LED, LOW);
  if (cmd.indexOf("ESTOP=ON") >= 0)        { digitalWrite(RELAY_FAN_PIN, LOW); digitalWrite(BUZZER_PIN, HIGH); }
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  Wire.beginTransmission(0x68); Wire.write(0x6B); Wire.write(0); Wire.endTransmission();
  pinMode(RELAY_FAN_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(STATUS_LED, OUTPUT);
  pinMode(RPM_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(RPM_PIN), onPulse, FALLING);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
}

void loop() {
  while (Serial.available()) applyCommand(Serial.readStringUntil('\\n'));
  if (millis() - lastSend < 2500) return;
  lastSend = millis();

  float vib = 0.32;
  Wire.beginTransmission(0x68); Wire.write(0x3B);
  if (Wire.endTransmission(false) == 0 && Wire.requestFrom(0x68, 6, true) == 6) {
    float ax = (int16_t)((Wire.read() << 8) | Wire.read()) / 16384.0;
    float ay = (int16_t)((Wire.read() << 8) | Wire.read()) / 16384.0;
    float az = (int16_t)((Wire.read() << 8) | Wire.read()) / 16384.0;
    vib = 0.32 + abs(sqrt(ax*ax + ay*ay + az*az) - 1.0) * 0.85;
  }

  StaticJsonDocument<320> doc;
  doc["device_id"]     = DEVICE_ID;
  doc["machine_code"]  = MACHINE_CODE;
  doc["temperature"]   = round((55.0 + (analogRead(TEMP_PIN) / 4095.0) * 35.0) * 10) / 10.0;
  doc["vibration_rms"] = round(vib * 1000) / 1000.0;
  doc["current_amp"]   = round((6.8 + (analogRead(CURRENT_PIN) / 4095.0) * 2.6) * 100) / 100.0;
  doc["rpm"]           = pulses > 0 ? pulses * 24 : 1450;
  doc["pressure_bar"]  = 6.0;
  doc["rssi_dbm"]      = WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : -58;
  pulses = 0;

  String json; serializeJson(doc, json);
  Serial.println(json); // Streams directly to Chrome/Edge Web Serial!

  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(SERVER_URL);
    http.addHeader("Content-Type", "application/json");
    if (http.POST(json) == 200) {
      String resp = http.getString();
      if (resp.indexOf("CMD:") >= 0) applyCommand(resp);
    }
    http.end();
  }
}`;
}

function updateIotFirmwarePreview() {
  const pre = document.getElementById("iot-firmware-preview");
  if (pre) pre.textContent = buildEsp32Sketch();
}

function copyIotFirmware() {
  navigator.clipboard.writeText(buildEsp32Sketch()).then(() => {
    iotLog("Copied ESP32 Arduino sketch to clipboard!", "ok");
    alert("ESP32 firmware copied! Paste into Arduino IDE and click Upload.");
  });
}

function downloadIotFirmware() {
  const blob = new Blob([buildEsp32Sketch()], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `factorymind_${iotActiveDeviceId.toLowerCase()}.ino`;
  a.click();
  URL.revokeObjectURL(url);
  iotLog(`Downloaded ${a.download}`, "ok");
}

window.addEventListener("DOMContentLoaded", () => {
  const fwServer = document.getElementById("fw-server");
  if (fwServer && !window.location.hostname.endsWith(".github.io") && window.location.protocol !== "file:") {
    fwServer.value = `${window.location.origin}/api/v1/telemetry/ingest`;
  }
  fetchIotDevices();
  iotLog("IoT Device Hub initialized. Plug in an ESP32 via USB or use Auto-Stream to test.", "info");
});
