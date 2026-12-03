import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const OVERVIEW_CAM = {
  pos: new THREE.Vector3(0.25, 6.4, 17.8),
  target: new THREE.Vector3(0.25, 1.25, -0.2),
};

function makeLabelTexture(title, sub, accentHex = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 104;
  const ctx = canvas.getContext('2d');

  // Rounded dark pill
  ctx.fillStyle = 'rgba(10, 18, 30, 0.88)';
  ctx.beginPath();
  ctx.roundRect(6, 6, 348, 92, 18);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 180, 44);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(sub, 180, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSolarCellTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#091833';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle monocrystalline wafer shimmer
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, 'rgba(30, 80, 165, 0.25)');
  grad.addColorStop(0.5, 'rgba(12, 42, 96, 0.05)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Cell grid 6x8
  const cols = 6;
  const rows = 8;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * ch;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);

      // Fine silver busbars
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.lineWidth = 1;
      for (let b = 1; b <= 3; b++) {
        const bx = x + (cw * b) / 4;
        ctx.beginPath();
        ctx.moveTo(bx, y + 3);
        ctx.lineTo(bx, y + ch - 3);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoarseMeshTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.fillRect(0, 0, 256, 256);

  ctx.globalCompositeOperation = 'destination-out';
  for (let y = 8; y < 256; y += 16) {
    for (let x = 8; x < 256; x += 16) {
      ctx.beginPath();
      ctx.arc(x + ((y / 16) % 2) * 4, y, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 5);
  return tex;
}

export class PurificationScene {
  constructor(canvas, onSelectStage) {
    this.canvas = canvas;
    this.onSelectStage = onSelectStage;

    this.selectedStageId = null;
    this.hoveredStageId = null;
    this.cutawayAll = false;
    this.stageCutawayEnabled = true;

    this.stages = {}; // id -> stage descriptor
    this.hitMeshes = [];
    this.pipeWaterMaterials = [];
    this.animatedHelpers = [];

    this.camAnim = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = new THREE.Vector2();

    this._initRendererAndScene();
    this._initLighting();
    this._initSkidBase();
    this._buildDataCenterBackdrop();
    this._buildAllStages();
    this._buildPipesAndFlow();
    this._buildSolarPowerCableAndParticles();
    this._bindEvents();
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();

    // Rich radial atmospheric sky/studio backdrop instead of flat solid color
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 512;
    bgCanvas.height = 512;
    const bctx = bgCanvas.getContext('2d');
    const bgGrad = bctx.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, '#040914');
    bgGrad.addColorStop(0.5, '#09192f');
    bgGrad.addColorStop(0.82, '#0d2642');
    bgGrad.addColorStop(1, '#060d18');
    bctx.fillStyle = bgGrad;
    bctx.fillRect(0, 0, 512, 512);
    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = bgTex;
    this.scene.fog = new THREE.FogExp2(0x091628, 0.017);

    const w = window.innerWidth;
    const h = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);
    this.camera.position.copy(OVERVIEW_CAM.pos);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.target.copy(OVERVIEW_CAM.target);
    this.controls.zoomSpeed = 1.65;
    this.controls.zoomToCursor = true;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 28.0;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.1;
  }

  _initLighting() {
    const hemi = new THREE.HemisphereLight(0xbbe6ff, 0x0b1322, 0.75);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(6, 11, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-8, 6, -7);
    this.scene.add(rimLight);

    // Solar sunlight beam aimed at the PV panel
    this.sunLight = new THREE.SpotLight(0xffe7a3, 4.5, 16, Math.PI / 5, 0.45, 1);
    this.sunLight.position.set(1.5, 7.2, -3.5);
    this.sunLight.target.position.set(1.5, 2.75, -2.15);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Polished epoxy data-center floor with subtle sheen + safety lane outline
    const floorGeo = new THREE.CircleGeometry(34, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1524,
      roughness: 0.42,
      metalness: 0.35,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(36, 36, 0x1e4068, 0x112238);
    grid.position.y = -0.01;
    this.scene.add(grid);

    // Subtle glowing cyan perimeter floor strip around skid bay
    const laneMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.38 });
    const laneFront = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.01, 0.06), laneMat);
    laneFront.position.set(0.35, 0.005, 2.55);
    const laneBack = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.01, 0.06), laneMat);
    laneBack.position.set(0.35, 0.005, -3.25);
    const laneLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.01, 5.8), laneMat);
    laneLeft.position.set(-8.55, 0.005, -0.35);
    const laneRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.01, 5.8), laneMat);
    laneRight.position.set(9.25, 0.005, -0.35);
    this.scene.add(laneFront, laneBack, laneLeft, laneRight);
  }

  _initSkidBase() {
    // Sleek dark-anodized engineering skid platform
    const skidMat = new THREE.MeshStandardMaterial({
      color: 0x141d2b,
      roughness: 0.35,
      metalness: 0.72,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.25,
      metalness: 0.88,
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.18, 4.7), skidMat);
    deck.position.set(0.35, 0.14, -0.35);
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.scene.add(deck);

    // Brushed aluminum perimeter rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(16.72, 0.06, 4.82), trimMat);
    rail.position.set(0.35, 0.24, -0.35);
    this.scene.add(rail);

    // Leveling feet
    const footGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.08, 16);
    for (const fx of [-7.5, -2.5, 2.5, 8.2]) {
      for (const fz of [-2.4, 1.7]) {
        const foot = new THREE.Mesh(footGeo, trimMat);
        foot.position.set(fx, 0.04, fz);
        this.scene.add(foot);
      }
    }
  }

  _buildDataCenterBackdrop() {
    const m = this._makeMaterials();
    const bgGroup = new THREE.Group();

    // 1. Architectural Data Center Curtain-Wall Gallery (background z = -8.8)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0d1b2e, roughness: 0.5, metalness: 0.45 });
    const trimBeamMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.8 });
    const glassCurtainMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      roughness: 0.08,
      metalness: 0.15,
    });

    // Lower knee wall & upper header fascia
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(32, 0.75, 0.45), wallMat);
    lowerWall.position.set(0.5, 0.38, -8.8);
    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(32, 2.1, 0.5), wallMat);
    upperWall.position.set(0.5, 6.2, -8.8);
    const deepBackWall = new THREE.Mesh(new THREE.BoxGeometry(32, 7.2, 0.3), new THREE.MeshStandardMaterial({ color: 0x050c17, roughness: 0.8 }));
    deepBackWall.position.set(0.5, 3.6, -11.2);
    bgGroup.add(lowerWall, upperWall, deepBackWall);

    // Cold-aisle ambient blue/cyan under-glow inside the server corridor
    const aisleGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 1.8),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    aisleGlow.rotation.x = -Math.PI / 2;
    aisleGlow.position.set(0.5, 0.04, -9.8);
    bgGroup.add(aisleGlow);

    const aisleLight = new THREE.PointLight(0x38bdf8, 4.0, 14);
    aisleLight.position.set(0.5, 3.8, -9.6);
    bgGroup.add(aisleLight);

    // Steel structural columns + glass curtain windows + detailed server racks
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x08101c, roughness: 0.35, metalness: 0.78 });
    const ledCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const ledGreen = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const ledAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    for (let bay = -4; bay <= 4; bay++) {
      const bx = bay * 3.2 + 0.5;
      // Vertical steel structural pillar
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.2, 0.55), trimBeamMat);
      pillar.position.set(bx - 1.6, 3.6, -8.75);
      bgGroup.add(pillar);

      if (bay < 4) {
        // Glass curtain pane across bay
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 4.4), glassCurtainMat);
        pane.position.set(bx, 2.95, -8.7);
        bgGroup.add(pane);

        // Overhead linear LED light fixture inside server bay
        const ceilingLed = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 0.06, 0.14),
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
        );
        ceilingLed.position.set(bx, 5.0, -9.8);
        bgGroup.add(ceilingLed);

        // Two server rack cabinets inside each glass bay
        for (const rx of [-0.62, 0.62]) {
          const rack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.65), rackMat);
          rack.position.set(bx + rx, 1.85, -9.85);
          bgGroup.add(rack);

          // Top cable tray accent
          const tray = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.7), trimBeamMat);
          tray.position.set(bx + rx, 3.72, -9.85);
          bgGroup.add(tray);

          // Multi-blade server status LED strips
          for (let row = 0; row < 10; row++) {
            const matPick = (row + bay) % 7 === 0 ? ledAmber : (row + bay) % 3 === 0 ? ledGreen : ledCyan;
            const led = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.032, 0.03), matPick);
            led.position.set(bx + rx, 0.65 + row * 0.3, -9.51);
            bgGroup.add(led);
          }
        }
      }
    }

    // Overhead structural steel ceiling trusses & facility cooling headers
    for (const tz of [-8.4, -5.8]) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(30, 0.22, 0.24), trimBeamMat);
      truss.position.set(0.5, 6.8, tz);
      bgGroup.add(truss);
    }
    // Overhead blue Chilled Water Supply & amber Condenser headers (tucked cleanly below sign)
    const chwPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 28, 16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.6 })
    );
    chwPipe.rotation.z = Math.PI / 2;
    chwPipe.position.set(0.5, 5.18, -8.35);
    const condPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 28, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.6 })
    );
    condPipe.rotation.z = Math.PI / 2;
    condPipe.position.set(0.5, 4.86, -8.35);
    bgGroup.add(chwPipe, condPipe);

    // Data Center Header Plaque on wall (above overhead pipes)
    const dcSignTex = makeLabelTexture('DC-04 COOLING BAY', 'BLOWDOWN -> RECLAIM -> RETURN', '#22d3ee');
    const dcSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 1.05),
      new THREE.MeshBasicMaterial({ map: dcSignTex, transparent: true })
    );
    dcSign.position.set(0.4, 6.02, -8.35);
    bgGroup.add(dcSign);

    // Left-side background Chiller / CDU Unit (x = -10.2, z = -4.9) to balance Cooling Tower
    const cduGroup = new THREE.Group();
    cduGroup.position.set(-10.2, 0, -4.9);
    const cduBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.4, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x162235, roughness: 0.38, metalness: 0.65 })
    );
    cduBody.position.y = 1.25;
    const cduStripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 0.12, 1.84),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    cduStripe.position.y = 2.15;
    const cduLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeLabelTexture('CHILLER / CDU', 'COOLING LOOP', '#38bdf8'), transparent: true })
    );
    cduLabel.position.set(0, 3.0, 0);
    cduLabel.scale.set(1.5, 0.42, 1);
    cduGroup.add(cduBody, cduStripe, cduLabel);
    bgGroup.add(cduGroup);

    // 2. Data Center Cooling Tower Unit (background right: x = 10.6, z = -4.8)
    const ctGroup = new THREE.Group();
    ctGroup.position.set(10.6, 0, -4.8);

    const ctBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 2.8), m.darkMetal);
    ctBase.position.y = 0.22;
    ctGroup.add(ctBase);

    const ctBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 2.8, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 })
    );
    ctBody.position.y = 1.85;
    ctGroup.add(ctBody);

    // Cooling tower intake louvers
    for (let lv = 0; lv < 5; lv++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.08, 2.1), m.steel);
      louver.position.y = 0.85 + lv * 0.26;
      ctGroup.add(louver);
    }

    // Top fan shroud & rotating axial fan
    const shroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.08, 0.55, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x334155, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.35 })
    );
    shroud.position.y = 3.52;
    ctGroup.add(shroud);

    this.coolingTowerFan = new THREE.Group();
    this.coolingTowerFan.position.y = 3.45;
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.16), m.steel);
      const ang = (b / 6) * Math.PI * 2;
      blade.position.set(Math.cos(ang) * 0.42, 0, Math.sin(ang) * 0.42);
      blade.rotation.y = -ang;
      blade.rotation.x = 0.35;
      this.coolingTowerFan.add(blade);
    }
    ctGroup.add(this.coolingTowerFan);

    // Subtle rising evaporative cooling mist particles
    this.towerMistMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, depthWrite: false }),
      24
    );
    ctGroup.add(this.towerMistMesh);

    const ctLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeLabelTexture('DC COOLING TOWER', 'HEAT REJECTION', '#60a5fa'), transparent: true })
    );
    ctLabel.position.set(0, 4.45, 0);
    ctLabel.scale.set(1.75, 0.5, 1);
    ctGroup.add(ctLabel);
    bgGroup.add(ctGroup);

    // 3. Post-Purification Background Recirculation Train (behind Outlet Tank)
    // 3a. Calcite Remineralization & Alkalinity Buffer Column (x = 6.1, z = -3.2)
    const remGroup = new THREE.Group();
    remGroup.position.set(6.1, 0, -3.2);
    const remBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.14, 24), m.darkMetal);
    remBase.position.y = 0.08;
    const remShell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.35, 24), m.clearGlass);
    remShell.position.y = 0.82;
    const calciteBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.05, 20),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 })
    );
    calciteBed.position.y = 0.75;
    const remCap = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.12, 24), m.steel);
    remCap.position.y = 1.54;
    const remLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeLabelTexture('REMINERALIZER', 'CaCO₃ LSI BUFFER', '#34d399'), transparent: true })
    );
    remLabel.position.set(0, 2.25, 0);
    remLabel.scale.set(1.35, 0.38, 1);
    remGroup.add(remBase, remShell, calciteBed, remCap, remLabel);
    bgGroup.add(remGroup);

    // 3b. Corrosion Inhibitor (Azole/Phosphate) + Biocide Dosing Skid (x = 8.85, z = -2.35)
    const dosGroup = new THREE.Group();
    dosGroup.position.set(8.85, 0, -2.35);
    const dosSkid = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.72), m.darkMetal);
    dosSkid.position.y = 0.07;
    dosGroup.add(dosSkid);

    const tankSpecs = [
      { x: -0.28, col: 0xf59e0b }, // Azole / phosphate corrosion inhibitor
      { x: 0.28, col: 0x10b981 },  // Oxidizing/non-oxidizing biocide
    ];
    tankSpecs.forEach((ts) => {
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.85, 20),
        new THREE.MeshPhysicalMaterial({ color: ts.col, transparent: true, opacity: 0.65, roughness: 0.2 })
      );
      tank.position.set(ts.x, 0.58, 0);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), m.steel);
      pump.position.set(ts.x, 1.08, 0);
      dosGroup.add(tank, pump);
    });
    const dosLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeLabelTexture('CHEM DOSING', 'INHIBITOR + BIOCIDE', '#fbbf24'), transparent: true })
    );
    dosLabel.position.set(0, 1.85, 0);
    dosLabel.scale.set(1.4, 0.4, 1);
    dosGroup.add(dosLabel);
    bgGroup.add(dosGroup);

    // 4a. Background Recirculation Return Pipe (Outlet Tank -> Remineralizer -> Dosing -> Cooling Tower)
    const recircPts = [
      new THREE.Vector3(7.2, 0.65, -0.45),
      new THREE.Vector3(6.6, 0.65, -1.8),
      new THREE.Vector3(6.1, 1.35, -3.2),
      new THREE.Vector3(7.5, 0.85, -2.8),
      new THREE.Vector3(8.85, 0.85, -2.35),
      new THREE.Vector3(10.0, 1.25, -4.1),
    ];
    this.recircCurve = new THREE.CatmullRomCurve3(recircPts);
    bgGroup.add(new THREE.Mesh(new THREE.TubeGeometry(this.recircCurve, 64, 0.052, 10, false), m.pipeGlass));
    bgGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(this.recircCurve, 64, 0.032, 8, false),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.65 })
      )
    );

    this.recircParticleCount = 36;
    this.recircParticles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x6ee7b7 }),
      this.recircParticleCount
    );
    this.recircT = Array.from({ length: this.recircParticleCount }, (_, i) => i / this.recircParticleCount);
    bgGroup.add(this.recircParticles);

    // 4b. Background Blowdown Feed Pipe (Cooling Tower Basin -> Source Tank inlet!)
    const blowdownPts = [
      new THREE.Vector3(9.2, 0.48, -5.2),
      new THREE.Vector3(3.0, 0.48, -5.1),
      new THREE.Vector3(-4.5, 0.48, -4.8),
      new THREE.Vector3(-6.7, 1.85, -1.8),
      new THREE.Vector3(-6.7, 2.25, -0.35),
    ];
    this.blowdownCurve = new THREE.CatmullRomCurve3(blowdownPts);
    bgGroup.add(new THREE.Mesh(new THREE.TubeGeometry(this.blowdownCurve, 80, 0.048, 10, false), m.pipeGlass));
    bgGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(this.blowdownCurve, 80, 0.028, 8, false),
        new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.55 })
      )
    );

    this.blowdownParticleCount = 44;
    this.blowdownParticles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      this.blowdownParticleCount
    );
    this.blowdownT = Array.from({ length: this.blowdownParticleCount }, (_, i) => i / this.blowdownParticleCount);
    bgGroup.add(this.blowdownParticles);

    this.scene.add(bgGroup);
  }

  /** Builds realistic physical TDS, pH, Turbidity & Pt1000 Temp probes inside a sensor manifold */
  _buildPhysicalSensorProbes(group, probeXs, yBase, stageId, m) {
    const tagProbe = (obj, subSensor) => {
      obj.traverse((c) => {
        if (c.isMesh) c.userData.subSensor = subSensor;
      });
    };

    // 1. TDS / Conductivity Probe (dual parallel stainless pins + epoxy collar + NTC bead)
    {
      const p = new THREE.Group();
      p.position.set(probeXs[0], yBase, 0.02);
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.4 })
      );
      collar.position.y = 0.28;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.16, 14),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
      );
      body.position.y = 0.14;
      for (const pinX of [-0.015, 0.015]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.17, 10), m.steel);
        pin.position.set(pinX, 0.0, 0);
        p.add(pin);
      }
      const ecGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.1, 0.012),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 })
      );
      ecGlow.position.y = -0.01;
      p.add(collar, body, ecGlow);
      tagProbe(p, 'tds');
      group.add(p);
    }

    // 2. pH Probe (clear glass body, Ag/AgCl wire, porous ceramic junction, violet glass bulb + guard)
    {
      const p = new THREE.Group();
      p.position.set(probeXs[1], yBase, 0.02);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.3, metalness: 0.4 })
      );
      cap.position.y = 0.28;
      const glassStem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 14), m.clearGlass);
      glassStem.position.y = 0.11;
      const agclWire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 8), m.steel);
      agclWire.position.y = 0.11;
      const junction = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.025, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
      );
      junction.position.y = 0.02;
      const glassBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 14, 14),
        new THREE.MeshStandardMaterial({
          color: 0xa855f7,
          emissive: 0x9333ea,
          emissiveIntensity: 0.85,
          roughness: 0.15,
        })
      );
      glassBulb.position.y = -0.05;
      p.add(cap, glassStem, agclWire, junction, glassBulb);
      tagProbe(p, 'ph');
      group.add(p);
    }

    // 3. Turbidity Sensor (90° IR Nephelometer emitter + detector + amber scatter beam)
    {
      const p = new THREE.Group();
      p.position.set(probeXs[2], yBase, 0.02);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.45 })
      );
      cap.position.y = 0.28;
      const opticHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.22, 0.068),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.5 })
      );
      opticHead.position.y = 0.1;
      const emitterLens = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      emitterLens.position.set(0.036, 0.02, 0);
      const irBeam = new THREE.Mesh(
        new THREE.ConeGeometry(0.036, 0.14, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      irBeam.rotation.z = -Math.PI / 2;
      irBeam.position.set(0.075, -0.03, 0);
      p.add(cap, opticHead, emitterLens, irBeam);
      tagProbe(p, 'turbidity');
      group.add(p);
    }

    // 4. Temperature Pt1000 RTD Thermowell (316L stepped stainless sheath + hex nut)
    {
      const p = new THREE.Group();
      p.position.set(probeXs[3], yBase, 0.02);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.3, metalness: 0.45 })
      );
      cap.position.y = 0.28;
      const hexNut = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 6), m.brass);
      hexNut.position.y = 0.19;
      const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.24, 12), m.steel);
      sheath.position.y = 0.05;
      const rtdTip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.01, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.8 })
      );
      rtdTip.position.y = -0.07;
      p.add(cap, hexNut, sheath, rtdTip);
      tagProbe(p, 'temp');
      group.add(p);
    }

    // Store world X positions for zoom-to-probe helper
    if (!this.sensorProbeOffsets) this.sensorProbeOffsets = {};
    this.sensorProbeOffsets[stageId] = {
      tds: probeXs[0],
      ph: probeXs[1],
      turbidity: probeXs[2],
      temp: probeXs[3],
    };
  }

  _makeMaterials() {
    if (this._mats) return this._mats;
    this._mats = {
      steel: new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.24,
        metalness: 0.88,
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.38,
        metalness: 0.78,
      }),
      brass: new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.3,
        metalness: 0.85,
      }),
      clearGlass: new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.28,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.55,
        thickness: 0.15,
        depthWrite: false,
      }),
      smokedGlass: new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.34,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
      }),
      pipeGlass: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.24,
        roughness: 0.1,
        metalness: 0.05,
        depthWrite: false,
      }),
    };
    return this._mats;
  }

  _registerStage(id, group, options) {
    const {
      camOffset = new THREE.Vector3(0, 1.5, 3.6),
      lookOffset = new THREE.Vector3(0, 1.0, 0),
      badgeText,
      badgeSub,
      badgeY = 2.6,
      pedestalPos = new THREE.Vector3(0, 0.27, 0),
      pedestalRadius = 0.52,
    } = options;

    // Status LED ring on base
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(pedestalRadius, 0.025, 10, 32), ledMat);
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.copy(pedestalPos);
    group.add(ledRing);

    // Hover / Selection subtle ground halo
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(pedestalRadius + 0.05, pedestalRadius + 0.14, 36), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(pedestalPos.x, pedestalPos.y + 0.01, pedestalPos.z);
    group.add(halo);

    // Floating crisp stage badge
    const spriteMat = new THREE.SpriteMaterial({
      map: makeLabelTexture(badgeText, badgeSub),
      transparent: true,
      depthTest: true,
      opacity: 0.92,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(pedestalPos.x, badgeY, pedestalPos.z);
    sprite.scale.set(1.25, 0.36, 1);
    group.add(sprite);

    // Invisible generous hit-box or tag all solid child meshes
    group.traverse((obj) => {
      if (obj.isMesh && !obj.isInstancedMesh && obj !== halo) {
        obj.userData.stageId = id;
        this.hitMeshes.push(obj);
      }
    });

    this.scene.add(group);
    this.stages[id] = {
      id,
      group,
      ledMat,
      haloMat,
      sprite,
      outerCutawayParts: options.outerCutawayParts || [],
      cutawayProgress: 0,
      camOffset,
      lookOffset,
    };
  }

  /** Helper to create a cutaway cylindrical housing: back half + animated front cutaway half */
  _createCutawayCylinder(radius, height, outerMat, radialSegments = 32) {
    // Back half (always solid/translucent shell)
    const backGeo = new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      radialSegments,
      1,
      true,
      Math.PI * 0.55,
      Math.PI * 0.9
    );
    const backMesh = new THREE.Mesh(backGeo, outerMat.clone());

    // Front removable/fadeable half
    const frontGeo = new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      radialSegments,
      1,
      true,
      -Math.PI * 0.55,
      Math.PI * 1.1
    );
    const frontMat = outerMat.clone();
    frontMat.transparent = true;
    const frontMesh = new THREE.Mesh(frontGeo, frontMat);
    frontMesh.userData.baseOpacity = frontMat.opacity ?? 1.0;

    return { backMesh, frontMesh };
  }

  _buildAllStages() {
    const m = this._makeMaterials();

    // =========================================================
    // 1. SOURCE WATER TANK (x = -6.7)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(-6.7, 0, 0);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.16, 32), m.darkMetal);
      base.position.y = 0.34;
      base.castShadow = true;
      g.add(base);

      // Tank glass shell (back + front cutaway)
      const tankShell = this._createCutawayCylinder(0.66, 1.85, m.clearGlass, 36);
      tankShell.backMesh.position.y = 1.35;
      tankShell.frontMesh.position.y = 1.35;
      g.add(tankShell.backMesh, tankShell.frontMesh);

      // Stainless top & bottom rims
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.69, 0.08, 32), m.steel);
      topCap.position.y = 2.3;
      g.add(topCap);

      const lidVent = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 16), m.darkMetal);
      lidVent.position.y = 2.38;
      g.add(lidVent);

      // Dynamic source water column inside
      this.sourceWaterMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b8ea5,
        transparent: true,
        opacity: 0.68,
        roughness: 0.15,
        transmission: 0.25,
      });
      const waterCol = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.52, 28), this.sourceWaterMat);
      waterCol.position.y = 1.2;
      g.add(waterCol);

      // Intake vortex-breaker strainer at bottom inside
      const strainerMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.85,
        roughness: 0.25,
        wireframe: true,
      });
      const strainer = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 12, 3), strainerMat);
      strainer.position.y = 0.56;
      g.add(strainer);

      // Suspended silt/particulate instanced dots inside source tank
      const siltCount = 70;
      this.sourceSiltMesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.022, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.75 }),
        siltCount
      );
      this.sourceSiltData = Array.from({ length: siltCount }, (_, i) => ({
        angle: (i / siltCount) * Math.PI * 2 * 3.7,
        radius: 0.1 + ((i * 19) % 45) / 100,
        y: 0.52 + ((i * 23) % 130) / 100,
        speed: 0.4 + ((i * 7) % 10) * 0.08,
      }));
      g.add(this.sourceSiltMesh);

      this._registerStage('source', g, {
        badgeText: '01 · SOURCE',
        badgeSub: 'RAW FEED TANK',
        badgeY: 2.85,
        pedestalPos: new THREE.Vector3(0, 0.28, 0),
        pedestalRadius: 0.76,
        camOffset: new THREE.Vector3(0.2, 1.65, 3.6),
        lookOffset: new THREE.Vector3(0, 1.25, 0),
        outerCutawayParts: [{ mesh: tankShell.frontMesh, slideVec: new THREE.Vector3(0, 0, 0.45) }],
      });
    }

    // =========================================================
    // 2. INLET SENSOR MANIFOLD (x = -4.95)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(-4.95, 0, 0);

      // Stand column
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.65, 16), m.darkMetal);
      stand.position.y = 0.58;
      g.add(stand);

      // Horizontal machined titanium flow block
      const bodyBack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.46, 0.26), m.darkMetal);
      bodyBack.position.set(0, 1.05, -0.09);
      bodyBack.castShadow = true;
      g.add(bodyBack);

      // Front sight-glass window (cutaway lifts forward)
      const sightMat = m.clearGlass.clone();
      sightMat.opacity = 0.38;
      const sightWindow = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.36, 0.12), sightMat);
      sightWindow.position.set(0, 1.05, 0.11);
      sightWindow.userData.baseOpacity = 0.38;
      g.add(sightWindow);

      // Water inside sight chamber
      this.inletCellWaterMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b8ea5,
        transparent: true,
        opacity: 0.6,
        roughness: 0.1,
      });
      const innerWater = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.28, 0.18), this.inletCellWaterMat);
      innerWater.position.set(0, 1.05, 0.02);
      g.add(innerWater);

      // 4 Realistic Physical Probes (TDS, pH, Turbidity, Pt1000 Temp)
      this._buildPhysicalSensorProbes(g, [-0.33, -0.11, 0.11, 0.33], 1.05, 'sensors_in', m);

      this._registerStage('sensors_in', g, {
        badgeText: '02 · SENSORS IN',
        badgeSub: 'TDS·pH·TURB·TEMP',
        badgeY: 2.1,
        pedestalPos: new THREE.Vector3(0, 0.27, 0),
        pedestalRadius: 0.38,
        camOffset: new THREE.Vector3(0, 1.35, 2.5),
        lookOffset: new THREE.Vector3(0, 1.08, 0),
        outerCutawayParts: [{ mesh: sightWindow, slideVec: new THREE.Vector3(0, 0, 0.32) }],
      });
    }

    // =========================================================
    // 3. COARSE & SEDIMENT FILTRATION (x = -3.35)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(-3.35, 0, 0);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.14, 28), m.darkMetal);
      base.position.y = 0.33;
      g.add(base);

      const shell = this._createCutawayCylinder(0.38, 1.65, m.clearGlass, 32);
      shell.backMesh.position.y = 1.24;
      shell.frontMesh.position.y = 1.24;
      g.add(shell.backMesh, shell.frontMesh);

      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 28), m.darkMetal);
      head.position.y = 2.14;
      g.add(head);

      // Outer 80 um coarse stainless mesh cylinder
      const meshMat = new THREE.MeshStandardMaterial({
        map: createCoarseMeshTexture(),
        transparent: true,
        color: 0xcbd5e1,
        metalness: 0.85,
        roughness: 0.3,
        side: THREE.DoubleSide,
      });
      const coarseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 1.46, 28, 1, true), meshMat);
      coarseMesh.position.y = 1.24;
      g.add(coarseMesh);

      // Inner 5 um pleated polypropylene sediment core
      const pleatedGroup = new THREE.Group();
      pleatedGroup.position.y = 1.24;
      this.sedimentCoreMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.72,
        metalness: 0.05,
      });
      const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.42, 24), this.sedimentCoreMat);
      pleatedGroup.add(innerCore);

      // 18 radial pleats
      const finGeo = new THREE.BoxGeometry(0.015, 1.4, 0.09);
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const fin = new THREE.Mesh(finGeo, this.sedimentCoreMat);
        fin.position.set(Math.sin(ang) * 0.2, 0, Math.cos(ang) * 0.2);
        fin.rotation.y = ang;
        pleatedGroup.add(fin);
      }
      g.add(pleatedGroup);

      // Captured silt particles on outer screen
      this.sedimentTrappedMat = new THREE.MeshBasicMaterial({ color: 0xb45309, transparent: true, opacity: 0.65 });
      const trapped = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 5, 5), this.sedimentTrappedMat, 55);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 55; i++) {
        const ang = (i * 2.399) % (Math.PI * 2);
        const yy = 0.6 + ((i * 17) % 125) / 100;
        dummy.position.set(Math.cos(ang) * 0.32, yy, Math.sin(ang) * 0.32);
        dummy.updateMatrix();
        trapped.setMatrixAt(i, dummy.matrix);
      }
      g.add(trapped);

      this._registerStage('sediment', g, {
        badgeText: '03 · SEDIMENT',
        badgeSub: '80µm + 5µm PLEAT',
        badgeY: 2.65,
        pedestalPos: new THREE.Vector3(0, 0.28, 0),
        pedestalRadius: 0.5,
        camOffset: new THREE.Vector3(0.25, 1.5, 2.85),
        lookOffset: new THREE.Vector3(0, 1.24, 0),
        outerCutawayParts: [
          { mesh: shell.frontMesh, slideVec: new THREE.Vector3(0, 0, 0.36) },
          { mesh: coarseMesh, fadeOnly: true, baseOpacity: 1.0, cutawayOpacity: 0.38 },
        ],
      });
    }

    // =========================================================
    // 4. ACTIVATED CARBON ADSORPTION (x = -1.75)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(-1.75, 0, 0);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.14, 28), m.darkMetal);
      base.position.y = 0.33;
      g.add(base);

      const shell = this._createCutawayCylinder(0.38, 1.65, m.smokedGlass, 32);
      shell.backMesh.position.y = 1.24;
      shell.frontMesh.position.y = 1.24;
      g.add(shell.backMesh, shell.frontMesh);

      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 28), m.brass);
      head.position.y = 2.14;
      g.add(head);

      // Inner perforated collector tube
      const innerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.48, 16), m.steel);
      innerTube.position.y = 1.24;
      g.add(innerTube);

      // Dense Granular Activated Carbon (GAC) bed
      const carbonCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 1.38, 24),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92, metalness: 0.08 })
      );
      carbonCore.position.y = 1.24;
      g.add(carbonCore);

      // Faceted porous carbon granules around the bed
      const granCount = 160;
      const granMesh = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.042, 0),
        new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85, metalness: 0.15 }),
        granCount
      );
      const dummy = new THREE.Object3D();
      for (let i = 0; i < granCount; i++) {
        const ang = i * 2.39996;
        const r = 0.24 + (i % 3) * 0.032;
        const y = 0.56 + ((i * 11) % 132) / 100;
        dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        dummy.rotation.set(i * 0.5, i * 0.8, 0);
        dummy.updateMatrix();
        granMesh.setMatrixAt(i, dummy.matrix);
      }
      g.add(granMesh);

      // Glowing chlorine/VOC adsorption sparks
      this.carbonAdsorbMesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.016, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }),
        24
      );
      g.add(this.carbonAdsorbMesh);

      this._registerStage('carbon', g, {
        badgeText: '04 · CARBON',
        badgeSub: 'GAC ADSORPTION',
        badgeY: 2.65,
        pedestalPos: new THREE.Vector3(0, 0.28, 0),
        pedestalRadius: 0.5,
        camOffset: new THREE.Vector3(0.2, 1.5, 2.85),
        lookOffset: new THREE.Vector3(0, 1.24, 0),
        outerCutawayParts: [{ mesh: shell.frontMesh, slideVec: new THREE.Vector3(0, 0, 0.36) }],
      });
    }

    // =========================================================
    // 5. ULTRAFILTRATION (UF 0.02 um) (x = -0.15)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(-0.15, 0, 0);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.14, 28), m.darkMetal);
      base.position.y = 0.33;
      g.add(base);

      const shell = this._createCutawayCylinder(0.35, 1.72, m.clearGlass, 32);
      shell.backMesh.position.y = 1.27;
      shell.frontMesh.position.y = 1.27;
      g.add(shell.backMesh, shell.frontMesh);

      // Epoxy potting headers top & bottom
      const pottingMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.1 });
      const potBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 24), pottingMat);
      potBottom.position.y = 0.5;
      const potTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 24), pottingMat);
      potTop.position.y = 2.04;
      g.add(potBottom, potTop);

      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.16, 28), m.steel);
      head.position.y = 2.18;
      g.add(head);

      // Side flush port
      const flushValve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 14), m.brass);
      flushValve.rotation.x = Math.PI / 2;
      flushValve.position.set(0, 1.88, -0.4);
      g.add(flushValve);

      // 42 White Hollow-Fiber PVDF capillary strands
      const fiberMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });
      const fiberGeo = new THREE.CylinderGeometry(0.014, 0.014, 1.48, 8);
      const fiberMesh = new THREE.InstancedMesh(fiberGeo, fiberMat, 42);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 42; i++) {
        const ring = i < 6 ? 0.07 : i < 18 ? 0.15 : 0.23;
        const countInRing = i < 6 ? 6 : i < 18 ? 12 : 24;
        const idxInRing = i < 6 ? i : i < 18 ? i - 6 : i - 18;
        const ang = (idxInRing / countInRing) * Math.PI * 2;
        dummy.position.set(Math.cos(ang) * ring, 1.27, Math.sin(ang) * ring);
        dummy.updateMatrix();
        fiberMesh.setMatrixAt(i, dummy.matrix);
      }
      g.add(fiberMesh);

      this._registerStage('uf', g, {
        badgeText: '05 · UF 0.02µm',
        badgeSub: 'HOLLOW FIBER',
        badgeY: 2.7,
        pedestalPos: new THREE.Vector3(0, 0.28, 0),
        pedestalRadius: 0.46,
        camOffset: new THREE.Vector3(0.2, 1.5, 2.8),
        lookOffset: new THREE.Vector3(0, 1.27, 0),
        outerCutawayParts: [{ mesh: shell.frontMesh, slideVec: new THREE.Vector3(0, 0, 0.34) }],
      });
    }

    // =========================================================
    // 6. SOLAR-POWERED BOOSTER PUMP (x = 1.45)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(1.45, 0, 0);

      // Vibration pad
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.72), m.darkMetal);
      pad.position.y = 0.32;
      pad.castShadow = true;
      g.add(pad);

      // Brushless DC motor body (horizontal cylinder)
      const motorBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.27, 0.27, 0.62, 24),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32, metalness: 0.75 })
      );
      motorBody.rotation.z = Math.PI / 2;
      motorBody.position.set(-0.14, 0.74, 0);
      motorBody.castShadow = true;
      g.add(motorBody);

      // Cooling fins on motor
      for (let i = -3; i <= 3; i++) {
        const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 24), m.steel);
        fin.rotation.z = Math.PI / 2;
        fin.position.set(-0.14 + i * 0.075, 0.74, 0);
        g.add(fin);
      }

      // Pump Volute Head (clear front cover for cutaway spinning impeller!)
      const voluteBack = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 28), m.brass);
      voluteBack.rotation.z = Math.PI / 2;
      voluteBack.position.set(0.25, 0.74, 0);
      g.add(voluteBack);

      const voluteCoverMat = m.clearGlass.clone();
      voluteCoverMat.opacity = 0.42;
      const voluteCover = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 28), voluteCoverMat);
      voluteCover.rotation.z = Math.PI / 2;
      voluteCover.position.set(0.36, 0.74, 0);
      voluteCover.userData.baseOpacity = 0.42;
      g.add(voluteCover);

      // Spinning 6-blade stainless impeller inside
      this.pumpImpeller = new THREE.Group();
      this.pumpImpeller.position.set(0.31, 0.74, 0);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16), m.steel);
      hub.rotation.z = Math.PI / 2;
      this.pumpImpeller.add(hub);
      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.24, 0.025),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.2 })
        );
        const ang = (b / 6) * Math.PI * 2;
        blade.position.set(0, Math.cos(ang) * 0.14, Math.sin(ang) * 0.14);
        blade.rotation.x = ang;
        this.pumpImpeller.add(blade);
      }
      g.add(this.pumpImpeller);

      // Amber solar DC terminal box on top of motor
      const termBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.12, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.5 })
      );
      termBox.position.set(-0.14, 1.06, -0.05);
      g.add(termBox);

      this._registerStage('pump', g, {
        badgeText: '06 · BOOSTER PUMP',
        badgeSub: 'SOLAR 24V DC',
        badgeY: 1.85,
        pedestalPos: new THREE.Vector3(0, 0.27, 0),
        pedestalRadius: 0.56,
        camOffset: new THREE.Vector3(1.5, 1.45, 2.3),
        lookOffset: new THREE.Vector3(0.1, 0.78, 0),
        outerCutawayParts: [{ mesh: voluteCover, slideVec: new THREE.Vector3(0.32, 0, 0) }],
      });
    }

    // =========================================================
    // 7. SOLAR PV ARRAY + MPPT & LiFePO4 BATTERY (x = 1.45, z = -2.0)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(1.45, 0, -2.0);

      // Mast & mount
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.15, 20), m.steel);
      mast.position.set(0, 1.35, 0);
      mast.castShadow = true;
      g.add(mast);

      // MPPT + Battery Enclosure Box (open-front U-frame so internal cells & PCB are clearly visible on cutaway!)
      const boxBack = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.84, 0.1), m.darkMetal);
      boxBack.position.set(0, 0.72, -0.06);
      boxBack.castShadow = true;
      g.add(boxBack);
      const boxLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.84, 0.4), m.darkMetal);
      boxLeft.position.set(-0.63, 0.72, 0.14);
      const boxRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.84, 0.4), m.darkMetal);
      boxRight.position.set(0.63, 0.72, 0.14);
      const boxTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.4), m.darkMetal);
      boxTop.position.set(0, 1.11, 0.14);
      const boxBottom = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.4), m.darkMetal);
      boxBottom.position.set(0, 0.33, 0.14);
      g.add(boxLeft, boxRight, boxTop, boxBottom);

      // Cutaway front door of MPPT/Battery box
      const boxDoorMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.35,
        metalness: 0.75,
        transparent: true,
        opacity: 0.96,
      });
      const boxDoor = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.78, 0.05), boxDoorMat);
      boxDoor.position.set(0, 0.72, 0.34);
      boxDoor.userData.baseOpacity = 0.96;
      g.add(boxDoor);

      // Inside: 4 prismatic LiFePO4 battery cells + glowing charge bars
      this.batteryCellMats = [];
      for (let c = 0; c < 4; c++) {
        const cx = -0.42 + c * 0.21;
        const cell = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.56, 0.24),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.3 })
        );
        cell.position.set(cx, 0.68, 0.14);
        g.add(cell);

        const glowMat = new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 1.4,
        });
        this.batteryCellMats.push(glowMat);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.03), glowMat);
        bar.position.set(cx, 0.68, 0.27);
        g.add(bar);
      }

      // MPPT copper coil & PCB inside right half of box
      const mpptPcb = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.54, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4 })
      );
      mpptPcb.position.set(0.42, 0.72, 0.18);
      g.add(mpptPcb);

      const inductor = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 10, 20), m.brass);
      inductor.position.set(0.42, 0.82, 0.24);
      g.add(inductor);

      // Tilted Solar PV Panel on top of mast
      const panelPivot = new THREE.Group();
      panelPivot.position.set(0, 2.48, 0);
      panelPivot.rotation.x = 0.42; // tilted toward viewer/sun

      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.08, 1.55), m.steel);
      frame.castShadow = true;
      panelPivot.add(frame);

      // Silicon PV cell layer
      const pvCells = new THREE.Mesh(
        new THREE.BoxGeometry(2.42, 0.03, 1.42),
        new THREE.MeshStandardMaterial({
          map: createSolarCellTexture(),
          roughness: 0.22,
          metalness: 0.5,
        })
      );
      pvCells.position.y = 0.04;
      panelPivot.add(pvCells);

      // Tempered anti-reflective cover glass (lifts on cutaway!)
      const pvGlassMat = m.clearGlass.clone();
      pvGlassMat.opacity = 0.28;
      const pvGlass = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.02, 1.46), pvGlassMat);
      pvGlass.position.y = 0.07;
      pvGlass.userData.baseOpacity = 0.28;
      panelPivot.add(pvGlass);

      g.add(panelPivot);

      this._registerStage('solar', g, {
        badgeText: 'SOLAR PV + MPPT',
        badgeSub: '300W OFF-GRID',
        badgeY: 3.55,
        pedestalPos: new THREE.Vector3(0, 0.27, 0.1),
        pedestalRadius: 0.72,
        camOffset: new THREE.Vector3(1.15, 2.4, 4.7),
        lookOffset: new THREE.Vector3(0, 1.55, 0.05),
        outerCutawayParts: [
          { mesh: boxDoor, slideVec: new THREE.Vector3(0, 0, 0.45) },
          { mesh: pvGlass, slideVec: new THREE.Vector3(0, 0.28, 0) },
        ],
      });
    }

    // =========================================================
    // 8. RO MEMBRANE VESSEL (x = 3.25)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(3.25, 0, 0);

      // Dual cradle saddles
      for (const sx of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.56), m.darkMetal);
        leg.position.set(sx, 0.62, 0);
        g.add(leg);
      }

      // Horizontal pressure vessel (rotated along X)
      const vesselGroup = new THREE.Group();
      vesselGroup.position.set(0, 1.12, 0);

      // Back half of fiberglass/stainless pressure shell
      const backShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 1.46, 32, 1, true, Math.PI * 0.55, Math.PI * 0.9),
        m.steel
      );
      backShell.rotation.z = Math.PI / 2;
      vesselGroup.add(backShell);

      // Front cutaway shell
      const frontShellMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.22,
        metalness: 0.8,
        transparent: true,
        opacity: 0.96,
      });
      const frontShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 1.46, 32, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
        frontShellMat
      );
      frontShell.rotation.z = Math.PI / 2;
      frontShell.userData.baseOpacity = 0.96;
      vesselGroup.add(frontShell);

      // End caps
      for (const cx of [-0.74, 0.74]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 28), m.darkMetal);
        cap.rotation.z = Math.PI / 2;
        cap.position.x = cx;
        vesselGroup.add(cap);
      }

      // Spiral-wound TFC Membrane layers inside (stepped cutaway cross-section facing +Z)
      const membraneLayers = [
        { r: 0.29, len: 1.18, col: 0x0284c7, start: Math.PI * 0.42, span: Math.PI * 1.16 },
        { r: 0.24, len: 1.24, col: 0xe2e8f0, start: Math.PI * 0.34, span: Math.PI * 1.32 },
        { r: 0.19, len: 1.3, col: 0x38bdf8, start: Math.PI * 0.25, span: Math.PI * 1.5 },
        { r: 0.14, len: 1.35, col: 0xf8fafc, start: Math.PI * 0.15, span: Math.PI * 1.7 },
      ];
      membraneLayers.forEach((cfg) => {
        const layer = new THREE.Mesh(
          new THREE.CylinderGeometry(cfg.r, cfg.r, cfg.len, 28, 1, true, cfg.start, cfg.span),
          new THREE.MeshStandardMaterial({
            color: cfg.col,
            roughness: 0.4,
            metalness: 0.12,
            side: THREE.DoubleSide,
          })
        );
        layer.rotation.z = Math.PI / 2;
        vesselGroup.add(layer);
      });

      // Feed spacer diamond mesh sleeve
      const spacerMat = new THREE.MeshStandardMaterial({
        map: createCoarseMeshTexture(),
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const spacerMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.265, 0.265, 1.2, 24, 1, true, Math.PI * 0.38, Math.PI * 1.24),
        spacerMat
      );
      spacerMesh.rotation.z = Math.PI / 2;
      vesselGroup.add(spacerMesh);

      // Central perforated permeate collector tube
      const permTube = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.44, 16), m.steel);
      permTube.rotation.z = Math.PI / 2;
      vesselGroup.add(permTube);

      // Perforation rings on permeate tube
      for (let px = -0.5; px <= 0.5; px += 0.2) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.062, 0.008, 6, 16),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee })
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.x = px;
        vesselGroup.add(ring);
      }

      // Animated rejected salt ions bouncing off membrane inside cutaway
      this.roSaltMesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.017, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
        32
      );
      vesselGroup.add(this.roSaltMesh);

      // Brine reject drain port & small sight-glass gauge at bottom right
      const drainCup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 20), m.smokedGlass);
      drainCup.position.set(0.55, -0.68, 0.35);
      vesselGroup.add(drainCup);
      const drainBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 20), m.darkMetal);
      drainBase.position.set(0.55, -0.82, 0.35);
      vesselGroup.add(drainBase);

      g.add(vesselGroup);

      this._registerStage('ro', g, {
        badgeText: '07 · RO MEMBRANE',
        badgeSub: '0.0001µm TFC',
        badgeY: 2.15,
        pedestalPos: new THREE.Vector3(0, 0.27, 0),
        pedestalRadius: 0.65,
        camOffset: new THREE.Vector3(0.15, 1.55, 2.85),
        lookOffset: new THREE.Vector3(0, 1.1, 0),
        outerCutawayParts: [{ mesh: frontShell, slideVec: new THREE.Vector3(0, 0.15, 0.4) }],
      });
    }

    // =========================================================
    // 9. UV-C DISINFECTION CHAMBER (x = 5.0)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(5.0, 0, 0);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.14, 24), m.darkMetal);
      base.position.y = 0.33;
      g.add(base);

      const shell = this._createCutawayCylinder(0.28, 1.45, m.steel, 28);
      shell.backMesh.position.y = 1.15;
      shell.frontMesh.position.y = 1.15;
      shell.frontMesh.userData.baseOpacity = 1.0;
      shell.frontMesh.material.transparent = true;
      g.add(shell.backMesh, shell.frontMesh);

      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 24), m.darkMetal);
      topCap.position.y = 1.92;
      g.add(topCap);

      // Inner Quartz Sleeve
      const quartz = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.38, 20), m.clearGlass);
      quartz.position.y = 1.15;
      g.add(quartz);

      // Glowing 254 nm UV-C Germicidal Lamp
      this.uvLampMat = new THREE.MeshStandardMaterial({
        color: 0x818cf8,
        emissive: 0x7c3aed,
        emissiveIntensity: 2.8,
        roughness: 0.1,
      });
      const uvLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.32, 16), this.uvLampMat);
      uvLamp.position.y = 1.15;
      g.add(uvLamp);

      this.uvPointLight = new THREE.PointLight(0x8b5cf6, 2.2, 2.8);
      this.uvPointLight.position.set(0, 1.15, 0.1);
      g.add(this.uvPointLight);

      this._registerStage('uv', g, {
        badgeText: '08 · UV-C 254nm',
        badgeSub: 'STERILIZER',
        badgeY: 2.48,
        pedestalPos: new THREE.Vector3(0, 0.28, 0),
        pedestalRadius: 0.42,
        camOffset: new THREE.Vector3(0.2, 1.45, 2.6),
        lookOffset: new THREE.Vector3(0, 1.15, 0),
        outerCutawayParts: [{ mesh: shell.frontMesh, slideVec: new THREE.Vector3(0, 0, 0.32) }],
      });
    }

    // =========================================================
    // 10. OUTLET SENSORS + CLEAN TANK + 3D OLED CONSOLE (x = 6.55)
    // =========================================================
    {
      const g = new THREE.Group();
      g.position.set(6.55, 0, 0);

      // Outlet sensor manifold (left side of group)
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.65, 16), m.darkMetal);
      stand.position.set(-0.45, 0.58, 0);
      g.add(stand);

      const block = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.38, 0.24), m.darkMetal);
      block.position.set(-0.45, 1.04, -0.06);
      g.add(block);

      const sightMat = m.clearGlass.clone();
      sightMat.opacity = 0.36;
      const sightOut = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.3, 0.1), sightMat);
      sightOut.position.set(-0.45, 1.04, 0.11);
      sightOut.userData.baseOpacity = 0.36;
      g.add(sightOut);

      // 4 Realistic Physical Probes on Outlet Manifold
      this._buildPhysicalSensorProbes(g, [-0.72, -0.54, -0.36, -0.18], 1.04, 'sensors_out', m);

      // Crystal-Clear Pure Water Output Tank (right side of group)
      const tankBase = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.14, 28), m.steel);
      tankBase.position.set(0.65, 0.33, 0);
      g.add(tankBase);

      const tankShell = this._createCutawayCylinder(0.54, 1.55, m.clearGlass, 32);
      tankShell.backMesh.position.set(0.65, 1.18, 0);
      tankShell.frontMesh.position.set(0.65, 1.18, 0);
      g.add(tankShell.backMesh, tankShell.frontMesh);

      const tankTop = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.07, 28), m.steel);
      tankTop.position.set(0.65, 1.98, 0);
      g.add(tankTop);

      this.pureWaterMat = new THREE.MeshPhysicalMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.56,
        roughness: 0.06,
        transmission: 0.45,
      });
      const pureCol = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 1.28, 28), this.pureWaterMat);
      pureCol.position.set(0.65, 1.05, 0);
      g.add(pureCol);

      // Front-Mounted 3D OLED Display Console!
      const consoleStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.95, 16), m.darkMetal);
      consoleStand.position.set(-0.35, 0.72, 1.18);
      g.add(consoleStand);

      const oledBox = new THREE.Group();
      oledBox.position.set(-0.35, 1.26, 1.25);
      oledBox.rotation.x = -0.35;
      oledBox.rotation.y = -0.22;

      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.94, 0.09), m.darkMetal);
      bezel.castShadow = true;
      oledBox.add(bezel);

      // Live 3D OLED CanvasTexture
      this.oledCanvas = document.createElement('canvas');
      this.oledCanvas.width = 512;
      this.oledCanvas.height = 320;
      this.oledCtx = this.oledCanvas.getContext('2d');
      this.oledTexture = new THREE.CanvasTexture(this.oledCanvas);
      this.oledTexture.colorSpace = THREE.SRGBColorSpace;

      const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.34, 0.82),
        new THREE.MeshBasicMaterial({ map: this.oledTexture })
      );
      screenMesh.position.z = 0.048;
      oledBox.add(screenMesh);
      g.add(oledBox);

      this._registerStage('sensors_out', g, {
        badgeText: '09 · OUTLET & OLED',
        badgeSub: 'PURE WATER CHECK',
        badgeY: 2.55,
        pedestalPos: new THREE.Vector3(0.65, 0.28, 0),
        pedestalRadius: 0.62,
        camOffset: new THREE.Vector3(-0.3, 1.6, 3.25),
        lookOffset: new THREE.Vector3(0.05, 1.15, 0.45),
        outerCutawayParts: [
          { mesh: sightOut, slideVec: new THREE.Vector3(0, 0, 0.28) },
          { mesh: tankShell.frontMesh, slideVec: new THREE.Vector3(0, 0, 0.38) },
        ],
      });
    }
  }

  _buildPipesAndFlow() {
    const m = this._makeMaterials();

    // Main purification pipeline waypoints
    const mainPoints = [
      new THREE.Vector3(-6.1, 0.95, 0),   // Source out
      new THREE.Vector3(-5.5, 1.05, 0),   // Sensors In entry
      new THREE.Vector3(-4.4, 1.05, 0),   // Sensors In exit
      new THREE.Vector3(-3.95, 1.05, 0),  // Sediment entry
      new THREE.Vector3(-3.73, 1.55, 0),  // Sediment top
      new THREE.Vector3(-2.97, 1.55, 0),  // Sediment out
      new THREE.Vector3(-2.55, 1.55, 0),  // Carbon top in
      new THREE.Vector3(-2.13, 1.55, 0),  // Carbon in
      new THREE.Vector3(-1.37, 0.95, 0),  // Carbon out
      new THREE.Vector3(-0.95, 0.95, 0),  // UF in
      new THREE.Vector3(-0.5, 0.95, 0),   // UF body
      new THREE.Vector3(0.2, 1.65, 0),    // UF top out
      new THREE.Vector3(0.75, 1.65, 0),   // Drop to Pump
      new THREE.Vector3(1.0, 0.74, 0),    // Pump inlet
      new THREE.Vector3(1.8, 0.74, 0),    // Pump pressurized outlet
      new THREE.Vector3(2.25, 1.12, 0),   // Into RO vessel
      new THREE.Vector3(2.52, 1.12, 0),   // RO entry
      new THREE.Vector3(3.98, 1.12, 0),   // RO permeate exit
      new THREE.Vector3(4.35, 1.12, 0),   // UV entry
      new THREE.Vector3(4.72, 0.85, 0),   // UV bottom
      new THREE.Vector3(5.28, 1.45, 0),   // UV top out
      new THREE.Vector3(5.65, 1.04, 0),   // Outlet sensors in
      new THREE.Vector3(6.55, 1.04, 0),   // Outlet sensors out
      new THREE.Vector3(6.75, 1.35, 0),   // Pure water tank fill
    ];

    this.mainCurve = new THREE.CatmullRomCurve3(mainPoints, false, 'catmullrom', 0.22);

    // Outer clear pipe
    const outerPipe = new THREE.Mesh(new THREE.TubeGeometry(this.mainCurve, 220, 0.068, 14, false), m.pipeGlass);
    this.scene.add(outerPipe);

    // Inner water core segmented along curve so color clears up stage by stage
    const segments = 60;
    this.waterCoreMeshes = [];
    for (let s = 0; s < segments; s++) {
      const t0 = s / segments;
      const t1 = (s + 1) / segments;
      const subPts = [];
      for (let k = 0; k <= 4; k++) {
        subPts.push(this.mainCurve.getPointAt(t0 + (t1 - t0) * (k / 4)));
      }
      const subCurve = new THREE.CatmullRomCurve3(subPts);
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.18,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
      });
      const segMesh = new THREE.Mesh(new THREE.TubeGeometry(subCurve, 6, 0.044, 10, false), mat);
      this.scene.add(segMesh);
      this.waterCoreMeshes.push({ mesh: segMesh, mat, tMid: (t0 + t1) / 2 });
    }

    // RO Brine Concentrate Reject Pipe
    const brinePoints = [
      new THREE.Vector3(3.65, 0.92, 0.08),
      new THREE.Vector3(3.8, 0.65, 0.28),
      new THREE.Vector3(3.8, 0.44, 0.35),
    ];
    this.brineCurve = new THREE.CatmullRomCurve3(brinePoints);
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(this.brineCurve, 24, 0.042, 10, false), m.pipeGlass));
    this.brineWaterMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.7 });
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(this.brineCurve, 24, 0.026, 8, false), this.brineWaterMat));

    // Animated Water Flow Particles along Main Curve (260 particles)
    this.flowParticleCount = 260;
    const pGeo = new THREE.SphereGeometry(0.033, 8, 8);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.flowParticles = new THREE.InstancedMesh(pGeo, pMat, this.flowParticleCount);
    this.flowParticles.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.flowParticleCount * 3), 3);
    this.flowT = Array.from({ length: this.flowParticleCount }, (_, i) => i / this.flowParticleCount);
    this.scene.add(this.flowParticles);

    // Brine Reject Flow Particles (40 particles)
    this.brineParticleCount = 40;
    this.brineParticles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.025, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      this.brineParticleCount
    );
    this.brineT = Array.from({ length: this.brineParticleCount }, (_, i) => i / this.brineParticleCount);
    this.scene.add(this.brineParticles);
  }

  _buildSolarPowerCableAndParticles() {
    // Glowing amber DC power conduit from Solar MPPT (1.45, 0.55, -1.7) -> Pump (1.31, 1.06, -0.05) -> UV (5.0, 1.85, -0.25)
    const pumpCablePts = [
      new THREE.Vector3(1.45, 0.55, -1.7),
      new THREE.Vector3(1.45, 0.34, -1.2),
      new THREE.Vector3(1.31, 0.34, -0.35),
      new THREE.Vector3(1.31, 1.06, -0.05),
    ];
    this.pumpPowerCurve = new THREE.CatmullRomCurve3(pumpCablePts);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.4, metalness: 0.3 });
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(this.pumpPowerCurve, 36, 0.028, 8, false), cableMat));

    const uvCablePts = [
      new THREE.Vector3(1.85, 0.55, -1.7),
      new THREE.Vector3(3.4, 0.28, -1.45),
      new THREE.Vector3(5.0, 0.35, -0.8),
      new THREE.Vector3(5.0, 1.85, -0.28),
    ];
    this.uvPowerCurve = new THREE.CatmullRomCurve3(uvCablePts);
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(this.uvPowerCurve, 44, 0.022, 8, false), cableMat));

    // Energy pulse orbs moving along DC cables
    this.energyOrbCount = 24;
    this.energyOrbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.044, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      this.energyOrbCount
    );
    this.energyT = Array.from({ length: this.energyOrbCount }, (_, i) => i / this.energyOrbCount);
    this.scene.add(this.energyOrbs);
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.camAnim = null; // allow manual user orbit immediately
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.stageId : null;
      this.hoveredStageId = hitId;
      this.canvas.style.cursor = hitId ? 'pointer' : 'grab';
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 6) return; // was a drag/orbit

      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      if (hits.length > 0) {
        const stageId = hits[0].object.userData.stageId;
        const subSensor = hits[0].object.userData.subSensor || null;
        if (stageId) {
          if (subSensor) {
            this.zoomToSubSensor(stageId, subSensor);
          } else {
            this.selectStage(stageId);
          }
          this.onSelectStage?.(stageId, subSensor);
        }
      }
    });
  }

  selectStage(stageId) {
    this.selectedStageId = stageId;
    if (!stageId || !this.stages[stageId]) return;

    const st = this.stages[stageId];
    const worldOrigin = st.group.position;
    const targetPos = worldOrigin.clone().add(st.camOffset);
    const targetLook = worldOrigin.clone().add(st.lookOffset);

    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: targetPos,
      startTarget: this.controls.target.clone(),
      endTarget: targetLook,
      progress: 0,
    };
  }

  zoomToSubSensor(stageId, subSensor) {
    this.selectedStageId = stageId;
    const st = this.stages[stageId];
    const xOff = this.sensorProbeOffsets?.[stageId]?.[subSensor];
    if (!st || xOff === undefined) {
      this.selectStage(stageId);
      return;
    }
    const worldProbe = st.group.position.clone().add(new THREE.Vector3(xOff, 1.08, 0.02));
    const camPos = worldProbe.clone().add(new THREE.Vector3(0.08, 0.26, 0.92));
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: camPos,
      startTarget: this.controls.target.clone(),
      endTarget: worldProbe,
      progress: 0,
    };
  }

  zoomBy(factor) {
    this.camAnim = null;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const dist = offset.length();
    const nextDist = THREE.MathUtils.clamp(dist * factor, this.controls.minDistance, this.controls.maxDistance);
    offset.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(offset);
  }

  resetOverview() {
    this.selectedStageId = null;
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: OVERVIEW_CAM.pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: OVERVIEW_CAM.target.clone(),
      progress: 0,
    };
  }

  setCutawayAll(enabled) {
    this.cutawayAll = enabled;
  }

  setStageCutawayEnabled(enabled) {
    this.stageCutawayEnabled = enabled;
  }

  _draw3DOled(simState) {
    const ctx = this.oledCtx;
    const W = 512;
    const H = 320;

    ctx.fillStyle = '#030812';
    ctx.fillRect(0, 0, W, H);

    // Header band
    ctx.fillStyle = '#0c1f38';
    ctx.fillRect(0, 0, W, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText('SOLAR-RO OLED TELEMETRY', 16, 28);

    const statusCol =
      simState.overallStatus === 'FAULT'
        ? '#f43f5e'
        : simState.overallStatus === 'CAUTION'
          ? '#f59e0b'
          : '#10b981';
    ctx.fillStyle = statusCol;
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(simState.overallStatus, W - 16, 28);
    ctx.textAlign = 'left';

    // Table headers
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    ctx.fillText('SENSOR', 18, 72);
    ctx.fillText('INLET', 175, 72);
    ctx.fillText('OUTLET', 330, 72);

    const rows = [
      ['TDS', `${Math.round(simState.inlet.tds)} ppm`, `${Math.round(simState.outlet.tds)} ppm`],
      ['pH', `${simState.inlet.ph.toFixed(2)}`, `${simState.outlet.ph.toFixed(2)}`],
      ['TURB', `${simState.inlet.turbidity.toFixed(1)} NTU`, `${simState.outlet.turbidity.toFixed(2)} NTU`],
      ['TEMP', `${simState.inlet.temp.toFixed(1)} C`, `${simState.outlet.temp.toFixed(1)} C`],
    ];

    rows.forEach((r, i) => {
      const y = 108 + i * 38;
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 18px "JetBrains Mono", monospace';
      ctx.fillText(r[0], 18, y);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '18px "JetBrains Mono", monospace';
      ctx.fillText(r[1], 175, y);

      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 18px "JetBrains Mono", monospace';
      ctx.fillText(r[2], 330, y);
    });

    // Divider
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 250);
    ctx.lineTo(W - 16, 250);
    ctx.stroke();

    // Footer solar & flow line
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText(
      `SAVED: ${simState.stages.solar.totalSavedKwh.toFixed(2)} kWh  |  PV: ${Math.round(simState.stages.solar.genW)}W`,
      18,
      280
    );
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '15px "JetBrains Mono", monospace';
    ctx.fillText(
      `FLOW: ${simState.flow.permeateLpm.toFixed(2)} L/m  ·  RO: ${Math.round(simState.stages.pump.pressurePsi)} PSI  ·  UV: ${Math.round(simState.stages.uv.doseMj)} mJ`,
      18,
      305
    );

    this.oledTexture.needsUpdate = true;
  }

  update(dt, simState) {
    const t = simState.params;
    const dummy = new THREE.Object3D();

    // 1. Camera smooth transition
    if (this.camAnim) {
      this.camAnim.progress = Math.min(1, this.camAnim.progress + dt * 2.4);
      const ease = 1 - Math.pow(1 - this.camAnim.progress, 3);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, ease);
      if (this.camAnim.progress >= 1) this.camAnim = null;
    }
    this.controls.update();

    // 2. Cutaway animation + Status LEDs + Hover Halos
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
    for (const [id, st] of Object.entries(this.stages)) {
      const shouldCut = this.cutawayAll || (this.selectedStageId === id && this.stageCutawayEnabled);
      st.cutawayProgress += ((shouldCut ? 1 : 0) - st.cutawayProgress) * Math.min(1, dt * 8);

      for (const part of st.outerCutawayParts) {
        if (!part.origPos) part.origPos = part.mesh.position.clone();
        if (part.fadeOnly) {
          part.mesh.material.opacity = THREE.MathUtils.lerp(
            part.baseOpacity,
            part.cutawayOpacity ?? 0.2,
            st.cutawayProgress
          );
        } else {
          const sv = part.slideVec || new THREE.Vector3(0, 0, 0.35);
          part.mesh.position.copy(part.origPos).addScaledVector(sv, st.cutawayProgress);
          part.mesh.material.opacity = THREE.MathUtils.lerp(
            part.mesh.userData.baseOpacity ?? 0.9,
            0.12,
            st.cutawayProgress
          );
          part.mesh.visible = st.cutawayProgress < 0.94;
        }
      }

      // Health LED
      const health = simState.stageHealth[id] || 'ok';
      if (health === 'critical') {
        st.ledMat.color.setHex(0xf43f5e);
        st.ledMat.emissive.setHex(0xf43f5e);
        st.ledMat.emissiveIntensity = 1.2 + pulse * 1.8;
      } else if (health === 'warn') {
        st.ledMat.color.setHex(0xf59e0b);
        st.ledMat.emissive.setHex(0xf59e0b);
        st.ledMat.emissiveIntensity = 1.0 + pulse * 0.8;
      } else {
        st.ledMat.color.setHex(0x10b981);
        st.ledMat.emissive.setHex(0x10b981);
        st.ledMat.emissiveIntensity = 1.3;
      }

      // Hover / Selection Halo & hide unrelated floating badges during stage zoom
      const isSelected = this.selectedStageId === id;
      const isHovered = this.hoveredStageId === id;
      st.haloMat.color.setHex(isSelected ? 0x22d3ee : 0x38bdf8);
      st.haloMat.opacity = isSelected ? 0.85 : isHovered ? 0.55 : 0.0;
      st.sprite.visible = !this.selectedStageId || isSelected;
    }

    // 3. Dynamic Source Water Color & Silt Cloud
    const turbNorm = Math.min(1, t.sourceTurbidity / 65);
    const murkyCol = new THREE.Color(0x92622a);
    const cleanTeal = new THREE.Color(0x2884a3);
    const rawWaterColor = cleanTeal.clone().lerp(murkyCol, turbNorm * 0.88);
    this.sourceWaterMat.color.copy(rawWaterColor);
    this.inletCellWaterMat.color.copy(rawWaterColor);

    const visibleSilt = Math.max(8, Math.round(10 + turbNorm * 60));
    for (let i = 0; i < this.sourceSiltData.length; i++) {
      const s = this.sourceSiltData[i];
      if (i >= visibleSilt) {
        dummy.scale.setScalar(0);
      } else {
        const ang = s.angle + performance.now() * 0.0005 * s.speed;
        const bob = Math.sin(performance.now() * 0.0015 + i) * 0.06;
        dummy.position.set(Math.cos(ang) * s.radius, s.y + bob, Math.sin(ang) * s.radius);
        dummy.scale.setScalar(0.65 + turbNorm * 0.8);
      }
      dummy.updateMatrix();
      this.sourceSiltMesh.setMatrixAt(i, dummy.matrix);
    }
    this.sourceSiltMesh.instanceMatrix.needsUpdate = true;

    // Sediment cartridge darkening with turbidity
    const sedCol = new THREE.Color(0xe2e8f0).lerp(new THREE.Color(0x9a642c), turbNorm * 0.78);
    this.sedimentCoreMat.color.copy(sedCol);
    this.sedimentTrappedMat.opacity = 0.25 + turbNorm * 0.7;

    // Carbon adsorption glow dots
    for (let i = 0; i < 24; i++) {
      const ang = i * 1.3 + performance.now() * 0.0012;
      const r = 0.14 + ((i * 7) % 14) * 0.01;
      const yy = 0.62 + ((performance.now() * 0.0003 + i * 0.09) % 1.25);
      dummy.position.set(Math.cos(ang) * r, yy, Math.sin(ang) * r);
      dummy.scale.setScalar(0.6 + 0.4 * Math.sin(performance.now() * 0.005 + i));
      dummy.updateMatrix();
      this.carbonAdsorbMesh.setMatrixAt(i, dummy.matrix);
    }
    this.carbonAdsorbMesh.instanceMatrix.needsUpdate = true;

    // 4. Pump Impeller Rotation
    const rpmFactor = simState.stages.pump.rpm / 1800;
    this.pumpImpeller.rotation.x += dt * 11 * rpmFactor;

    // 5. Solar Sunlight & Battery Glow
    const sunNorm = t.solarIrradiance / 100;
    this.sunLight.intensity = 0.4 + sunNorm * 6.5;

    const soc = simState.stages.solar.batterySoc / 100;
    this.batteryCellMats.forEach((mat, idx) => {
      const cellLit = soc > idx * 0.22;
      const col = simState.stages.solar.powerStarved ? 0xf43f5e : soc < 0.25 ? 0xf59e0b : 0x10b981;
      mat.color.setHex(col);
      mat.emissive.setHex(col);
      mat.emissiveIntensity = cellLit ? 1.5 : 0.15;
    });

    // Energy pulse orbs along power cables
    const energySpeed = 0.18 + sunNorm * 0.55;
    const orbScale = simState.stages.solar.powerStarved ? 0.5 : 1.0;
    for (let i = 0; i < this.energyOrbCount; i++) {
      this.energyT[i] = (((this.energyT[i] + dt * energySpeed) % 1) + 1) % 1;
      const isUvBranch = i % 3 === 0;
      const pt = isUvBranch
        ? this.uvPowerCurve.getPointAt(this.energyT[i])
        : this.pumpPowerCurve.getPointAt(this.energyT[i]);
      dummy.position.copy(pt);
      dummy.scale.setScalar(orbScale);
      dummy.updateMatrix();
      this.energyOrbs.setMatrixAt(i, dummy.matrix);
    }
    this.energyOrbs.instanceMatrix.needsUpdate = true;

    // RO Salt ion rejection animation inside cutaway
    if (this.roSaltMesh) {
      const tdsScale = Math.min(1.4, 0.6 + t.sourceTds / 1500);
      for (let i = 0; i < 32; i++) {
        const phase = (performance.now() * 0.0014 + i * 0.27) % 1;
        const xx = -0.58 + phase * 1.16;
        const r = 0.2 + (i % 3) * 0.035;
        const ang = -0.9 + ((i * 0.37) % 1.8);
        dummy.position.set(xx, Math.sin(ang) * r, Math.cos(ang) * r);
        dummy.scale.setScalar(tdsScale);
        dummy.updateMatrix();
        this.roSaltMesh.setMatrixAt(i, dummy.matrix);
      }
      this.roSaltMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. UV Lamp Intensity & Pure Water Color
    const uvRatio = Math.min(1.2, simState.stages.uv.doseMj / 45);
    this.uvLampMat.emissiveIntensity = 0.8 + uvRatio * 2.4;
    this.uvPointLight.intensity = 0.5 + uvRatio * 2.0;

    const pureColor = simState.waterPotable
      ? new THREE.Color(0x22d3ee)
      : new THREE.Color(0xf59e0b);
    this.pureWaterMat.color.copy(pureColor);

    // 7. Pipe Water Color Gradient (Stage-by-stage cleaning) & Flow Particles
    const midTeal = new THREE.Color(0x38bdf8);
    const cleanAqua = simState.waterPotable ? new THREE.Color(0x22d3ee) : new THREE.Color(0xfbbf24);

    const colorForT = (u) => {
      if (u < 0.22) return rawWaterColor; // Source -> Sensors In -> Sediment
      if (u < 0.45) return rawWaterColor.clone().lerp(midTeal, (u - 0.22) / 0.23); // Carbon -> UF
      if (u < 0.68) return midTeal; // Pump -> RO
      return midTeal.clone().lerp(cleanAqua, Math.min(1, (u - 0.68) / 0.2)); // RO -> UV -> Pure
    };

    for (const seg of this.waterCoreMeshes) {
      const c = colorForT(seg.tMid);
      seg.mat.color.copy(c);
      seg.mat.emissive.copy(c);
    }

    const flowSpeed = 0.08 * simState.flow.normalizedSpeed;
    const tempCol = new THREE.Color();
    for (let i = 0; i < this.flowParticleCount; i++) {
      this.flowT[i] = (((this.flowT[i] + dt * flowSpeed) % 1) + 1) % 1;
      const u = this.flowT[i];
      const pt = this.mainCurve.getPointAt(u);
      dummy.position.copy(pt);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.flowParticles.setMatrixAt(i, dummy.matrix);

      tempCol.copy(colorForT(u)).lerp(new THREE.Color(0xffffff), 0.35);
      this.flowParticles.setColorAt(i, tempCol);
    }
    this.flowParticles.instanceMatrix.needsUpdate = true;
    if (this.flowParticles.instanceColor) this.flowParticles.instanceColor.needsUpdate = true;

    // Brine particles
    const brineSpeed = 0.25 * simState.flow.normalizedSpeed;
    for (let i = 0; i < this.brineParticleCount; i++) {
      this.brineT[i] = (((this.brineT[i] + dt * brineSpeed) % 1) + 1) % 1;
      const pt = this.brineCurve.getPointAt(this.brineT[i]);
      dummy.position.copy(pt);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.brineParticles.setMatrixAt(i, dummy.matrix);
    }
    this.brineParticles.instanceMatrix.needsUpdate = true;

    // 7b. Data Center Cooling Tower & Recirculation Loop Animations
    if (this.coolingTowerFan) {
      this.coolingTowerFan.rotation.y += dt * 4.5;
    }
    if (this.towerMistMesh) {
      for (let i = 0; i < 24; i++) {
        const phase = (performance.now() * 0.00045 + i / 24) % 1;
        const ang = i * 1.9 + phase * 1.4;
        const r = 0.15 + phase * 0.65;
        dummy.position.set(Math.cos(ang) * r, 3.6 + phase * 1.45, Math.sin(ang) * r);
        dummy.scale.setScalar((0.5 + phase * 1.1) * (1 - phase * 0.6));
        dummy.updateMatrix();
        this.towerMistMesh.setMatrixAt(i, dummy.matrix);
      }
      this.towerMistMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.recircParticles) {
      const rSpeed = 0.14 * simState.flow.normalizedSpeed;
      for (let i = 0; i < this.recircParticleCount; i++) {
        this.recircT[i] = (((this.recircT[i] + dt * rSpeed) % 1) + 1) % 1;
        const pt = this.recircCurve.getPointAt(this.recircT[i]);
        dummy.position.copy(pt);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this.recircParticles.setMatrixAt(i, dummy.matrix);
      }
      this.recircParticles.instanceMatrix.needsUpdate = true;
    }
    if (this.blowdownParticles) {
      const bSpeed = 0.1 * simState.flow.normalizedSpeed;
      for (let i = 0; i < this.blowdownParticleCount; i++) {
        this.blowdownT[i] = (((this.blowdownT[i] + dt * bSpeed) % 1) + 1) % 1;
        const pt = this.blowdownCurve.getPointAt(this.blowdownT[i]);
        dummy.position.copy(pt);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this.blowdownParticles.setMatrixAt(i, dummy.matrix);
      }
      this.blowdownParticles.instanceMatrix.needsUpdate = true;
    }

    // 8. Refresh 3D OLED Canvas (throttle to ~10 Hz to stay super fast)
    this._oledAcc = (this._oledAcc || 0) + dt;
    if (this._oledAcc > 0.12) {
      this._oledAcc = 0;
      this._draw3DOled(simState);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
