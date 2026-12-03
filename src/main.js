import {
  NOMINAL_PARAMS,
  PRESETS,
  SENSOR_DETAILS,
  STAGE_METADATA,
  PurificationSimulation,
} from './simulation.js';
import { PurificationScene } from './purificationScene.js';

const sim = new PurificationSimulation();

// DOM References
const canvas = document.getElementById('scene-canvas');
const stageStrip = document.getElementById('stage-strip');

const controlsPanel = document.getElementById('controls-panel');
const rightPanel = document.getElementById('right-panel');
const btnToggleLeft = document.getElementById('btn-toggle-left');
const btnToggleRight = document.getElementById('btn-toggle-right');
const btnHideLeft = document.getElementById('btn-hide-left');
const btnHideRight = document.getElementById('btn-hide-right');

const overallStatusPill = document.getElementById('overall-status-pill');
const overallStatusText = document.getElementById('overall-status-text');
const topEnergySaved = document.getElementById('top-energy-saved');
const btnResetView = document.getElementById('btn-reset-view');
const btnToggleCutawayAll = document.getElementById('btn-toggle-cutaway-all');
const btnResetParams = document.getElementById('btn-reset-params');

// Zoom Toolbar
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnZoomFit = document.getElementById('btn-zoom-fit');
const btnZoomCloser = document.getElementById('btn-zoom-closer');

// Sliders & Value Readouts
const sliders = {
  sourceTds: { el: document.getElementById('slider-tds'), valEl: document.getElementById('val-tds'), fmt: (v) => `${Math.round(v)} ppm` },
  temperature: { el: document.getElementById('slider-temp'), valEl: document.getElementById('val-temp'), fmt: (v) => `${Number(v).toFixed(1)} °C` },
  sourceTurbidity: { el: document.getElementById('slider-turb'), valEl: document.getElementById('val-turb'), fmt: (v) => `${Number(v).toFixed(1)} NTU` },
  sourcePh: { el: document.getElementById('slider-ph'), valEl: document.getElementById('val-ph'), fmt: (v) => `${Number(v).toFixed(1)} pH` },
  solarIrradiance: { el: document.getElementById('slider-solar'), valEl: document.getElementById('val-solar'), fmt: (v) => `${Math.round(v)} %` },
};

const presetChips = Array.from(document.querySelectorAll('.preset-chip'));

// Solar & DC Reuse Card Readouts
const solarModeBadge = document.getElementById('solar-mode-badge');
const solarGenW = document.getElementById('solar-gen-w');
const solarLoadW = document.getElementById('solar-load-w');
const solarKwhSaved = document.getElementById('solar-kwh-saved');
const solarCo2Saved = document.getElementById('solar-co2-saved');
const dcReuseStat = document.getElementById('dc-reuse-stat');
const batterySocText = document.getElementById('battery-soc-text');
const batteryFill = document.getElementById('battery-fill');

// Alerts
const alertsList = document.getElementById('alerts-list');

// OLED HUD
const oledInTds = document.getElementById('oled-in-tds');
const oledOutTds = document.getElementById('oled-out-tds');
const oledInPh = document.getElementById('oled-in-ph');
const oledOutPh = document.getElementById('oled-out-ph');
const oledInTurb = document.getElementById('oled-in-turb');
const oledOutTurb = document.getElementById('oled-out-turb');
const oledInTemp = document.getElementById('oled-in-temp');
const oledOutTemp = document.getElementById('oled-out-temp');
const oledFlow = document.getElementById('oled-flow');
const oledPress = document.getElementById('oled-press');
const oledUv = document.getElementById('oled-uv');
const oledStatusLine = document.getElementById('oled-status-line');

// Inspector
const inspectorEmpty = document.getElementById('inspector-empty');
const inspectorDetail = document.getElementById('inspector-detail');
const inspStageNum = document.getElementById('insp-stage-num');
const inspTitle = document.getElementById('insp-title');
const inspContribution = document.getElementById('insp-contribution');
const inspInside = document.getElementById('insp-inside');
const inspAnatomy = document.getElementById('insp-anatomy');
const inspMetrics = document.getElementById('insp-metrics');
const inspTags = document.getElementById('insp-tags');
const inspAlert = document.getElementById('insp-alert');
const chkStageCutaway = document.getElementById('chk-stage-cutaway');
const btnCloseInspector = document.getElementById('btn-close-inspector');

// Sensor Sub-Tabs
const sensorSubtabs = document.getElementById('sensor-subtabs');
const sensorTabButtons = Array.from(document.querySelectorAll('.sensor-tab-btn'));
const probeTitle = document.getElementById('probe-title');
const probeHow = document.getElementById('probe-how');
const probeAnatomy = document.getElementById('probe-anatomy');

let selectedStageId = null;
let activeSubSensor = 'tds';
const stagePillButtons = {};

// Sidebar visibility helpers
let leftVisible = true;
let rightVisible = true;

function setLeftSidebar(visible) {
  leftVisible = visible;
  controlsPanel.classList.toggle('collapsed', !visible);
  btnToggleLeft.classList.toggle('active', visible);
}

function setRightSidebar(visible) {
  rightVisible = visible;
  rightPanel.classList.toggle('collapsed', !visible);
  btnToggleRight.classList.toggle('active', visible);
}

btnToggleLeft.addEventListener('click', () => setLeftSidebar(!leftVisible));
btnHideLeft.addEventListener('click', () => setLeftSidebar(false));
btnToggleRight.addEventListener('click', () => setRightSidebar(!rightVisible));
btnHideRight.addEventListener('click', () => setRightSidebar(false));

// Initialize 3D Scene
const scene3D = new PurificationScene(canvas, (stageId, subSensor) => {
  if (!rightVisible) setRightSidebar(true);
  handleSelectStage(stageId, subSensor);
});

// Populate Stage Navigation Strip
const STAGE_ORDER = [
  'source',
  'sensors_in',
  'sediment',
  'carbon',
  'uf',
  'pump',
  'solar',
  'ro',
  'uv',
  'sensors_out',
];

STAGE_ORDER.forEach((id) => {
  const meta = STAGE_METADATA[id];
  const btn = document.createElement('button');
  btn.className = 'stage-pill-btn';
  btn.innerHTML = `<span class="s-dot"></span><span>${meta.shortName}</span>`;
  btn.addEventListener('click', () => {
    if (!rightVisible) setRightSidebar(true);
    scene3D.selectStage(id);
    handleSelectStage(id);
  });
  stageStrip.appendChild(btn);
  stagePillButtons[id] = { btn, dot: btn.querySelector('.s-dot') };
});

function renderSensorSubTab(sensorKey) {
  activeSubSensor = sensorKey || 'tds';
  const detail = SENSOR_DETAILS[activeSubSensor];
  if (!detail) return;

  sensorTabButtons.forEach((b) => {
    b.classList.toggle('active', b.dataset.sensor === activeSubSensor);
  });

  probeTitle.textContent = detail.title;
  probeHow.textContent = detail.howItWorks;
  probeAnatomy.innerHTML = detail.anatomy.map((item) => `<li>${item}</li>`).join('');
}

sensorTabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.sensor;
    renderSensorSubTab(key);
    if (selectedStageId === 'sensors_in' || selectedStageId === 'sensors_out') {
      scene3D.zoomToSubSensor(selectedStageId, key);
    }
  });
});

function syncSlidersFromSim() {
  for (const [key, cfg] of Object.entries(sliders)) {
    const val = sim.params[key];
    cfg.el.value = val;
    cfg.valEl.textContent = cfg.fmt(val);
  }
}

function handleSelectStage(stageId, subSensor = null) {
  selectedStageId = stageId;

  Object.entries(stagePillButtons).forEach(([id, obj]) => {
    obj.btn.classList.toggle('active', id === stageId);
  });

  if (!stageId || !STAGE_METADATA[stageId]) {
    inspectorEmpty.classList.remove('hidden');
    inspectorDetail.classList.add('hidden');
    return;
  }

  const meta = STAGE_METADATA[stageId];
  inspectorEmpty.classList.add('hidden');
  inspectorDetail.classList.remove('hidden');

  inspStageNum.textContent = meta.order;
  inspTitle.textContent = meta.title;
  inspContribution.textContent = meta.contribution;
  inspInside.textContent = meta.inside;
  inspAnatomy.innerHTML = (meta.anatomy || []).map((a) => `<li>${a}</li>`).join('');
  inspTags.innerHTML = meta.targets.map((t) => `<span class="insp-tag">${t}</span>`).join('');

  if (meta.hasSensorTabs) {
    sensorSubtabs.classList.remove('hidden');
    renderSensorSubTab(subSensor || activeSubSensor || 'tds');
  } else {
    sensorSubtabs.classList.add('hidden');
  }

  chkStageCutaway.checked = true;
  scene3D.setStageCutawayEnabled(true);
}

// Slider Listeners
for (const [key, cfg] of Object.entries(sliders)) {
  cfg.el.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    sim.setParam(key, v);
    cfg.valEl.textContent = cfg.fmt(v);
    presetChips.forEach((c) => c.classList.remove('active'));
  });
}

// Presets
presetChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const presetName = chip.dataset.preset;
    if (!PRESETS[presetName]) return;
    sim.applyPreset(presetName);
    syncSlidersFromSim();
    presetChips.forEach((c) => c.classList.toggle('active', c === chip));
  });
});

btnResetParams.addEventListener('click', () => {
  sim.params = { ...NOMINAL_PARAMS };
  syncSlidersFromSim();
  presetChips.forEach((c) => c.classList.toggle('active', c.dataset.preset === 'nominal'));
});

btnResetView.addEventListener('click', () => {
  scene3D.resetOverview();
  handleSelectStage(null);
});

btnZoomFit.addEventListener('click', () => {
  scene3D.resetOverview();
  handleSelectStage(null);
});

btnZoomIn.addEventListener('click', () => scene3D.zoomBy(0.75));
btnZoomOut.addEventListener('click', () => scene3D.zoomBy(1.32));
btnZoomCloser.addEventListener('click', () => scene3D.zoomBy(0.72));

btnCloseInspector.addEventListener('click', () => {
  scene3D.resetOverview();
  handleSelectStage(null);
});

chkStageCutaway.addEventListener('change', (e) => {
  scene3D.setStageCutawayEnabled(e.target.checked);
});

let cutawayAll = false;
btnToggleCutawayAll.addEventListener('click', () => {
  cutawayAll = !cutawayAll;
  scene3D.setCutawayAll(cutawayAll);
  btnToggleCutawayAll.classList.toggle('active', cutawayAll);
});

function getStageMetricCells(stageId, state) {
  const s = state.stages;
  switch (stageId) {
    case 'source':
      return [
        ['Blowdown TDS', `${Math.round(s.source.tds)} ppm`],
        ['Turbidity', `${s.source.turbidity.toFixed(1)} NTU`],
        ['Source pH', `${s.source.ph.toFixed(2)}`],
        ['Temperature', `${s.source.temp.toFixed(1)} °C`],
      ];
    case 'sensors_in':
      return [
        ['TDS Probe', `${Math.round(s.sensors_in.tds)} ppm`],
        ['pH Probe', `${s.sensors_in.ph.toFixed(2)}`],
        ['IR Turbidity', `${s.sensors_in.turbidity.toFixed(1)} NTU`],
        ['Pt1000 RTD', `${s.sensors_in.temp.toFixed(1)} °C`],
      ];
    case 'sediment':
      return [
        ['Inlet Turbidity', `${s.sediment.inTurb.toFixed(1)} NTU`],
        ['Outlet Turbidity', `${s.sediment.outTurb.toFixed(2)} NTU`],
        ['Solids Removed', `${s.sediment.removalPct.toFixed(0)} %`],
        ['Cartridge Load', `${s.sediment.clogPct} %`],
      ];
    case 'carbon':
      return [
        ['Biocide / Cl₂ Cut', `${s.carbon.chlorineRemovalPct.toFixed(1)} %`],
        ['Residual Cl₂', `${s.carbon.chlorineOut} %`],
        ['Outlet Turbidity', `${s.carbon.outTurb.toFixed(2)} NTU`],
        ['Post-GAC TDS', `${Math.round(s.carbon.outTds)} ppm`],
      ];
    case 'uf':
      return [
        ['Pore Rating', `${s.uf.poreSizeUm} µm`],
        ['Inlet Turbidity', `${s.uf.inTurb.toFixed(2)} NTU`],
        ['Outlet Turbidity', `${s.uf.outTurb.toFixed(2)} NTU`],
        ['Membrane Flux', `${s.uf.fluxRetentionPct} %`],
      ];
    case 'pump':
      return [
        ['Boost Pressure', `${Math.round(s.pump.pressurePsi)} PSI (${s.pump.pressureBar.toFixed(1)} bar)`],
        ['Impeller Speed', `${s.pump.rpm} RPM`],
        ['Solar DC Draw', `${s.pump.powerW.toFixed(1)} W`],
        ['Feed Flow', `${s.pump.flowLpm.toFixed(2)} L/min`],
      ];
    case 'solar':
      return [
        ['PV Generation', `${Math.round(s.solar.genW)} W (${s.solar.irradiancePct}%)`],
        ['Total Saved', `${s.solar.totalSavedKwh.toFixed(2)} kWh`],
        ['Grid Cost Saved', `$${s.solar.moneySavedUsd.toFixed(2)}`],
        ['CO₂ Avoided', `${s.solar.co2SavedKg.toFixed(2)} kg`],
      ];
    case 'ro':
      return [
        ['Feed → Permeate', `${Math.round(s.ro.inTds)} → ${Math.round(s.ro.outTds)} ppm`],
        ['Salt Rejection', `${s.ro.rejectionPct.toFixed(1)} %`],
        ['DC Recovery', `${s.ro.recoveryPct} %`],
        ['Brine Reject', `${s.ro.brineLpm.toFixed(2)} L/min`],
      ];
    case 'uv':
      return [
        ['UV-C Wavelength', `${s.uv.wavelengthNm} nm`],
        ['Delivered Dose', `${s.uv.doseMj.toFixed(1)} mJ/cm²`],
        ['Pathogen Kill', `${s.uv.killPct.toFixed(2)} %`],
        ['Lamp Power', `${s.uv.powerW.toFixed(1)} W`],
      ];
    case 'sensors_out':
      return [
        ['Permeate TDS', `${Math.round(s.sensors_out.tds)} ppm`],
        ['Remineralized Return', `${Math.round(s.sensors_out.remineralizedTds)} ppm · pH ${s.sensors_out.remineralizedPh.toFixed(1)}`],
        ['Final Turbidity', `${s.sensors_out.turbidity.toFixed(2)} NTU`],
        ['Reclaimed Flow', `${s.sensors_out.flowLpm.toFixed(2)} L/min (${s.sensors_out.recoveryPct}%)`],
      ];
    default:
      return [];
  }
}

function updateUI(state) {
  overallStatusPill.className = 'status-pill';
  if (state.overallStatus === 'FAULT') {
    overallStatusPill.classList.add('fault');
    overallStatusText.textContent = 'SYSTEM FAULT';
  } else if (state.overallStatus === 'CAUTION') {
    overallStatusPill.classList.add('warn');
    overallStatusText.textContent = 'CAUTION · CHECK ALERTS';
  } else {
    overallStatusText.textContent = 'SYSTEM OPTIMAL';
  }

  topEnergySaved.textContent = `${state.stages.solar.totalSavedKwh.toFixed(2)} kWh Saved`;

  STAGE_ORDER.forEach((id) => {
    const h = state.stageHealth[id] || 'ok';
    stagePillButtons[id].dot.className = `s-dot ${h === 'ok' ? '' : h}`;
  });

  const sol = state.stages.solar;
  solarGenW.textContent = `${Math.round(sol.genW)} W`;
  solarLoadW.textContent = `${Math.round(sol.loadW)} W`;
  solarKwhSaved.textContent = `${sol.totalSavedKwh.toFixed(2)} kWh`;
  solarCo2Saved.textContent = `${sol.co2SavedKg.toFixed(2)} kg`;
  dcReuseStat.textContent = `${state.recirculation.recoveryPct}% Reclaimed · pH ${state.recirculation.remineralizedPh.toFixed(1)}`;

  const netSign = sol.netW >= 0 ? '+' : '';
  batterySocText.textContent = `${Math.round(sol.batterySoc)}% · ${netSign}${Math.round(sol.netW)} W net`;
  batteryFill.style.width = `${Math.round(sol.batterySoc)}%`;
  batteryFill.style.background =
    sol.batterySoc < 20
      ? 'linear-gradient(90deg, #f43f5e, #fb7185)'
      : sol.batterySoc < 45
        ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
        : 'linear-gradient(90deg, #10b981, #34d399)';

  solarModeBadge.className = `badge-solar ${sol.powerStarved ? 'deficit' : ''}`;
  solarModeBadge.textContent = sol.powerStarved ? 'POWER DEFICIT' : `${sol.solarSharePct}% SOLAR`;

  if (state.alerts.length === 0) {
    alertsList.innerHTML = `<div class="alert-item ok"><strong>Nominal Reclamation</strong>CTBD stages, solar bus &amp; DC makeup loop healthy.</div>`;
  } else {
    alertsList.innerHTML = state.alerts
      .map(
        (a) =>
          `<div class="alert-item ${a.severity}"><strong>${a.title}</strong>${a.message}</div>`
      )
      .join('');
  }

  oledInTds.textContent = `${Math.round(state.inlet.tds)} ppm`;
  oledOutTds.textContent = `${Math.round(state.outlet.tds)} ppm`;
  oledInPh.textContent = state.inlet.ph.toFixed(2);
  oledOutPh.textContent = state.outlet.ph.toFixed(2);
  oledInTurb.textContent = `${state.inlet.turbidity.toFixed(1)} NTU`;
  oledOutTurb.textContent = `${state.outlet.turbidity.toFixed(2)} NTU`;
  oledInTemp.textContent = `${state.inlet.temp.toFixed(1)} °C`;
  oledOutTemp.textContent = `${state.outlet.temp.toFixed(1)} °C`;

  oledFlow.textContent = `FLOW: ${state.flow.permeateLpm.toFixed(2)} L/m`;
  oledPress.textContent = `RO: ${Math.round(state.stages.pump.pressurePsi)} PSI`;
  oledUv.textContent = `UV: ${Math.round(state.stages.uv.doseMj)} mJ`;

  const rejPct = state.stages.ro.rejectionPct.toFixed(1);
  oledStatusLine.className = 'oled-status-line';
  if (!state.waterPotable || state.overallStatus === 'FAULT') {
    oledStatusLine.classList.add('fault');
    oledStatusLine.textContent = `ALERT: CHECK QUALITY · ${rejPct}% TDS REJ`;
  } else if (state.overallStatus === 'CAUTION') {
    oledStatusLine.classList.add('warn');
    oledStatusLine.textContent = `CAUTION: RECLAIM · ${rejPct}% TDS REJ`;
  } else {
    oledStatusLine.textContent = `STATUS: DC RECLAIM OK · ${rejPct}% REJ`;
  }

  if (selectedStageId) {
    const cells = getStageMetricCells(selectedStageId, state);
    inspMetrics.innerHTML = cells
      .map(
        ([k, v]) =>
          `<div class="insp-metric-cell"><span class="k">${k}</span><span class="v">${v}</span></div>`
      )
      .join('');

    const stageAlerts = state.alerts.filter((a) => a.stage === selectedStageId);
    if (stageAlerts.length > 0) {
      inspAlert.classList.remove('hidden', 'critical');
      if (stageAlerts.some((a) => a.severity === 'critical')) {
        inspAlert.classList.add('critical');
      }
      inspAlert.innerHTML = stageAlerts
        .map((a) => `<strong>⚠ ${a.title}:</strong> ${a.message}`)
        .join('<br/>');
    } else {
      inspAlert.classList.add('hidden');
    }
  }
}

// Main Animation Loop
let lastTime = null;
let uiAcc = 0;

function animate(now) {
  requestAnimationFrame(animate);
  if (lastTime === null) lastTime = now;
  const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
  lastTime = now;

  const state = sim.step(dt);
  scene3D.update(dt, state);

  uiAcc += dt;
  if (uiAcc >= 0.1) {
    uiAcc = 0;
    updateUI(state);
  }
}

syncSlidersFromSim();
requestAnimationFrame(animate);
