/**
 * FactoryMind AI — Standalone Static Hosting Live Engine (GitHub Pages / Cloud Demo)
 * Provides a full client-side telemetry simulation, ML diagnostics, SHAP attribution,
 * alerts, maintenance work orders, and AI Copilot when no Python FastAPI backend is mounted.
 * When connected to a live FastAPI backend (e.g. localhost or Render), real APIs are used.
 */
(function () {
  const isStaticHost =
    window.location.protocol === "file:" ||
    window.location.hostname.endsWith(".github.io") ||
    window.location.hostname.endsWith(".netlify.app") ||
    window.location.hostname.endsWith(".pages.dev");

  if (!isStaticHost) {
    return; // Use real FastAPI backend when deployed on a Python server
  }

  const realFetch = window.fetch.bind(window);
  const nowIso = () => new Date().toISOString();

  // Seeded Industrial Fleet matching backend/seed_data.py
  const state = {
    machines: [
      {
        id: "m-cnc-001", machine_code: "CNC-001", name: "5-Axis High Speed CNC Milling",
        machine_type: "CNC", department: "Production Bay A", status: "HEALTHY",
        baseline_temp: 64.0, baseline_vibration: 0.32, baseline_current: 7.2, baseline_rpm: 1450.0,
        operating_hours: 3200,
        latest_reading: { temperature: 64.6, vibration_rms: 0.33, current_amp: 7.3, rpm: 1452, pressure_bar: 6.1, recorded_at: nowIso() },
        history: []
      },
      {
        id: "m-cnc-002", machine_code: "CNC-002", name: "CNC Lathe Turning Center",
        machine_type: "CNC", department: "Production Bay A", status: "WARNING",
        baseline_temp: 65.0, baseline_vibration: 0.35, baseline_current: 7.5, baseline_rpm: 1450.0,
        operating_hours: 4820,
        latest_reading: { temperature: 78.4, vibration_rms: 0.82, current_amp: 9.2, rpm: 1435, pressure_bar: 5.7, recorded_at: nowIso() },
        history: []
      },
      {
        id: "m-motor-003", machine_code: "Motor-003", name: "Primary Induction Motor Drive",
        machine_type: "MOTOR", department: "Cooling Plant", status: "CRITICAL",
        baseline_temp: 68.0, baseline_vibration: 0.38, baseline_current: 8.0, baseline_rpm: 1750.0,
        operating_hours: 8940,
        latest_reading: { temperature: 89.2, vibration_rms: 1.65, current_amp: 14.8, rpm: 1380, pressure_bar: 5.5, recorded_at: nowIso() },
        history: []
      },
      {
        id: "m-pump-004", machine_code: "Pump-004", name: "High-Pressure Hydraulic Pump",
        machine_type: "PUMP", department: "Hydraulics Bay", status: "HEALTHY",
        baseline_temp: 58.0, baseline_vibration: 0.28, baseline_current: 6.1, baseline_rpm: 1200.0,
        operating_hours: 1950,
        latest_reading: { temperature: 58.5, vibration_rms: 0.29, current_amp: 6.2, rpm: 1202, pressure_bar: 6.3, recorded_at: nowIso() },
        history: []
      },
      {
        id: "m-comp-01", machine_code: "Compressor-01", name: "Rotary Screw Air Compressor",
        machine_type: "COMPRESSOR", department: "Utility Room", status: "HEALTHY",
        baseline_temp: 72.0, baseline_vibration: 0.42, baseline_current: 9.4, baseline_rpm: 1800.0,
        operating_hours: 4100,
        latest_reading: { temperature: 72.8, vibration_rms: 0.43, current_amp: 9.5, rpm: 1801, pressure_bar: 6.4, recorded_at: nowIso() },
        history: []
      },
      {
        id: "m-robot-06", machine_code: "Robot-06", name: "6-Axis Heavy Payload Robot",
        machine_type: "ROBOT", department: "Assembly Line 2", status: "HEALTHY",
        baseline_temp: 52.0, baseline_vibration: 0.25, baseline_current: 5.4, baseline_rpm: 900.0,
        operating_hours: 2400,
        latest_reading: { temperature: 52.6, vibration_rms: 0.26, current_amp: 5.5, rpm: 902, pressure_bar: 6.0, recorded_at: nowIso() },
        history: []
      }
    ],
    alerts: [
      {
        id: "al-1", machine_code: "Motor-003", severity: "CRITICAL", status: "ACTIVE",
        title: "Severe Bearing & Thermal Anomaly",
        message: "Vibration RMS exceeded 1.6g (baseline 0.38g) and winding temperature reached 89.2°C.",
        triggered_at: new Date(Date.now() - 8 * 60000).toISOString()
      },
      {
        id: "al-2", machine_code: "CNC-002", severity: "WARNING", status: "ACTIVE",
        title: "Spindle Bearing Wear Trend",
        message: "Elevated vibration harmonics (0.82g) and +13.4°C thermal drift detected on spindle housing.",
        triggered_at: new Date(Date.now() - 24 * 60000).toISOString()
      }
    ],
    maintenance: [
      {
        id: "wo-1", work_order_code: "WO-2026-101", machine_code: "Motor-003",
        title: "Emergency Bearing Replacement & Shaft Alignment",
        description: "Priority overhaul triggered by Critical Vibration RMS (>1.5g) and thermal spike.",
        priority: "URGENT", status: "IN_PROGRESS", estimated_cost: 680.0
      },
      {
        id: "wo-2", work_order_code: "WO-2026-102", machine_code: "CNC-002",
        title: "Spindle Lubrication & Preload Check",
        description: "AI diagnostics flagged early stage outer-race bearing wear.",
        priority: "HIGH", status: "PENDING", estimated_cost: 320.0
      }
    ],
    nextWoNum: 103,
    devices: [
      {
        device_id: "ESP32-CNC-001", name: "ESP32 CNC Bay-A Sensor Node",
        hardware: "ESP32 DevKit V1 (30-Pin)", machine_code: "CNC-001",
        protocol: "Wi-Fi HTTP + USB Serial", ip_address: "192.168.1.140",
        firmware: "v2.1.0-cps", rssi_dbm: -54, voltage: 3.31, interval_sec: 2.5,
        sensors: ["MPU-6050", "DS18B20", "ACS712", "LM393"],
        status: "ONLINE", packet_count: 142, last_seen: nowIso(),
        actuators: { cooling_fan: false, estop: false, buzzer: false, status_led: true },
        pending_commands: []
      },
      {
        device_id: "ESP32-MTR-003", name: "ESP32 Induction Motor Node",
        hardware: "ESP32 DevKit V1 (38-Pin)", machine_code: "Motor-003",
        protocol: "Wi-Fi HTTP REST", ip_address: "192.168.1.144",
        firmware: "v2.1.0-cps", rssi_dbm: -62, voltage: 3.28, interval_sec: 2.0,
        sensors: ["MPU-6050", "DS18B20", "ACS712"],
        status: "ONLINE", packet_count: 318, last_seen: nowIso(),
        actuators: { cooling_fan: true, estop: false, buzzer: true, status_led: true },
        pending_commands: []
      },
      {
        device_id: "JAVA-GW-01", name: "Java 21 Industrial PLC Gateway",
        hardware: "x64 Edge Server (OpenJDK 21)", machine_code: "CNC-002",
        protocol: "Modbus TCP → HTTP JSON", ip_address: "127.0.0.1",
        firmware: "java-edge-1.4", rssi_dbm: -40, voltage: 5.0, interval_sec: 2.5,
        sensors: ["PLC-Vib", "PLC-Temp", "PLC-Curr", "PLC-RPM"],
        status: "STANDBY", packet_count: 88, last_seen: nowIso(),
        actuators: { cooling_fan: false, estop: false, buzzer: false, status_led: true },
        pending_commands: []
      }
    ]
  };

  function computePrediction(m) {
    const r = m.latest_reading;
    const tempRatio = Math.max(0, (r.temperature - m.baseline_temp) / Math.max(10, m.baseline_temp * 0.35));
    const vibRatio = Math.max(0, (r.vibration_rms - m.baseline_vibration) / Math.max(0.25, m.baseline_vibration * 2.5));
    const currRatio = Math.max(0, (r.current_amp - m.baseline_current) / Math.max(2, m.baseline_current * 0.7));

    const risk = Math.min(0.96, tempRatio * 0.32 + vibRatio * 0.48 + currRatio * 0.2);
    const health = Math.max(8, Math.min(99, Math.round((1 - risk * 0.92) * 1000) / 10));

    let failureType = "Normal Operation";
    let recommendations = [
      "Maintain scheduled lubrication cadence.",
      "Continue continuous edge telemetry monitoring."
    ];
    let rul = Math.round(1800 + health * 10);

    if (vibRatio > 0.5 && vibRatio >= tempRatio && vibRatio >= currRatio) {
      failureType = health < 50 ? "Severe Bearing Failure" : "Spindle Bearing Degradation";
      rul = health < 50 ? Math.max(12, Math.round(health * 0.8)) : Math.round(140 + health * 2.5);
      recommendations = [
        "Inspect front and rear spindle bearings for outer-race spalling.",
        "Perform laser shaft alignment and dynamic rotor balancing.",
        "Flush bearing housing and replenish ISO VG 46 synthetic grease."
      ];
    } else if (tempRatio > 0.45 && tempRatio >= currRatio) {
      failureType = "Thermal Overload / Coolant Fault";
      rul = health < 50 ? Math.max(18, Math.round(health * 1.1)) : Math.round(190 + health * 3);
      recommendations = [
        "Check coolant flow rate and clear heat-exchanger fins.",
        "Inspect thermal probe calibration and enclosure airflow.",
        "Verify continuous duty-cycle load limits."
      ];
    } else if (currRatio > 0.45) {
      failureType = "Motor Winding Overcurrent";
      rul = health < 50 ? Math.max(15, Math.round(health * 0.9)) : Math.round(160 + health * 2.4);
      recommendations = [
        "Test stator winding insulation resistance (Megger test).",
        "Verify balanced 3-phase supply voltage across terminals.",
        "Check mechanical coupling for jamming or excess torque load."
      ];
    }

    const totalRaw = Math.max(0.01, vibRatio + tempRatio + currRatio);
    const shapFactors = [
      { name: "Vibration RMS Deviation", impact: Math.round((0.18 + (vibRatio / totalRaw) * 0.52) * 100) / 100, direction: "risk_increase" },
      { name: "Thermal Drift (°C)", impact: Math.round((0.12 + (tempRatio / totalRaw) * 0.42) * 100) / 100, direction: "risk_increase" },
      { name: "Current Draw Variance (A)", impact: Math.round((0.08 + (currRatio / totalRaw) * 0.30) * 100) / 100, direction: "risk_increase" }
    ];

    m.status = health >= 80 ? "HEALTHY" : health >= 50 ? "WARNING" : "CRITICAL";
    m.latest_prediction = {
      machine_code: m.machine_code,
      health_score: health,
      failure_probability: Math.round(risk * 100) / 100,
      predicted_failure_type: failureType,
      estimated_rul_hours: rul,
      shap_impact_factors: shapFactors,
      recommendations,
      model_version: "rf-ensemble-v2.1-demo",
      predicted_at: nowIso()
    };
    return m.latest_prediction;
  }

  // Initialize telemetry history & predictions
  state.machines.forEach((m) => {
    const r = m.latest_reading;
    for (let i = 24; i >= 0; i--) {
      const jitter = (Math.random() - 0.5) * 0.08;
      m.history.push({
        temperature: Math.round((r.temperature + (Math.random() - 0.5) * 1.4) * 10) / 10,
        vibration_rms: Math.max(0.15, Math.round((r.vibration_rms + jitter) * 100) / 100),
        current_amp: Math.round((r.current_amp + (Math.random() - 0.5) * 0.35) * 10) / 10,
        rpm: Math.round(r.rpm + (Math.random() - 0.5) * 18),
        recorded_at: new Date(Date.now() - i * 60000).toISOString()
      });
    }
    computePrediction(m);
  });

  // Gentle live drift every 4 seconds
  setInterval(() => {
    state.machines.forEach((m) => {
      const r = m.latest_reading;
      const drift = (scale) => (Math.random() - 0.5) * scale;
      r.temperature = Math.round(Math.max(40, Math.min(105, r.temperature + drift(0.6))) * 10) / 10;
      r.vibration_rms = Math.round(Math.max(0.12, Math.min(2.4, r.vibration_rms + drift(0.04))) * 100) / 100;
      r.current_amp = Math.round(Math.max(3.5, Math.min(20, r.current_amp + drift(0.15))) * 10) / 10;
      r.rpm = Math.round(Math.max(600, Math.min(2400, r.rpm + drift(10))));
      r.recorded_at = nowIso();
      m.history.push({ ...r });
      if (m.history.length > 30) m.history.shift();
      computePrediction(m);
    });
  }, 4000);

  function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json" }
    });
  }

  window.fetch = async function (input, init = {}) {
    const rawUrl = typeof input === "string" ? input : input.url;
    if (!rawUrl || !rawUrl.includes("/api/v1/")) {
      return realFetch(input, init);
    }

    const urlObj = new URL(rawUrl, window.location.origin);
    const path = urlObj.pathname.replace(/^.*\/api\/v1/, "");
    const method = (init.method || "GET").toUpperCase();
    let body = {};
    if (init.body && typeof init.body === "string") {
      try { body = JSON.parse(init.body); } catch (_) {}
    }

    // 1. Auth Login
    if (path === "/auth/login" && method === "POST") {
      const email = (body.email || "engineer@factorymind.io").toLowerCase();
      const role = email.includes("admin") ? "ADMIN" : email.includes("manager") ? "MANAGER" : "ENGINEER";
      const defaultName = role === "ADMIN" ? "Vikram Patel" : role === "MANAGER" ? "Priya Nair" : "Shreyas .M";
      const fullName = (body.full_name || "").trim() || defaultName;
      return jsonResponse({
        access_token: "live-demo-jwt-token",
        token_type: "bearer",
        user: { id: "u-live-1", full_name: fullName, email, role, is_active: true }
      });
    }

    // 2. Analytics Summary
    if (path === "/analytics/summary") {
      const healthy = state.machines.filter((m) => m.status === "HEALTHY").length;
      const warning = state.machines.filter((m) => m.status === "WARNING").length;
      const critical = state.machines.filter((m) => m.status === "CRITICAL").length;
      const avgHealth =
        Math.round((state.machines.reduce((s, m) => s + m.latest_prediction.health_score, 0) / state.machines.length) * 10) / 10;
      const activeAlerts = state.alerts.filter((a) => a.status === "ACTIVE").length;
      const pendingWo = state.maintenance.filter((w) => w.status !== "COMPLETED").length;
      const attention = state.machines
        .filter((m) => m.status !== "HEALTHY")
        .sort((a, b) => a.latest_prediction.health_score - b.latest_prediction.health_score)
        .map((m) => ({
          machine_code: m.machine_code,
          name: m.name,
          status: m.status,
          health_score: m.latest_prediction.health_score,
          predicted_issue: m.latest_prediction.predicted_failure_type,
          temperature: m.latest_reading.temperature,
          vibration_rms: m.latest_reading.vibration_rms
        }));

      return jsonResponse({
        overall_plant_health: avgHealth,
        healthy_count: healthy,
        warning_count: warning,
        critical_count: critical,
        active_alerts_count: activeAlerts,
        pending_work_orders_count: pendingWo,
        attention_machines: attention
      });
    }

    // 3. Machines list & detail
    if (path === "/machines" && method === "GET") {
      const statusFilter = urlObj.searchParams.get("status");
      const list = statusFilter ? state.machines.filter((m) => m.status === statusFilter) : state.machines;
      return jsonResponse(list);
    }
    const mMatch = path.match(/^\/machines\/([^/]+)$/);
    if (mMatch && method === "GET") {
      const found = state.machines.find((m) => m.machine_code === mMatch[1]) || state.machines[0];
      return jsonResponse(found);
    }

    // 4. Predictions latest
    const pMatch = path.match(/^\/predictions\/latest\/([^/]+)$/);
    if (pMatch && method === "GET") {
      const found = state.machines.find((m) => m.machine_code === pMatch[1]) || state.machines[0];
      return jsonResponse(found.latest_prediction);
    }

    // 5. Telemetry history & ingest (Fault Injection)
    const tMatch = path.match(/^\/telemetry\/history\/([^/]+)$/);
    if (tMatch && method === "GET") {
      const found = state.machines.find((m) => m.machine_code === tMatch[1]) || state.machines[0];
      const limit = parseInt(urlObj.searchParams.get("limit") || "25", 10);
      return jsonResponse(found.history.slice(-limit));
    }
    if (path === "/telemetry/ingest" && method === "POST") {
      const m = state.machines.find((x) => x.machine_code === body.machine_code);
      if (m) {
        m.latest_reading = {
          temperature: body.temperature,
          vibration_rms: body.vibration_rms,
          current_amp: body.current_amp,
          rpm: body.rpm,
          pressure_bar: body.pressure_bar || 6.0,
          recorded_at: nowIso()
        };
        m.history.push({ ...m.latest_reading });
        if (m.history.length > 30) m.history.shift();
        const pred = computePrediction(m);
        let pendingCmds = [];
        if (body.device_id) {
          let dev = state.devices.find((d) => d.device_id === body.device_id);
          if (!dev) {
            dev = {
              device_id: body.device_id, name: `Auto-Discovered ${body.device_id}`,
              hardware: "ESP32 / IoT Edge Node", machine_code: m.machine_code,
              protocol: "USB Serial / HTTP", ip_address: "Live Link",
              firmware: "v2.1.0-cps", rssi_dbm: body.rssi_dbm || -55, voltage: body.voltage || 3.3,
              interval_sec: 2.5, sensors: ["MPU-6050", "DS18B20", "ACS712", "LM393"],
              status: "ONLINE", packet_count: 0, last_seen: nowIso(),
              actuators: { cooling_fan: false, estop: false, buzzer: false, status_led: true },
              pending_commands: []
            };
            state.devices.push(dev);
          }
          dev.status = "ONLINE";
          dev.packet_count = (dev.packet_count || 0) + 1;
          dev.last_seen = nowIso();
          if (body.rssi_dbm !== undefined) dev.rssi_dbm = body.rssi_dbm;
          if (body.voltage !== undefined) dev.voltage = body.voltage;
          pendingCmds = [...(dev.pending_commands || [])];
          dev.pending_commands = [];
        }
        if (m.status !== "HEALTHY") {
          state.alerts.unshift({
            id: "al-" + Date.now(),
            machine_code: m.machine_code,
            severity: m.status === "CRITICAL" ? "CRITICAL" : "WARNING",
            status: "ACTIVE",
            title: `${pred.predicted_failure_type} Detected`,
            message: `Temp ${body.temperature}°C, Vibration ${body.vibration_rms}g, Current ${body.current_amp}A.`,
            triggered_at: nowIso()
          });
        }
        return jsonResponse({ status: "INGESTED", machine_status: m.status, health_score: pred.health_score, predicted_issue: pred.predicted_failure_type, commands: pendingCmds });
      }
      return jsonResponse({ detail: "Machine not found" }, 404);
    }

    // 6. Alerts
    if (path === "/alerts" && method === "GET") {
      return jsonResponse(state.alerts);
    }
    const alMatch = path.match(/^\/alerts\/([^/]+)\/status$/);
    if (alMatch && method === "PATCH") {
      const alert = state.alerts.find((a) => a.id === alMatch[1]);
      if (alert) alert.status = body.status || "RESOLVED";
      return jsonResponse(alert || { ok: true });
    }

    // 7. Maintenance Work Orders
    if (path === "/maintenance" && method === "GET") {
      return jsonResponse(state.maintenance);
    }
    if (path === "/maintenance" && method === "POST") {
      const wo = {
        id: "wo-" + Date.now(),
        work_order_code: `WO-2026-${state.nextWoNum++}`,
        machine_code: body.machine_id || "CNC-002",
        title: body.title || "Preventive Inspection",
        description: body.description || "Created from FactoryMind AI Console.",
        priority: body.priority || "HIGH",
        status: "PENDING",
        estimated_cost: body.estimated_cost || 300
      };
      state.maintenance.unshift(wo);
      return jsonResponse(wo, 201);
    }
    const woMatch = path.match(/^\/maintenance\/([^/]+)\/status$/);
    if (woMatch && method === "PATCH") {
      const wo = state.maintenance.find((w) => w.id === woMatch[1]);
      if (wo) wo.status = urlObj.searchParams.get("new_status") || "COMPLETED";
      return jsonResponse(wo || { ok: true });
    }

    // 8. AI Copilot Chat
    if (path === "/copilot/chat" && method === "POST") {
      const q = (body.message || "").toLowerCase();
      const target =
        state.machines.find((m) => q.includes(m.machine_code.toLowerCase())) ||
        state.machines.find((m) => m.status === "CRITICAL") ||
        state.machines[1];
      const pred = target.latest_prediction;
      const r = target.latest_reading;

      let reply = `### Diagnostic Report: ${target.machine_code} (${target.status})\n` +
        `**Health Score:** \`${pred.health_score}%\` | **Estimated RUL:** \`${pred.estimated_rul_hours} Hours\`\n` +
        `**Predicted Issue:** ${pred.predicted_failure_type}\n\n` +
        `**Live Telemetry Snapshot:**\n` +
        `- Temperature: \`${r.temperature}°C\` (baseline \`${target.baseline_temp}°C\`)\n` +
        `- Vibration RMS: \`${r.vibration_rms}g\` (baseline \`${target.baseline_vibration}g\`)\n` +
        `- Current Draw: \`${r.current_amp}A\` (baseline \`${target.baseline_current}A\`)\n\n` +
        `**Recommended Actions:**\n` +
        pred.recommendations.map((rec) => `- ${rec}`).join("\n");

      return jsonResponse({
        reply,
        suggested_actions: [
          `Check status of Motor-003`,
          `Analyze CNC-002 bearing wear`,
          `Show healthy baseline for CNC-001`
        ]
      });
    }

    // 9. IoT Devices Registry & 2-Way Actuator Commands
    if (path === "/iot/devices" && method === "GET") {
      return jsonResponse(state.devices);
    }
    if (path === "/iot/devices" && method === "POST") {
      const did = (body.device_id || "ESP32-NEW").trim().toUpperCase().replace(/\s+/g, "-");
      const dev = {
        device_id: did, name: body.name || did,
        hardware: body.hardware || "ESP32 DevKit V1",
        machine_code: body.machine_code || "CNC-001",
        protocol: body.protocol || "Wi-Fi HTTP + USB Serial",
        ip_address: "Pending Wi-Fi", firmware: "v2.1.0-cps",
        rssi_dbm: -55, voltage: 3.3, interval_sec: 2.5,
        sensors: body.sensors || ["MPU-6050", "DS18B20", "ACS712", "LM393"],
        status: "ONLINE", packet_count: 0, last_seen: nowIso(),
        actuators: { cooling_fan: false, estop: false, buzzer: false, status_led: true },
        pending_commands: []
      };
      const existingIdx = state.devices.findIndex((d) => d.device_id === did);
      if (existingIdx >= 0) state.devices[existingIdx] = dev;
      else state.devices.push(dev);
      return jsonResponse(dev, 201);
    }
    const devCmdMatch = path.match(/^\/iot\/devices\/([^/]+)\/command$/);
    if (devCmdMatch && method === "POST") {
      const dev = state.devices.find((d) => d.device_id === decodeURIComponent(devCmdMatch[1]));
      if (!dev) return jsonResponse({ detail: "Device not found" }, 404);
      dev.actuators[body.actuator] = !!body.state;
      const cmdStr = `CMD:${String(body.actuator || "").toUpperCase()}=${body.state ? "ON" : "OFF"}`;
      dev.pending_commands.push(cmdStr);
      return jsonResponse({ status: "queued", device_id: dev.device_id, command: cmdStr, actuators: dev.actuators });
    }
    const devDelMatch = path.match(/^\/iot\/devices\/([^/]+)$/);
    if (devDelMatch && method === "DELETE") {
      const id = decodeURIComponent(devDelMatch[1]);
      state.devices = state.devices.filter((d) => d.device_id !== id);
      return jsonResponse({ status: "deleted", device_id: id });
    }

    return jsonResponse({ status: "demo-ok" });
  };
})();
