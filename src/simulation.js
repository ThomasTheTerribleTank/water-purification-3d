/**
 * Water Purification & Solar Energy Physics Simulation Engine
 * Models Data Center Cooling Tower Blowdown (CTBD) reclamation,
 * stage-by-stage water quality, RO recovery, remineralization/recirculation,
 * and solar PV + battery energy savings.
 */

export const NOMINAL_PARAMS = {
  sourceTds: 680,
  temperature: 27.0,
  sourceTurbidity: 16.0,
  sourcePh: 7.6,
  solarIrradiance: 85,
};

export const PRESETS = {
  nominal: { ...NOMINAL_PARAMS },
  blowdown: {
    sourceTds: 1450,
    temperature: 32.0,
    sourceTurbidity: 22.0,
    sourcePh: 8.1,
    solarIrradiance: 88,
  },
  brackish: {
    sourceTds: 2150,
    temperature: 29.0,
    sourceTurbidity: 18.0,
    sourcePh: 8.0,
    solarIrradiance: 90,
  },
  muddy: {
    sourceTds: 740,
    temperature: 25.0,
    sourceTurbidity: 68.0,
    sourcePh: 7.3,
    solarIrradiance: 75,
  },
  overheat: {
    sourceTds: 1180,
    temperature: 49.5,
    sourceTurbidity: 24.0,
    sourcePh: 4.4,
    solarIrradiance: 96,
  },
  cloudy: {
    sourceTds: 720,
    temperature: 20.0,
    sourceTurbidity: 16.0,
    sourcePh: 7.5,
    solarIrradiance: 8,
  },
};

export const SENSOR_DETAILS = {
  tds: {
    id: 'tds',
    label: 'TDS / Conductivity',
    title: 'Dual-Electrode AC Conductivity (TDS) Probe',
    howItWorks:
      'Applies a 1–2 kHz alternating AC voltage across two parallel platinum/316L stainless pins to avoid electrode polarization. Measures ionic electrical conductance (µS/cm), applies automatic +2%/°C temperature compensation, and converts EC to Total Dissolved Solids (TDS ≈ 0.55 × EC).',
    anatomy: [
      'Two parallel 316L stainless / graphite sensing pins (cell constant K = 1.0 cm⁻¹)',
      'Epoxy-potted insulating spacer maintaining fixed pin geometry',
      'Integrated NTC thermistor bead for real-time temperature compensation',
      'Shielded BNC/4–20 mA transmitter lead rejecting EMI near DC pumps',
    ],
  },
  ph: {
    id: 'ph',
    label: 'pH Glass Electrode',
    title: 'Combination Ag/AgCl Glass-Bulb pH Electrode',
    howItWorks:
      'Generates a millivolt Nernst potential (~59.16 mV per pH unit at 25°C) across an ultra-thin hydrated H⁺-ion-selective borosilicate glass bulb relative to an internal Ag/AgCl reference electrode immersed in 3M KCl gel.',
    anatomy: [
      'Thin H⁺-sensitive borosilicate sensing glass bulb inside slotted guard',
      'Internal Ag/AgCl wire & pH 7.00 buffered inner fill solution',
      'Porous PTFE / ceramic liquid junction completing the reference circuit',
      'High-impedance (>10¹² Ω) coax shield preventing signal drift',
    ],
  },
  turbidity: {
    id: 'turbidity',
    label: 'Optical Turbidity',
    title: '90° ISO-7027 IR Nephelometric Turbidity Sensor',
    howItWorks:
      'Fires an 860 nm near-infrared LED beam into the water stream while a silicon photodiode mounted at exactly 90° detects Tyndall light scattered by suspended silt, biological flocs, and colloids—eliminating color interference.',
    anatomy: [
      '860 nm collimated IR LED emitter behind sapphire optical window',
      '90° orthogonal silicon photodiode detector with daylight-cut filter',
      'Matte-black light-trap baffle suppressing stray wall reflections',
      'Calibration curve outputting Nephelometric Turbidity Units (NTU)',
    ],
  },
  temp: {
    id: 'temp',
    label: 'Pt1000 Temp RTD',
    title: 'Sheathed 316L Stainless Pt1000 RTD Thermowell',
    howItWorks:
      'Uses a laser-trimmed thin-film platinum resistor (1000.0 Ω at 0°C) whose electrical resistance rises linearly with water temperature (+3.85 Ω/°C). Critical for compensating TDS/pH readings and protecting the RO polyamide membrane (>45°C).',
    anatomy: [
      'Thin-film Pt1000 platinum sensing element sealed in MgO powder',
      'Corrosion-resistant 316L stainless-steel stepped thermowell sheath',
      '3-wire Wheatstone bridge lead cancelling cable resistance error',
      'O-ring compression gland rated to 150 PSI inline pressure',
    ],
  },
};

export const STAGE_METADATA = {
  source: {
    id: 'source',
    order: 'STAGE 01',
    shortName: '01 Source',
    title: 'Cooling Tower Blowdown (CTBD) Collection Tank',
    contribution:
      'Receives mineral-concentrated blowdown water bled from the data center cooling tower basin and provides steady flooded suction head to the reclamation skid.',
    inside:
      'Translucent acrylic vessel showing suspended cooling-tower particulates, dissolved mineral shimmer, a bottom 2 mm vortex-breaker intake strainer, and a level float switch.',
    anatomy: [
      '2 mm perforated stainless vortex-breaker suction screen',
      'High/low ultrasonic & float level interlock preventing dry pump run',
      'Tangential blowdown return inlet from data center cooling basin',
    ],
    targets: ['CTBD Feed Buffer', 'Strainer (2 mm)', 'Flooded Suction'],
  },
  sensors_in: {
    id: 'sensors_in',
    order: 'STAGE 02',
    shortName: '02 Sensors In',
    title: 'Inlet Sensor Manifold (TDS · pH · Turbidity · Temp)',
    contribution:
      'Profiles raw cooling-tower blowdown chemistry before filtration—detecting high cycles-of-concentration TDS, silt spikes, acidic/alkaline drift, or thermal surges.',
    inside:
      'CNC-machined titanium & borosilicate sight cell exposing all 4 real-world probes inline: dual-pin TDS, Ag/AgCl glass-bulb pH, 90° IR nephelometer, and Pt1000 RTD.',
    anatomy: [
      'Machined 316L/titanium flow block with clear borosilicate inspection window',
      'Laminar flow straightening baffle across the 4 sensor tips',
      'Select any probe tab below (or click a probe in 3D) for its full anatomy',
    ],
    targets: ['TDS (ppm)', 'pH (0–14)', 'Turbidity (NTU)', 'Pt1000 Temp'],
    hasSensorTabs: true,
  },
  sediment: {
    id: 'sediment',
    order: 'STAGE 03',
    shortName: '03 Sediment',
    title: 'Coarse Mesh & 5 µm Gradient Sediment Filter',
    contribution:
      'Captures airborne dust, cooling-tower scale flakes, rust, and suspended silt (>5 µm) before they blind downstream activated carbon pores and UF/RO membranes.',
    inside:
      'Outer 80 µm perforated 316L stainless coarse basket surrounding a high-surface-area 5 µm pleated polypropylene cartridge that loads outside-in.',
    anatomy: [
      '80 µm stainless perforated coarse strainer sleeve (washable)',
      '5 µm thermally bonded pleated polypropylene gradient depth media',
      'Buna-N radial compression seals forcing 100% flow through pleats',
    ],
    targets: ['Dust & Scale', 'Rust > 5 µm', '78–85% Turbidity Cut'],
  },
  carbon: {
    id: 'carbon',
    order: 'STAGE 04',
    shortName: '04 Carbon',
    title: 'Activated Carbon Adsorption & Dechlorination',
    contribution:
      'Adsorbs oxidizing biocides (free chlorine/bromine), azole fragments, and organics from blowdown water—essential because even 0.1 ppm free chlorine destroys polyamide RO membranes.',
    inside:
      'Packed bed of high-iodine coconut-shell Granular Activated Carbon (GAC) granules (~1,000 m²/g micropore area) surrounding a central slotted riser core.',
    anatomy: [
      'Acid-washed 12×40 mesh coconut-shell GAC adsorption bed',
      '20 µm bottom retention screen preventing carbon fines carryover',
      'Central PVC/SS collector core ensuring uniform empty-bed contact time',
    ],
    targets: ['99% Chlorine/Biocide', 'Organics & Azoles', 'RO Membrane Guard'],
  },
  uf: {
    id: 'uf',
    order: 'STAGE 05',
    shortName: '05 UF',
    title: 'Hollow-Fiber Ultrafiltration (0.02 µm)',
    contribution:
      'Sieves out bacteria, Legionella/protozoa, algae fragments, and colloidal silica down to 0.02 microns—delivering SDI < 2.5 feed water to protect the RO spiral elements.',
    inside:
      'Bundle of hydrophilic PVDF hollow-fiber capillary membranes potted in blue epoxy headers with an automatic side backwash flush port.',
    anatomy: [
      'PVDF asymmetric hollow-fiber capillaries (0.8 mm ID / 1.3 mm OD, 20 nm pores)',
      'Polyurethane/epoxy tube-sheet headers separating feed from filtrate',
      'Backwash flush valve for periodic cross-flow silt purging',
    ],
    targets: ['0.02 µm Sieving', '99.99% Bacteria/Cysts', 'Colloid & Biofilm Cut'],
  },
  pump: {
    id: 'pump',
    order: 'STAGE 06',
    shortName: '06 Pump',
    title: 'Solar-Powered High-Pressure RO Booster Pump',
    contribution:
      'Pressurizes pre-treated blowdown to 60–95 PSI (4.1–6.5 bar) directly from the 24V DC solar bus to overcome high cooling-tower osmotic pressure across the RO membrane.',
    inside:
      'Brushless 24V DC permanent-magnet motor driving a multi-vane impeller/diaphragm head on rubber isolation pads; impeller RPM scales live with solar power and salinity.',
    anatomy: [
      '24V DC brushless motor with finned aluminum stator cooling housing',
      '6-vane stainless/PPS impeller inside brass volute pressure head',
      'Mechanical SiC/carbon shaft seal & elastomeric vibration isolators',
    ],
    targets: ['24V DC Brushless', '60–95 PSI Boost', 'Solar-Driven'],
  },
  solar: {
    id: 'solar',
    order: 'SOLAR UNIT',
    shortName: 'Solar PV',
    title: 'Monocrystalline Solar Array & MPPT Battery Bank',
    contribution:
      'Powers the booster pump, UV-C sterilizer, and telemetry off-grid—reducing data center auxiliary PUE load while tracking kWh saved and CO₂ emissions avoided.',
    inside:
      '300 W monocrystalline silicon PV array wired through a 98%-efficient MPPT buck/boost DC-DC converter into 4 prismatic LiFePO₄ battery cells.',
    anatomy: [
      'PERC monocrystalline silicon cells with silver busbars & tempered AR glass',
      'MPPT toroidal copper inductor & synchronous MOSFET power stage',
      '4S LiFePO₄ prismatic battery pack with active BMS balancing bars',
    ],
    targets: ['300 W Peak PV', 'MPPT 98% Eff.', 'LiFePO₄ Storage'],
  },
  ro: {
    id: 'ro',
    order: 'STAGE 07',
    shortName: '07 RO',
    title: 'Reverse Osmosis Spiral-Wound Membrane (0.0001 µm)',
    contribution:
      'Rejects 94–97% of concentrated cooling-tower salts (Ca²⁺, Mg²⁺, silica, chlorides) into the brine stream while recovering low-TDS permeate for data center reuse.',
    inside:
      'Cross-section exposes concentric spiral-wound Polyamide TFC membrane envelopes, amber diamond feed spacers, tricot permeate carriers, and a perforated central permeate tube.',
    anatomy: [
      'Polyamide Thin-Film Composite (TFC) active barrier layer (0.2 µm thick)',
      'Diamond polypropylene feed-channel spacer creating turbulent shear',
      'Perforated central permeate collector tube + outer fiberglass pressure shell',
    ],
    targets: ['0.0001 µm Barrier', '95–97% TDS Rejection', 'Brine Split'],
  },
  uv: {
    id: 'uv',
    order: 'STAGE 08',
    shortName: '08 UV',
    title: 'UV-C (254 nm) Germicidal Sterilizer',
    contribution:
      'Provides chemical-free microbial disinfection (99.99% inactivation of Legionella and heterotrophic bacteria) before purified water enters remineralization and cooling makeup.',
    inside:
      'Mirror-polished 316L stainless reflector chamber enclosing a high-purity fused-quartz sleeve and glowing 254 nm UV-C emitter.',
    anatomy: [
      '254 nm low-pressure UV-C germicidal arc lamp (>40 mJ/cm² dose)',
      'High-transmittance fused-quartz protective thermal sleeve',
      'Electropolished 316L stainless annulus reflecting stray UV photons',
    ],
    targets: ['254 nm UV-C', '>40 mJ/cm² Dose', 'Legionella Guard'],
  },
  sensors_out: {
    id: 'sensors_out',
    order: 'STAGE 09',
    shortName: '09 Outlet',
    title: 'Outlet Sensors, OLED & DC Recirculation Return',
    contribution:
      'Verifies reclaimed permeate quality on the OLED monitor, then routes purified water into the background Remineralization (Calcite), Corrosion Inhibitor Dosing, and Cooling Tower Makeup loop.',
    inside:
      'Clean-side 4-probe sensor manifold + SSD1306 OLED console + purified buffer tank feeding the rear data center cooling recirculation loop.',
    anatomy: [
      'Outlet TDS/pH/Turbidity/Temp verification manifold & SSD1306 OLED',
      'Background Calcite Remineralizer (restores alkalinity/LSI to prevent pipe corrosion)',
      'Background Azole/Phosphate Inhibitor & Biocide dosing back to Cooling Tower',
    ],
    targets: ['WUE Reuse Check', 'Remineralization', 'DC Cooling Return'],
    hasSensorTabs: true,
  },
};

export class PurificationSimulation {
  constructor() {
    this.params = { ...NOMINAL_PARAMS };
    this.batterySoc = 78.0;
    this.totalEnergySavedKwh = 14.82;
    this.sessionEnergySavedWh = 0.0;
    this.simTime = 0;
  }

  setParam(key, value) {
    if (key in this.params) {
      this.params[key] = Number(value);
    }
  }

  applyPreset(name) {
    if (PRESETS[name]) {
      this.params = { ...PRESETS[name] };
    }
  }

  step(dt) {
    const clampedDt = Math.min(dt, 0.1);
    this.simTime += clampedDt;

    const { sourceTds, temperature, sourceTurbidity, sourcePh, solarIrradiance } = this.params;

    // Stage 3: Coarse & Sediment (5 um)
    const sedimentClogFactor = Math.max(0, (sourceTurbidity - 35) / 45);
    const sedimentRemoval = 0.82 - sedimentClogFactor * 0.12;
    const postSedimentTurb = Math.max(0.4, sourceTurbidity * (1 - sedimentRemoval));

    // Stage 4: Activated Carbon
    const postCarbonTurb = Math.max(0.25, postSedimentTurb * 0.72);
    const postCarbonTds = sourceTds * 0.97;
    const postCarbonPh = sourcePh + (7.0 - sourcePh) * 0.08;
    const chlorineRemovalPct = temperature > 45 ? 88.0 : 99.2;

    // Stage 5: Ultrafiltration (0.02 um)
    const ufFouling = Math.max(0, (sourceTurbidity - 50) / 30);
    const postUfTurb = Math.max(0.08, postCarbonTurb * (0.08 + ufFouling * 0.14));

    // Pump & Osmotic Load
    const viscosityPenalty = temperature < 15 ? 1 + (15 - temperature) * 0.032 : 1.0;
    const osmoticPsi = (postCarbonTds / 100) * 1.15;
    const requiredPumpPsi = Math.min(98, 56 + osmoticPsi * 1.1 + sedimentClogFactor * 12 + ufFouling * 10);

    // Solar PV + MPPT + Battery
    const panelMaxW = 300;
    const tempDerating = temperature > 30 ? Math.max(0.88, 1 - (temperature - 30) * 0.004) : 1.0;
    const solarGenW = panelMaxW * (solarIrradiance / 100) * tempDerating;

    const nominalPumpW = 48 + (requiredPumpPsi - 50) * 1.25 + (viscosityPenalty - 1) * 35;
    const uvPowerW = 24;
    const ctrlPowerW = 6;

    const desiredTotalW = nominalPumpW + uvPowerW + ctrlPowerW;
    const netPowerW = solarGenW - desiredTotalW;
    const socDeltaPerSec = (netPowerW / 1200) * 100 * 0.08;
    this.batterySoc = Math.max(4, Math.min(100, this.batterySoc + socDeltaPerSec * clampedDt));

    const powerStarved = solarIrradiance < 12 && this.batterySoc < 14;
    const powerFactor = powerStarved
      ? Math.max(0.28, (solarGenW + 20) / desiredTotalW)
      : solarIrradiance < 15 && this.batterySoc < 25
        ? 0.72
        : 1.0;

    const actualPumpW = nominalPumpW * powerFactor;
    const actualUvW = uvPowerW * (powerStarved ? 0.55 : 1.0);
    const totalLoadW = actualPumpW + actualUvW + ctrlPowerW;

    const actualPumpPsi = requiredPumpPsi * powerFactor;
    const pumpRpm = Math.round(1450 + (actualPumpPsi / 95) * 1750);

    const solarCoveredW = powerStarved ? solarGenW : totalLoadW;
    const simHoursStep = (clampedDt * 300) / 3600;
    const savedWhStep = solarCoveredW * simHoursStep;
    this.sessionEnergySavedWh += savedWhStep;
    this.totalEnergySavedKwh += savedWhStep / 1000;

    const solarSharePct = totalLoadW > 0 ? Math.min(100, Math.round((solarCoveredW / totalLoadW) * 100)) : 100;
    const co2SavedKg = this.totalEnergySavedKwh * 0.42;
    const moneySavedUsd = this.totalEnergySavedKwh * 0.16;

    // RO Membrane Physics
    const thermalMembraneDamage = temperature > 45 ? Math.min(0.35, (temperature - 45) * 0.035) : 0;
    const phMembraneStress = sourcePh < 5.0 ? (5.0 - sourcePh) * 0.04 : sourcePh > 9.5 ? (sourcePh - 9.5) * 0.04 : 0;
    const pressurePenalty = actualPumpPsi < 45 ? (45 - actualPumpPsi) * 0.005 : 0;
    const tdsPenalty = postCarbonTds > 1400 ? (postCarbonTds - 1400) * 0.00004 : 0;

    const baseRejection = 0.966;
    const roRejection = Math.max(
      0.58,
      baseRejection - thermalMembraneDamage - phMembraneStress - pressurePenalty - tdsPenalty
    );

    const postRoTds = Math.max(2, postCarbonTds * (1 - roRejection));
    const postRoTurb = Math.max(0.03, postUfTurb * 0.35);
    const postRoPh = Math.max(4.5, Math.min(9.5, postCarbonPh - 0.25 + (7.0 - postCarbonPh) * 0.35));

    const rawFlowCapacity = 2.65;
    const pressureScale = Math.max(0.25, Math.min(1.15, actualPumpPsi / 70));
    const tempFlowScale =
      temperature < 12
        ? Math.max(0.45, 1 - (12 - temperature) * 0.04)
        : Math.min(1.12, 1 + (temperature - 24) * 0.005);
    const osmoticFlowDrag = Math.max(0.45, 1 - Math.max(0, postCarbonTds - 800) / 3800);
    const clogFlowDrag = Math.max(0.5, 1 - sedimentClogFactor * 0.25 - ufFouling * 0.22);

    const permeateFlowLpm = Math.max(0.3, rawFlowCapacity * pressureScale * tempFlowScale * osmoticFlowDrag * clogFlowDrag);
    const recoveryPct = Math.round(
      Math.max(22, Math.min(62, 54 * pressureScale * osmoticFlowDrag * (1 - sedimentClogFactor * 0.1)))
    );
    const brineFlowLpm = permeateFlowLpm * ((100 - recoveryPct) / recoveryPct);

    // UV Disinfection
    const turbidityUvLoss = Math.min(0.65, postRoTurb * 0.35);
    const uvDoseMj = Math.max(8, 46 * (actualUvW / uvPowerW) * (1 - turbidityUvLoss));
    const pathogenKillPct = uvDoseMj >= 35 ? 99.99 : uvDoseMj >= 22 ? 99.5 : 92.0;

    // Outlet Sensors (prior to remineralizer -> pure RO permeate check)
    const outTds = postRoTds;
    const outPh = postRoPh;
    const outTurbidity = postRoTurb;
    const outTemp = temperature + (actualPumpW > 80 ? 0.4 : 0.2);

    // Post-UV Background Recirculation (Calcite Remineralization + Inhibitor Dosing -> DC Makeup)
    const remineralizedTds = outTds + 38; // balanced ~38 ppm CaCO3/alkalinity so permeate isn't corrosive
    const remineralizedPh = Math.max(7.1, Math.min(7.8, outPh + 0.65));

    // Diagnostics & Faults
    const alerts = [];
    const stageHealth = {
      source: 'ok',
      sensors_in: 'ok',
      sediment: 'ok',
      carbon: 'ok',
      uf: 'ok',
      pump: 'ok',
      solar: 'ok',
      ro: 'ok',
      uv: 'ok',
      sensors_out: 'ok',
    };

    const addAlert = (severity, stage, title, message) => {
      alerts.push({ severity, stage, title, message });
      if (severity === 'critical') {
        stageHealth[stage] = 'critical';
      } else if (severity === 'warn' && stageHealth[stage] !== 'critical') {
        stageHealth[stage] = 'warn';
      }
    };

    if (temperature > 45) {
      addAlert(
        'critical',
        'ro',
        'RO Membrane Thermal Damage',
        `Blowdown water at ${temperature.toFixed(1)}°C exceeds 45°C limit—polyamide TFC layer softening; salt rejection dropped to ${(roRejection * 100).toFixed(1)}%.`
      );
      addAlert(
        'warn',
        'carbon',
        'Carbon Desorption Risk',
        `High feed temp (${temperature.toFixed(1)}°C) lowers activated carbon biocide/azole adsorption efficiency.`
      );
    } else if (temperature < 8) {
      addAlert(
        'warn',
        'ro',
        'Low Temperature Viscosity Drop',
        `Cold feed (${temperature.toFixed(1)}°C) increases viscosity—reclaimed permeate dropped to ${permeateFlowLpm.toFixed(2)} L/min.`
      );
      addAlert('warn', 'pump', 'Higher Pump Viscosity Load', 'Booster pump working harder against cold, viscous feed water.');
    }

    if (sourceTds > 1500) {
      addAlert(
        outTds > 150 ? 'critical' : 'warn',
        'ro',
        'High Blowdown TDS / Osmotic Load',
        `Blowdown TDS (${sourceTds} ppm) increases osmotic back-pressure. Permeate TDS rose to ${outTds.toFixed(0)} ppm & recovery fell to ${recoveryPct}%.`
      );
      addAlert('warn', 'pump', 'Elevated Pump Pressure Demand', `Pump boosting to ${actualPumpPsi.toFixed(0)} PSI to overcome high salinity.`);
    }

    if (sourceTurbidity > 50) {
      addAlert(
        'critical',
        'sediment',
        'Sediment Filter Heavy Fouling',
        `Extreme turbidity (${sourceTurbidity.toFixed(1)} NTU) rapidly loading 5 µm sediment cartridge—backwash/replacement needed.`
      );
      addAlert('warn', 'uf', 'UF Membrane Silt Stress', 'High particulate carryover increasing hollow-fiber differential pressure.');
    } else if (sourceTurbidity > 30) {
      addAlert(
        'warn',
        'sediment',
        'Elevated Turbidity Load',
        `Turbidity (${sourceTurbidity.toFixed(1)} NTU) accelerates coarse & sediment filter clogging.`
      );
    }

    if (sourcePh < 5.0 || sourcePh > 9.5) {
      addAlert(
        'critical',
        'ro',
        sourcePh < 5.0 ? 'Acidic Feed Corrosion Risk' : 'Alkaline Scaling Risk',
        `Blowdown pH ${sourcePh.toFixed(1)} is outside safe 5.0–9.5 window—damages RO membrane & heat exchangers.`
      );
      addAlert('warn', 'sensors_in', 'Out-of-Range Feed pH', `Inlet pH sensor flagged ${sourcePh.toFixed(1)} pH.`);
    } else if (sourcePh < 6.0 || sourcePh > 8.8) {
      addAlert('warn', 'sensors_in', 'Marginal Feed pH', `Inlet pH ${sourcePh.toFixed(1)} is slightly off neutral.`);
    }

    if (solarIrradiance < 15) {
      if (powerStarved) {
        addAlert(
          'critical',
          'solar',
          'Solar & Battery Deficit',
          `Solar at ${solarIrradiance}% & battery low (${this.batterySoc.toFixed(0)}%)—pump pressure dropped to ${actualPumpPsi.toFixed(0)} PSI and UV dose fell to ${uvDoseMj.toFixed(0)} mJ/cm²!`
        );
        stageHealth.pump = 'critical';
        stageHealth.uv = 'critical';
      } else {
        addAlert(
          'warn',
          'solar',
          'Running on Battery Reserve',
          `Low sunlight (${solarIrradiance}%)—LiFePO₄ bank (${this.batterySoc.toFixed(0)}%) sustaining pump & UV off-grid.`
        );
      }
    }

    if (outTds > 150 || outPh < 5.8 || outPh > 8.8 || uvDoseMj < 25) {
      stageHealth.sensors_out = outTds > 250 || uvDoseMj < 20 ? 'critical' : 'warn';
    }

    const hasCritical = alerts.some((a) => a.severity === 'critical');
    const hasWarn = alerts.some((a) => a.severity === 'warn');
    const overallStatus = hasCritical ? 'FAULT' : hasWarn ? 'CAUTION' : 'OPTIMAL';
    const waterPotable = outTds <= 250 && outTurbidity <= 1.0 && outPh >= 5.8 && outPh <= 8.8 && uvDoseMj >= 30;

    return {
      params: { ...this.params },
      inlet: {
        tds: sourceTds,
        ph: sourcePh,
        turbidity: sourceTurbidity,
        temp: temperature,
      },
      stages: {
        source: { tds: sourceTds, ph: sourcePh, turbidity: sourceTurbidity, temp: temperature },
        sensors_in: { tds: sourceTds, ph: sourcePh, turbidity: sourceTurbidity, temp: temperature },
        sediment: {
          inTurb: sourceTurbidity,
          outTurb: postSedimentTurb,
          removalPct: sedimentRemoval * 100,
          clogPct: Math.round(12 + sedimentClogFactor * 78),
        },
        carbon: {
          chlorineOut: (100 - chlorineRemovalPct).toFixed(1),
          chlorineRemovalPct,
          outTurb: postCarbonTurb,
          outTds: postCarbonTds,
        },
        uf: {
          inTurb: postCarbonTurb,
          outTurb: postUfTurb,
          poreSizeUm: 0.02,
          fluxRetentionPct: Math.round((1 - ufFouling * 0.25) * 100),
        },
        pump: {
          pressurePsi: actualPumpPsi,
          pressureBar: actualPumpPsi * 0.06895,
          rpm: pumpRpm,
          powerW: actualPumpW,
          flowLpm: permeateFlowLpm + brineFlowLpm,
        },
        solar: {
          irradiancePct: solarIrradiance,
          genW: solarGenW,
          loadW: totalLoadW,
          netW: solarGenW - totalLoadW,
          batterySoc: this.batterySoc,
          totalSavedKwh: this.totalEnergySavedKwh,
          sessionSavedWh: this.sessionEnergySavedWh,
          co2SavedKg,
          moneySavedUsd,
          solarSharePct,
          powerStarved,
        },
        ro: {
          inTds: postCarbonTds,
          outTds: postRoTds,
          rejectionPct: roRejection * 100,
          recoveryPct,
          permeateLpm: permeateFlowLpm,
          brineLpm: brineFlowLpm,
          pressurePsi: actualPumpPsi,
        },
        uv: {
          doseMj: uvDoseMj,
          powerW: actualUvW,
          wavelengthNm: 254,
          killPct: pathogenKillPct,
        },
        sensors_out: {
          tds: outTds,
          ph: outPh,
          turbidity: outTurbidity,
          temp: outTemp,
          flowLpm: permeateFlowLpm,
          waterPotable,
          remineralizedTds,
          remineralizedPh,
          recoveryPct,
        },
      },
      outlet: {
        tds: outTds,
        ph: outPh,
        turbidity: outTurbidity,
        temp: outTemp,
      },
      recirculation: {
        remineralizedTds,
        remineralizedPh,
        recoveryPct,
      },
      flow: {
        permeateLpm: permeateFlowLpm,
        brineLpm: brineFlowLpm,
        feedLpm: permeateFlowLpm + brineFlowLpm,
        normalizedSpeed: Math.max(0.25, Math.min(1.4, permeateFlowLpm / 2.2)),
      },
      alerts,
      stageHealth,
      overallStatus,
      waterPotable,
    };
  }
}
