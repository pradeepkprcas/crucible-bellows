(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const zoneBadge = document.getElementById("zoneBadge");
  const tempBadge = document.getElementById("tempBadge");
  const tempValue = document.getElementById("tempValue");
  const pressureBadge = document.getElementById("pressureBadge");
  const pressureFill = document.getElementById("pressureFill");
  const pressureValue = document.getElementById("pressureValue");
  const gravityArrow = document.getElementById("gravityArrow");
  const gravityLabel = document.getElementById("gravityLabel");
  const levelBanner = document.getElementById("levelBanner");
  const levelTag = document.getElementById("levelTag");
  const levelGoal = document.getElementById("levelGoal");
  const levelProgressFill = document.getElementById("levelProgressFill");
  const victoryOverlay = document.getElementById("victoryOverlay");
  const victoryEyebrow = document.getElementById("victoryEyebrow");
  const victorySub = document.getElementById("victorySub");
  const victoryTime = document.getElementById("victoryTime");
  const victoryActions = document.getElementById("victoryActions");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const levelReset = document.getElementById("levelReset");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const gameOverReason = document.getElementById("gameOverReason");
  const restartBtn = document.getElementById("restartBtn");
  const soundToggle = document.getElementById("soundToggle");
  const mainMenu = document.getElementById("mainMenu");
  const startGameBtn = document.getElementById("startGameBtn");
  const howToPlayBtn = document.getElementById("howToPlayBtn");
  const howToPlayPanel = document.getElementById("howToPlayPanel");
  const menuSoundToggle = document.getElementById("menuSoundToggle");
  const levelChips = Array.from(document.querySelectorAll(".level-chip"));
  let gameStarted = false;
  let selectedMenuLevel = 1;

  // Zero-dependency Web Audio API sound system
  let audioCtx = null;
  let soundEnabled = true;

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playClickSound() {
    const ctxA = ensureAudio();
    if (!ctxA) return;
    const now = ctxA.currentTime;
    const osc = ctxA.createOscillator();
    const gain = ctxA.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctxA.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function playBellowsAndFurnaceSound() {
    const ctxA = ensureAudio();
    if (!ctxA) return;
    const now = ctxA.currentTime;

    // 1. Air bellows whoosh (filtered noise)
    const bufferSize = Math.floor(ctxA.sampleRate * 0.22);
    const buffer = ctxA.createBuffer(1, bufferSize, ctxA.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctxA.createBufferSource();
    noise.buffer = buffer;
    const filter = ctxA.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.18);
    filter.Q.value = 1.4;
    const nGain = ctxA.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter).connect(nGain).connect(ctxA.destination);
    noise.start(now);

    // 2. Warm furnace ignition thump
    const osc = ctxA.createOscillator();
    const oGain = ctxA.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
    oGain.gain.setValueAtTime(0.12, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(oGain).connect(ctxA.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function playVictorySound() {
    const ctxA = ensureAudio();
    if (!ctxA) return;
    const now = ctxA.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      const start = now + i * 0.11;
      const osc = ctxA.createOscillator();
      const gain = ctxA.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
      osc.connect(gain).connect(ctxA.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  function updateSoundUI() {
    soundToggle.textContent = soundEnabled ? "🔊 ON" : "🔇 OFF";
    soundToggle.classList.toggle("muted", !soundEnabled);
    menuSoundToggle.textContent = soundEnabled ? "🔊 SOUND: ON" : "🔇 SOUND: OFF";
    menuSoundToggle.classList.toggle("muted", !soundEnabled);
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    updateSoundUI();
    if (soundEnabled) playClickSound();
  }

  soundToggle.addEventListener("click", toggleSound);
  menuSoundToggle.addEventListener("click", toggleSound);

  levelChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      playClickSound();
      selectedMenuLevel = Number(chip.dataset.level) || 1;
      levelChips.forEach((c) => c.classList.toggle("active", c === chip));
    });
  });

  howToPlayBtn.addEventListener("click", () => {
    playClickSound();
    howToPlayPanel.classList.toggle("hidden");
  });

  startGameBtn.addEventListener("click", () => {
    playClickSound();
    gameStarted = true;
    mainMenu.classList.add("hidden");
    loadLevel(selectedMenuLevel);
  });

  // Fixed logical world coordinates (16:9 single-screen layout)
  const WORLD = {
    width: 1280,
    height: 720,
    floorY: 590,
    zoneSplitX: 690, // Left: Factory Floor | Right: Furnace Area
    gravity: 1750,
  };

  // Crisp HiDPI canvas scaling to fit any screen size
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // Cooling slag crust obstacles placed around the furnace area
  const slagCrusts = [
    { x: 656, y: WORLD.floorY - 40, w: 46, h: 40, pulsePhase: 0, warned: false },
    { x: 892, y: WORLD.floorY - 46, w: 54, h: 46, pulsePhase: 1.7, warned: false },
    { x: 1094, y: WORLD.floorY - 38, w: 44, h: 38, pulsePhase: 3.2, warned: false },
  ];

  // Elevated iron catwalks / platforms (plus workbench top)
  const platforms = [
    { x: 96, y: 452, w: 280, h: 18 },
    { x: 420, y: 378, w: 210, h: 18 },
    { x: 72, y: WORLD.floorY - 68, w: 170, h: 14, isProp: true }, // Workbench top
  ];

  // Solid ground prop hitboxes (prevents unwanted overlapping)
  const solidProps = [
    { x: 369, y: WORLD.floorY - 60, w: 66, h: 60 }, // Anvil block
    { x: 520, y: WORLD.floorY - 29, w: 92, h: 29 }, // Ingot stack
  ];

  function aabbOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function triggerSlagInteraction(crust) {
    if (player.slagCooldown > 0) return;
    player.slagCooldown = 0.55;
    player.hitFlash = 1;
    // Gentle recoil away from the slag crust
    const pCx = player.x + player.w / 2;
    const cCx = crust.x + crust.w / 2;
    player.vx = (pCx < cCx ? -1 : 1) * 180;
    player.vy = -240;
    player.grounded = false;
    pointer.targetX = null;

    // Sizzle spark burst
    for (let i = 0; i < 8; i++) {
      slagDrops.push({
        x: cCx + (Math.random() - 0.5) * crust.w * 0.7,
        y: crust.y + 8,
        vx: (Math.random() - 0.5) * 170,
        vy: -(90 + Math.random() * 140),
        r: 2 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }
    heatPopups.push({
      x: cCx,
      y: crust.y - 26,
      text: "HOT SLAG!",
      color: "#ff7a45",
      life: 0,
      maxLife: 0.7,
    });
  }

  // Player state
  const player = {
    x: 240,
    y: WORLD.floorY - 76,
    w: 42,
    h: 76,
    vx: 0,
    vy: 0,
    speed: 350,
    accel: 2500,
    friction: 1900,
    jumpForce: 690,
    facing: 1,
    grounded: true,
    walkCycle: 0,
    squashX: 1,
    squashY: 1,
    hitFlash: 0,
    slagCooldown: 0,
  };

  // Rising embers inside the furnace area
  const embers = Array.from({ length: 44 }, () => createEmber(true));

  // Subtle smoke plumes above the furnace hood
  const smoke = Array.from({ length: 12 }, (_, i) => ({
    x: 920 + (i % 6) * 32,
    y: 90 + Math.random() * 240,
    r: 22 + Math.random() * 34,
    speedY: 16 + Math.random() * 22,
    drift: Math.random() * Math.PI * 2,
    alpha: 0.04 + Math.random() * 0.045,
  }));

  // Input state (keyboard + mouse/pointer)
  const keys = { left: false, right: false, jump: false, down: false };
  const pointer = {
    x: 0,
    y: 0,
    down: false,
    targetX: null,
    targetAlpha: 0,
    hoverBellows: false,
  };
  let jumpBuffer = 0;
  let coyoteTimer = 0;
  let currentZone = "factory";
  let furnaceHeat = 0.55; // Driven by pumping the air bladders
  let pressure = 0; // 0..100 overall bellows pressure level

  // Movable foundry crates/ingots that respond to gravity direction changes
  const movableObjects = [
    { x: 150, y: WORLD.floorY - 40, w: 38, h: 38, vx: 0, vy: 0, color: "#526073", accent: "#8ea4c2", label: "Fe" },
    { x: 260, y: WORLD.floorY - 36, w: 36, h: 36, vx: 0, vy: 0, color: "#6c482e", accent: "#c9965b", label: "Cu" },
    { x: 468, y: 342, w: 36, h: 36, vx: 0, vy: 0, color: "#4d596b", accent: "#94a3b8", label: "Fe" },
    { x: 550, y: WORLD.floorY - 34, w: 34, h: 34, vx: 0, vy: 0, color: "#734227", accent: "#e3a668", label: "Sn" },
  ];

  function getGravityVector() {
    switch (gravityStep) {
      case 1: return { x: -1, y: 0 }; // Left
      case 2: return { x: 0, y: -1 }; // Up
      case 3: return { x: 1, y: 0 };  // Right
      default: return { x: 0, y: 1 }; // Down
    }
  }

  // Gravity rotation system: rotates 90° clockwise after every 5th action
  const GRAVITY_ARROWS = ["↓", "←", "↑", "→"];
  let gravityStep = 0; // 0: down, 1: left, 2: up, 3: right
  let targetGravityAngle = 0;
  let visualGravityAngle = 0;
  let actionCount = 0;
  let totalActions = 0;
  let levelTime = 0;
  let gravityBanner = 0;
  let levelComplete = false;
  let gameOver = false;
  let currentLevel = 1;

  // Cross-linked furnace nodes used in Level 2 (each bellows heats its main node + a linked partner)
  const LEVEL_2_LINKS = [
    [0, 1], // FORGE <-> CRUCIBLE
    [1, 2], // CRUCIBLE <-> SLAG
    [2, 0], // SLAG <-> FORGE
  ];

  function loadLevel(lvl) {
    currentLevel = lvl;
    levelComplete = false;
    gameOver = false;
    pressure = 0;
    actionCount = 0;
    totalActions = 0;
    levelTime = 0;
    gravityStep = 0;
    targetGravityAngle = 0;
    visualGravityAngle = 0;
    gravityArrow.textContent = GRAVITY_ARROWS[0];
    gravityLabel.textContent = "0/5";
    levelBanner.classList.remove("complete");
    levelProgressFill.style.width = "0%";
    victoryOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");

    if (lvl === 1) {
      furnaces[0].temp = 520;
      furnaces[1].temp = 610;
      furnaces[2].temp = 480;
      slagCrusts.length = 0;
      slagCrusts.push(
        { x: 656, y: WORLD.floorY - 40, w: 46, h: 40, pulsePhase: 0, warned: false },
        { x: 892, y: WORLD.floorY - 46, w: 54, h: 46, pulsePhase: 1.7, warned: false },
        { x: 1094, y: WORLD.floorY - 38, w: 44, h: 38, pulsePhase: 3.2, warned: false }
      );
      levelTag.textContent = "LEVEL 1";
      levelGoal.textContent = "Heat all 3 linked furnaces to the green zone (0/3)";
    } else {
      furnaces[0].temp = 420;
      furnaces[1].temp = 500;
      furnaces[2].temp = 390;
      slagCrusts.length = 0;
      slagCrusts.push(
        { x: 632, y: WORLD.floorY - 44, w: 46, h: 44, pulsePhase: 0.2, warned: false },
        { x: 874, y: WORLD.floorY - 50, w: 52, h: 50, pulsePhase: 1.4, warned: false },
        { x: 1084, y: WORLD.floorY - 46, w: 48, h: 46, pulsePhase: 2.6, warned: false },
        { x: 1206, y: WORLD.floorY - 42, w: 42, h: 42, pulsePhase: 3.8, warned: false }
      );
      levelTag.textContent = "LEVEL 2";
      levelGoal.textContent = "Cross-linked nodes! Balance all 3 furnaces in the green zone (0/3)";
    }
  }

  levelReset.addEventListener("click", () => {
    playClickSound();
    loadLevel(currentLevel);
  });
  nextLevelBtn.addEventListener("click", () => {
    playClickSound();
    loadLevel(currentLevel === 1 ? 2 : 1);
  });
  restartBtn.addEventListener("click", () => {
    playClickSound();
    loadLevel(currentLevel);
  });

  // Multiple furnace objects, each with its own temperature system (320°C - 1200°C)
  const furnaces = [
    {
      id: "F1",
      label: "FORGE",
      cx: 815,
      width: 144,
      height: 225,
      archR: 48,
      temp: 520,
      minTemp: 320,
      maxTemp: 1200,
    },
    {
      id: "F2",
      label: "CRUCIBLE",
      cx: 1005,
      width: 240,
      height: 315,
      archR: 78,
      temp: 740,
      minTemp: 320,
      maxTemp: 1200,
    },
    {
      id: "F3",
      label: "SLAG",
      cx: 1175,
      width: 132,
      height: 205,
      archR: 42,
      temp: 480,
      minTemp: 320,
      maxTemp: 1200,
    },
  ];

  // Interactive air bladder objects connected to specific furnaces
  const bladders = [
    {
      id: "A",
      label: "FORGE",
      furnaceIndex: 0,
      x: 702,
      y: WORLD.floorY - 66,
      w: 88,
      h: 66,
      nozzleX: 790,
      nozzleY: WORLD.floorY - 44,
      targetX: 815,
      targetY: WORLD.floorY - 44,
      phase: 0,
      inflation: 0.72,
      pump: 0,
      pulse: 0,
      hovered: false,
      nearPlayer: false,
    },
    {
      id: "B",
      label: "CRUCIBLE",
      furnaceIndex: 1,
      x: 718,
      y: WORLD.floorY - 216,
      w: 94,
      h: 58,
      nozzleX: 812,
      nozzleY: WORLD.floorY - 186,
      targetX: 928,
      targetY: WORLD.floorY - 160,
      phase: 1.8,
      inflation: 0.65,
      pump: 0,
      pulse: 0,
      hovered: false,
      nearPlayer: false,
    },
    {
      id: "C",
      label: "SLAG",
      furnaceIndex: 2,
      x: 1138,
      y: WORLD.floorY - 208,
      w: 88,
      h: 56,
      nozzleX: 1138,
      nozzleY: WORLD.floorY - 178,
      targetX: 1175,
      targetY: WORLD.floorY - 148,
      phase: 3.1,
      inflation: 0.7,
      pump: 0,
      pulse: 0,
      hovered: false,
      nearPlayer: false,
    },
  ];

  // Molten slag droplets, air puffs, and floating heat feedback popups
  const slagDrops = [];
  const airPuffs = [];
  const heatPopups = [];

  const SAFE_TEMP_MIN = 650;
  const SAFE_TEMP_MAX = 1050;

  function toWorldCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD.width,
      y: ((clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  function findBladderAt(wx, wy) {
    for (const b of bladders) {
      if (wx >= b.x - 10 && wx <= b.x + b.w + 10 && wy >= b.y - 14 && wy <= b.y + b.h + 6) {
        return b;
      }
    }
    return null;
  }

  function pumpBladder(b) {
    playBellowsAndFurnaceSound();
    b.pump = 1;
    b.inflation = 0.25;
    b.pulse = 0.01;
    furnaceHeat = Math.min(1, furnaceHeat + 0.14);
    pressure = Math.min(100, pressure + 14);

    // Count action and rotate gravity 90° clockwise after every 5th action
    actionCount += 1;
    totalActions += 1;
    if (actionCount >= 5) {
      actionCount = 0;
      gravityStep = (gravityStep + 1) % 4;
      targetGravityAngle += Math.PI / 2;
      gravityBanner = 1.4;
      gravityArrow.textContent = GRAVITY_ARROWS[gravityStep];
    }
    gravityLabel.textContent = `${actionCount}/5`;

    // Heat up the connected furnace directly; in Level 2 also transfer heat to its cross-linked node
    const targetFurnace = furnaces[b.furnaceIndex];
    const mainBoost = currentLevel === 2 ? 135 : 165;
    if (targetFurnace) {
      const prevTemp = targetFurnace.temp;
      targetFurnace.temp = Math.min(targetFurnace.maxTemp, targetFurnace.temp + mainBoost);
      targetFurnace.flash = 1;
      const gained = Math.round(targetFurnace.temp - prevTemp);
      heatPopups.push({
        x: targetFurnace.cx,
        y: WORLD.floorY - targetFurnace.height - 34,
        text: gained > 0 ? `+${gained}°C` : "MAX",
        color: targetFurnace.temp > SAFE_TEMP_MAX ? "#ff6b6b" : "#ffe066",
        life: 0,
        maxLife: 0.95,
      });
    }
    if (currentLevel === 2) {
      const pair = LEVEL_2_LINKS.find(([a]) => a === b.furnaceIndex);
      if (pair) {
        const linked = furnaces[pair[1]];
        linked.temp = Math.min(linked.maxTemp, linked.temp + 85);
        linked.flash = 0.7;
        heatPopups.push({
          x: linked.cx,
          y: WORLD.floorY - linked.height - 34,
          text: "+85°C",
          color: "#ffb15e",
          life: 0,
          maxLife: 0.85,
        });
      }
    } else {
      for (let i = 0; i < furnaces.length; i++) {
        if (i !== b.furnaceIndex) {
          furnaces[i].temp = Math.min(furnaces[i].maxTemp, furnaces[i].temp + 22);
        }
      }
    }

    // Spawn air puff at nozzle
    const dir = b.targetX >= b.nozzleX ? 1 : -1;
    for (let i = 0; i < 6; i++) {
      airPuffs.push({
        x: b.nozzleX,
        y: b.nozzleY + (Math.random() - 0.5) * 10,
        vx: dir * (70 + Math.random() * 90),
        vy: (Math.random() - 0.5) * 28,
        r: 4 + Math.random() * 6,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
      });
    }

    // Spawn molten slag droplets from the heated furnace mouth
    const spawnCx = targetFurnace ? targetFurnace.cx : 1005;
    for (let i = 0; i < 9; i++) {
      slagDrops.push({
        x: spawnCx + (Math.random() - 0.5) * 68,
        y: WORLD.floorY - 40,
        vx: (Math.random() - 0.5) * 190,
        vy: -(160 + Math.random() * 210),
        r: 2.5 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.65,
      });
    }

    // Burst of rising embers
    for (let i = 0; i < 10; i++) {
      const e = createEmber(false);
      e.vy *= 1.45;
      e.vx += (Math.random() - 0.5) * 90;
      e.life = 0;
      embers.push(e);
    }
    if (embers.length > 96) {
      embers.splice(0, embers.length - 96);
    }
  }

  function createEmber(randomY = false) {
    return {
      x: 880 + Math.random() * 250,
      y: randomY ? 180 + Math.random() * 370 : 500 + Math.random() * 32,
      vx: (Math.random() - 0.5) * 44,
      vy: -(48 + Math.random() * 105),
      size: 1.5 + Math.random() * 3,
      life: Math.random(),
      maxLife: 1.1 + Math.random() * 2.0,
    };
  }

  function handleKey(e, isDown) {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") {
      keys.left = isDown;
    } else if (code === "ArrowRight" || code === "KeyD") {
      keys.right = isDown;
    } else if (code === "ArrowDown" || code === "KeyS") {
      keys.down = isDown;
    } else if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      if (isDown && !keys.jump) jumpBuffer = 0.12;
      keys.jump = isDown;
      e.preventDefault();
    } else if (isDown && (code === "KeyE" || code === "KeyF")) {
      const near = bladders.find((b) => b.nearPlayer);
      if (near) pumpBladder(near);
    }
  }

  window.addEventListener("keydown", (e) => handleKey(e, true));
  window.addEventListener("keyup", (e) => handleKey(e, false));

  // Mouse / touch pointer interaction
  canvas.addEventListener("pointermove", (e) => {
    const p = toWorldCoords(e.clientX, e.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    const hit = findBladderAt(p.x, p.y);
    for (const b of bladders) b.hovered = b === hit;
    pointer.hoverBellows = Boolean(hit);
    canvas.style.cursor = hit ? "pointer" : "crosshair";
    if (pointer.down && !hit) {
      pointer.targetX = Math.max(48, Math.min(WORLD.width - 48, p.x));
      pointer.targetAlpha = 1;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    const p = toWorldCoords(e.clientX, e.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    const hit = findBladderAt(p.x, p.y);
    for (const b of bladders) b.hovered = b === hit;
    pointer.hoverBellows = Boolean(hit);

    if (hit) {
      pumpBladder(hit);
      return;
    }

    pointer.targetX = Math.max(48, Math.min(WORLD.width - 48, p.x));
    pointer.targetAlpha = 1;

    // Clicking noticeably above the player triggers a jump
    if (p.y < player.y - 18) {
      jumpBuffer = 0.14;
    }
  });

  window.addEventListener("pointerup", () => {
    pointer.down = false;
  });

  canvas.addEventListener("dblclick", () => {
    jumpBuffer = 0.14;
  });

  function update(dt, time) {
    // Smoothly interpolate visual gravity rotation angle
    visualGravityAngle += (targetGravityAngle - visualGravityAngle) * Math.min(1, dt * 6.5);
    gravityBanner = Math.max(0, gravityBanner - dt);

    // Active cooling slag crusts (in Level 2, crusts emit periodic cooling pulses)
    if (currentLevel === 2) {
      for (const c of slagCrusts) {
        c.activePulse = 0.5 + 0.5 * Math.sin(time * 2.8 + c.pulsePhase);
      }
    }

    // Cooling curve (paused once level is complete so victory state stays clean)
    const baseCool = currentLevel === 2 ? 19 : 10;
    const coolMult = currentLevel === 2 ? 0.042 : 0.025;
    for (let i = 0; i < furnaces.length; i++) {
      const f = furnaces[i];
      if (gameStarted && !levelComplete && !gameOver) {
        const aboveMin = f.temp - f.minTemp;
        let coolRate = baseCool + aboveMin * coolMult;

        // In Level 2, nearby active cooling slag crusts draw extra heat away
        if (currentLevel === 2) {
          for (const c of slagCrusts) {
            const dist = Math.abs(c.x + c.w / 2 - f.cx);
            if (dist < 140) {
              coolRate += (c.activePulse || 0.5) * 4.5;
            }
          }
          // Gravity draft: the furnace aligned with current gravity stays insulated longer
          const favored = (gravityStep === 1 && i === 0) || (gravityStep === 2 && i === 1) || (gravityStep === 3 && i === 2);
          if (favored) coolRate *= 0.65;
        }

        f.temp = Math.max(f.minTemp, f.temp - dt * coolRate);
      }
      f.flash = Math.max(0, (f.flash || 0) - dt * 3.0);
    }

    // Track current level objective & game-over detection (furnace too cold)
    if (gameStarted && !levelComplete && !gameOver) {
      const frozen = furnaces.find((f) => f.temp <= f.minTemp);
      if (frozen) {
        gameOver = true;
        gameOverReason.textContent = `${frozen.label} cooled down to ${frozen.minTemp}°C!`;
        gameOverOverlay.classList.remove("hidden");
      } else {
        levelTime += dt;
        const inSafeCount = furnaces.filter(
          (f) => f.temp >= SAFE_TEMP_MIN && f.temp <= SAFE_TEMP_MAX
        ).length;
        const pctDone = Math.round((inSafeCount / furnaces.length) * 100);
        levelProgressFill.style.width = `${pctDone}%`;

        if (inSafeCount === furnaces.length) {
          levelComplete = true;
          levelBanner.classList.add("complete");
          levelTag.textContent = `LEVEL ${currentLevel} COMPLETE`;
          levelGoal.textContent = "All 3 linked furnaces heated into the safe zone!";
          victoryEyebrow.textContent = `LEVEL ${currentLevel} COMPLETE`;
          victorySub.textContent =
            currentLevel === 1
              ? "Ready for cross-linked furnace nodes and extra slag crusts?"
              : "Mastered the cross-linked foundry puzzle!";
          nextLevelBtn.textContent = currentLevel === 1 ? "NEXT LEVEL" : "LEVEL 1";
          victoryTime.textContent = `${levelTime.toFixed(1)}s`;
          victoryActions.textContent = `${totalActions}`;
          victoryOverlay.classList.remove("hidden");
          playVictorySound();
        } else {
          levelGoal.textContent =
            currentLevel === 1
              ? `Heat all 3 linked furnaces to the green zone (${inSafeCount}/3)`
              : `Cross-linked nodes! Balance all 3 furnaces in the green zone (${inSafeCount}/3)`;
        }
      }
    }

    // Floating heat popups
    for (let i = heatPopups.length - 1; i >= 0; i--) {
      const hp = heatPopups[i];
      hp.life += dt;
      hp.y -= dt * 36;
      if (hp.life >= hp.maxLife) heatPopups.splice(i, 1);
    }

    // Cool furnace slowly toward baseline
    furnaceHeat = Math.max(0.32, furnaceHeat - dt * 0.045);

    // Slowly bleed pressure and update HUD (temperature + pressure)
    pressure = Math.max(0, pressure - dt * 6.5);
    const pct = Math.round(pressure);
    pressureFill.style.width = `${pct}%`;
    pressureValue.textContent = `${pct}%`;
    pressureBadge.classList.toggle("high", pct >= 75);

    const avgTemp = Math.round(
      furnaces.reduce((sum, f) => sum + f.temp, 0) / furnaces.length
    );
    tempValue.textContent = `${avgTemp}°C`;
    tempBadge.classList.toggle("safe", avgTemp >= SAFE_TEMP_MIN && avgTemp <= SAFE_TEMP_MAX);
    tempBadge.classList.toggle("hot", avgTemp > SAFE_TEMP_MAX);
    tempBadge.classList.toggle("cold", avgTemp <= 420);

    // Update air bladders & slag bellows mechanisms
    const playerCx = player.x + player.w / 2;
    const playerCy = player.y + player.h / 2;
    for (const b of bladders) {
      b.pump = Math.max(0, b.pump - dt * 2.4);
      b.inflation = Math.min(1, b.inflation + dt * 0.55);
      if (b.pulse > 0) {
        b.pulse += dt * 1.9;
        if (b.pulse >= 1) b.pulse = 0;
      }
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      b.nearPlayer = Math.hypot(playerCx - bx, playerCy - by) < 115;
    }

    // Update air puff particles
    for (let i = airPuffs.length - 1; i >= 0; i--) {
      const p = airPuffs[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 14;
      if (p.life >= p.maxLife) airPuffs.splice(i, 1);
    }

    // Update molten slag droplets (responds to current gravity vector)
    const gVec = getGravityVector();
    for (let i = slagDrops.length - 1; i >= 0; i--) {
      const d = slagDrops[i];
      d.life += dt;
      d.vx += gVec.x * 680 * dt;
      d.vy += gVec.y * 680 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > WORLD.floorY) {
        d.y = WORLD.floorY;
        d.vy *= -0.35;
        d.vx *= 0.6;
      }
      if (d.life >= d.maxLife) slagDrops.splice(i, 1);
    }

    // Update movable foundry objects under current gravity direction
    for (const obj of movableObjects) {
      obj.vx += gVec.x * 1100 * dt;
      obj.vy += gVec.y * 1100 * dt;

      // Simple damping for stable settling
      obj.vx *= Math.pow(0.92, dt * 60);
      obj.vy *= Math.pow(0.92, dt * 60);

      obj.x += obj.vx * dt;
      obj.y += obj.vy * dt;

      // Clamp cleanly inside room boundaries
      const minX = 28;
      const maxX = WORLD.width - 28 - obj.w;
      const minY = 84;
      const maxY = WORLD.floorY - obj.h;

      if (obj.x < minX) {
        obj.x = minX;
        obj.vx = 0;
      } else if (obj.x > maxX) {
        obj.x = maxX;
        obj.vx = 0;
      }

      if (obj.y < minY) {
        obj.y = minY;
        obj.vy = 0;
      } else if (obj.y > maxY) {
        obj.y = maxY;
        obj.vy = 0;
      }
    }

    // Horizontal movement (keyboard overrides mouse target)
    let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir !== 0) {
      pointer.targetX = null;
    } else if (pointer.targetX !== null) {
      const center = player.x + player.w / 2;
      const diff = pointer.targetX - center;
      if (Math.abs(diff) > 10) {
        dir = Math.sign(diff);
      } else {
        pointer.targetX = null;
      }
    }

    if (dir !== 0) {
      player.vx += dir * player.accel * dt;
      player.vx = Math.max(-player.speed, Math.min(player.speed, player.vx));
      player.facing = dir;
    } else {
      const decel = player.friction * dt;
      if (Math.abs(player.vx) <= decel) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * decel;
    }

    // Fade mouse target marker
    if (pointer.targetX === null) {
      pointer.targetAlpha = Math.max(0, pointer.targetAlpha - dt * 2.5);
    }

    // Coyote time & jump buffer for responsive jumping
    if (player.grounded) {
      coyoteTimer = 0.1;
    } else {
      coyoteTimer = Math.max(0, coyoteTimer - dt);
    }
    if (jumpBuffer > 0) jumpBuffer -= dt;
    if (jumpBuffer > 0 && coyoteTimer > 0) {
      player.vy = -player.jumpForce;
      player.grounded = false;
      jumpBuffer = 0;
      coyoteTimer = 0;
      player.squashX = 0.84;
      player.squashY = 1.18;
    }

    // Gravity & fast-fall (S / Down)
    const prevBottom = player.y + player.h;
    const gravityMult = keys.down && !player.grounded ? 1.55 : 1;
    player.vy += WORLD.gravity * gravityMult * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Keep player strictly inside the game area
    if (player.x < 28) {
      player.x = 28;
      player.vx = 0;
    } else if (player.x + player.w > WORLD.width - 28) {
      player.x = WORLD.width - 28 - player.w;
      player.vx = 0;
    }
    if (player.y < 84) {
      player.y = 84;
      if (player.vy < 0) player.vy = 0;
    }

    // Cool player slag-contact timers
    player.hitFlash = Math.max(0, player.hitFlash - dt * 3.5);
    player.slagCooldown = Math.max(0, player.slagCooldown - dt);

    // One-way platform collisions
    const wasGrounded = player.grounded;
    player.grounded = false;
    const bottom = player.y + player.h;

    if (player.vy >= 0) {
      for (const p of platforms) {
        const withinX = player.x + player.w > p.x + 6 && player.x < p.x + p.w - 6;
        if (withinX && prevBottom <= p.y + 8 && bottom >= p.y) {
          player.y = p.y - player.h;
          player.vy = 0;
          player.grounded = true;
          break;
        }
      }
    }

    // Solid ground props (minimum-translation-axis separation for smooth sliding)
    for (const box of solidProps) {
      if (!aabbOverlap(player, box)) continue;
      if (prevBottom <= box.y + 10 && player.vy >= 0) {
        player.y = box.y - player.h;
        player.vy = 0;
        player.grounded = true;
      } else {
        const overlapLeft = player.x + player.w - box.x;
        const overlapRight = box.x + box.w - player.x;
        if (overlapLeft < overlapRight) {
          player.x = box.x - player.w;
        } else {
          player.x = box.x + box.w;
        }
        player.vx = 0;
      }
    }

    // Slag crust obstacle collisions + heat interaction
    for (const c of slagCrusts) {
      const playerCxNow = player.x + player.w / 2;
      const crustCx = c.x + c.w / 2;
      c.warned = Math.abs(playerCxNow - crustCx) < 95 && Math.abs(player.y + player.h - WORLD.floorY) < 90;

      const hitbox = { x: c.x + 3, y: c.y + 4, w: c.w - 6, h: c.h - 4 };
      if (!aabbOverlap(player, hitbox)) continue;

      if (prevBottom <= hitbox.y + 10 && player.vy >= 0) {
        player.y = hitbox.y - player.h;
        player.vy = 0;
        player.grounded = true;
      } else {
        const overlapLeft = player.x + player.w - hitbox.x;
        const overlapRight = hitbox.x + hitbox.w - player.x;
        if (overlapLeft < overlapRight) {
          player.x = hitbox.x - player.w;
        } else {
          player.x = hitbox.x + hitbox.w;
        }
        player.vx = 0;
        pointer.targetX = null;
      }
      triggerSlagInteraction(c);
    }

    // Main floor collision
    if (player.y + player.h >= WORLD.floorY) {
      player.y = WORLD.floorY - player.h;
      player.vy = 0;
      player.grounded = true;
    }

    // Landing squash
    if (!wasGrounded && player.grounded) {
      player.squashX = 1.18;
      player.squashY = 0.82;
    }

    // Smooth squash/stretch recovery
    player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

    // Walk cycle
    if (player.grounded && Math.abs(player.vx) > 20) {
      player.walkCycle += dt * (Math.abs(player.vx) / 38);
    } else {
      player.walkCycle = 0;
    }

    // Zone indicator
    const playerCenter = player.x + player.w / 2;
    const nextZone = playerCenter >= WORLD.zoneSplitX ? "furnace" : "factory";
    if (nextZone !== currentZone) {
      currentZone = nextZone;
      zoneBadge.textContent = nextZone === "furnace" ? "FURNACE AREA" : "FACTORY FLOOR";
      zoneBadge.classList.toggle("furnace", nextZone === "furnace");
    }

    // Embers
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.life += dt;
      e.x += (e.vx + Math.sin(time * 2.4 + i) * 16) * dt;
      e.y += e.vy * dt;
      if (e.life >= e.maxLife || e.y < 0) {
        embers[i] = createEmber(false);
        embers[i].life = 0;
      }
    }

    // Smoke
    for (const s of smoke) {
      s.y -= s.speedY * dt;
      s.x += Math.sin(time * 0.7 + s.drift) * 9 * dt;
      if (s.y + s.r < 0) {
        s.y = 320 + Math.random() * 60;
        s.x = 930 + Math.random() * 140;
      }
    }
  }

  function drawScene(time) {
    // 1. Split atmospheric walls: cool steel Factory Floor (left) | warm brick Furnace Area (right)
    const factoryWall = ctx.createLinearGradient(0, 0, 0, WORLD.floorY);
    factoryWall.addColorStop(0, "#151922");
    factoryWall.addColorStop(1, "#222936");
    ctx.fillStyle = factoryWall;
    ctx.fillRect(0, 0, WORLD.zoneSplitX, WORLD.floorY);

    const furnaceWall = ctx.createLinearGradient(0, 0, 0, WORLD.floorY);
    furnaceWall.addColorStop(0, "#1b1210");
    furnaceWall.addColorStop(0.6, "#2c1914");
    furnaceWall.addColorStop(1, "#3b1d14");
    ctx.fillStyle = furnaceWall;
    ctx.fillRect(WORLD.zoneSplitX, 0, WORLD.width - WORLD.zoneSplitX, WORLD.floorY);

    // Subtle steel wall panels on Factory Floor
    ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
    ctx.lineWidth = 2;
    for (let x = 0; x < WORLD.zoneSplitX; x += 115) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD.floorY);
      ctx.stroke();
    }
    for (let y = 120; y < WORLD.floorY; y += 118) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.zoneSplitX, y);
      ctx.stroke();
    }

    // Subtle industrial windows on Factory Floor
    drawWindow(118, 128, 165, 132);
    drawWindow(385, 128, 165, 132);

    // Subtle brickwork on Furnace Area
    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
    ctx.lineWidth = 2;
    const brickH = 34;
    const brickW = 74;
    for (let y = 0; y < WORLD.floorY; y += brickH) {
      ctx.beginPath();
      ctx.moveTo(WORLD.zoneSplitX, y);
      ctx.lineTo(WORLD.width, y);
      ctx.stroke();
      const offset = (Math.floor(y / brickH) % 2) * (brickW / 2);
      for (let x = WORLD.zoneSplitX + offset; x < WORLD.width; x += brickW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + brickH);
        ctx.stroke();
      }
    }

    // Warm furnace ambient glow spilling across the right half
    const pulse = 0.94 + Math.sin(time * 3.1) * 0.04 + Math.sin(time * 7.2) * 0.02;
    const glow = ctx.createRadialGradient(1005, 445, 30, 1005, 420, 440 * pulse);
    glow.addColorStop(0, "rgba(255, 140, 38, 0.42)");
    glow.addColorStop(0.45, "rgba(224, 78, 22, 0.16)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Overhead beam
    ctx.fillStyle = "#181a20";
    ctx.fillRect(0, 58, WORLD.width, 26);
    ctx.fillStyle = "#2b303c";
    ctx.fillRect(0, 58, WORLD.width, 4);
    ctx.fillRect(0, 80, WORLD.width, 4);

    // Zone divider arch pillar
    drawPillar(WORLD.zoneSplitX - 18, 36);
    drawPillar(0, 26);
    drawPillar(WORLD.width - 26, 26);

    // Clean zone wall signage
    drawSign(118, 292, "FACTORY FLOOR", "#68b5e8");
    drawSign(760, 292, "FURNACE AREA", "#ff9e4a");

    // Hanging overhead crane hook in factory floor
    drawChain(525, 84, 150);

    // Smoke plumes behind furnace rim
    for (const s of smoke) {
      ctx.fillStyle = `rgba(42, 32, 28, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Factory floor props
    drawWorkbench(72, WORLD.floorY);
    drawAnvil(355, WORLD.floorY);
    drawIngotStack(520, WORLD.floorY);

    // In Level 2, draw subtle dashed cross-link conduits between connected furnace nodes
    if (currentLevel === 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 168, 76, 0.5)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      for (const [a, b] of LEVEL_2_LINKS) {
        const fa = furnaces[a];
        const fb = furnaces[b];
        ctx.beginPath();
        ctx.moveTo(fa.cx, WORLD.floorY - fa.height + 16);
        ctx.lineTo(fb.cx, WORLD.floorY - fb.height + 16);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Furnace area props: multiple furnaces first, then air bladder / slag bellows mechanisms
    for (const f of furnaces) {
      drawFurnaceObject(f, WORLD.floorY, time);
    }
    for (const b of bladders) {
      drawAirBladder(b, time);
    }

    // Cooling slag crust obstacles around the furnace floor
    for (const c of slagCrusts) {
      drawSlagCrust(c, time);
    }

    // Elevated iron catwalks on the Factory Floor
    for (const p of platforms) {
      if (p.isProp) continue;
      ctx.fillStyle = "#1d222b";
      ctx.fillRect(p.x + 18, p.y + p.h, 10, WORLD.floorY - (p.y + p.h));
      ctx.fillRect(p.x + p.w - 28, p.y + p.h, 10, WORLD.floorY - (p.y + p.h));

      ctx.fillStyle = "#36404f";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#62738c";
      ctx.fillRect(p.x, p.y, p.w, 4);
      ctx.fillStyle = "#1a1f28";
      ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);

      ctx.fillStyle = "#8ca2bf";
      for (let rx = p.x + 14; rx < p.x + p.w - 10; rx += 28) {
        ctx.beginPath();
        ctx.arc(rx, p.y + 9, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Floors (cool concrete/steel left, dark brick/heat-shielded right)
    const factoryFloor = ctx.createLinearGradient(0, WORLD.floorY, 0, WORLD.height);
    factoryFloor.addColorStop(0, "#2f3744");
    factoryFloor.addColorStop(0.22, "#20252e");
    factoryFloor.addColorStop(1, "#12151a");
    ctx.fillStyle = factoryFloor;
    ctx.fillRect(0, WORLD.floorY, WORLD.zoneSplitX, WORLD.height - WORLD.floorY);

    const furnaceFloor = ctx.createLinearGradient(0, WORLD.floorY, 0, WORLD.height);
    furnaceFloor.addColorStop(0, "#402820");
    furnaceFloor.addColorStop(0.22, "#271915");
    furnaceFloor.addColorStop(1, "#120c0b");
    ctx.fillStyle = furnaceFloor;
    ctx.fillRect(WORLD.zoneSplitX, WORLD.floorY, WORLD.width - WORLD.zoneSplitX, WORLD.height - WORLD.floorY);

    // Molten reflection on furnace floor
    const refl = ctx.createRadialGradient(1005, WORLD.floorY + 14, 18, 1005, WORLD.floorY + 26, 260 * pulse);
    refl.addColorStop(0, "rgba(255, 128, 36, 0.34)");
    refl.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = refl;
    ctx.fillRect(WORLD.zoneSplitX, WORLD.floorY, WORLD.width - WORLD.zoneSplitX, WORLD.height - WORLD.floorY);

    // Floor edge highlights
    ctx.fillStyle = "#5a687e";
    ctx.fillRect(0, WORLD.floorY, WORLD.zoneSplitX, 3);
    ctx.fillStyle = "#8a5136";
    ctx.fillRect(WORLD.zoneSplitX, WORLD.floorY, WORLD.width - WORLD.zoneSplitX, 3);

    // Hazard stripe divider line on the floor
    ctx.save();
    ctx.beginPath();
    ctx.rect(WORLD.zoneSplitX - 18, WORLD.floorY, 36, 24);
    ctx.clip();
    ctx.fillStyle = "#d99b26";
    ctx.fillRect(WORLD.zoneSplitX - 18, WORLD.floorY, 36, 24);
    ctx.fillStyle = "#18181b";
    for (let sx = WORLD.zoneSplitX - 36; sx < WORLD.zoneSplitX + 42; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, WORLD.floorY);
      ctx.lineTo(sx + 8, WORLD.floorY);
      ctx.lineTo(sx - 4, WORLD.floorY + 24);
      ctx.lineTo(sx - 12, WORLD.floorY + 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSlagCrust(c, time) {
    const pulse = 0.55 + Math.sin(time * 4.2 + c.pulsePhase) * 0.45;
    const cx = c.x + c.w / 2;

    // Active cooling shimmer ring in Level 2
    if (currentLevel === 2) {
      const ap = c.activePulse || 0;
      ctx.save();
      ctx.strokeStyle = `rgba(104, 181, 232, ${0.22 + ap * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, c.y + c.h * 0.65, c.w * 0.65 + ap * 18, Math.PI, 0, false);
      ctx.stroke();
      ctx.restore();
    }

    // Ground heat glow underneath crust
    const g = ctx.createRadialGradient(cx, c.y + c.h, 4, cx, c.y + c.h - 6, c.w * 0.95);
    g.addColorStop(0, `rgba(255, 92, 24, ${0.28 + pulse * 0.2})`);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(c.x - 24, c.y - 16, c.w + 48, c.h + 26);

    // Jagged dark cooled basalt crust silhouette
    ctx.fillStyle = "#1e191a";
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + c.h);
    ctx.lineTo(c.x + c.w * 0.14, c.y + c.h * 0.36);
    ctx.lineTo(c.x + c.w * 0.34, c.y + c.h * 0.08);
    ctx.lineTo(c.x + c.w * 0.58, c.y + c.h * 0.26);
    ctx.lineTo(c.x + c.w * 0.78, c.y);
    ctx.lineTo(c.x + c.w * 0.94, c.y + c.h * 0.42);
    ctx.lineTo(c.x + c.w, c.y + c.h);
    ctx.closePath();
    ctx.fill();

    // Subtle rocky highlight edge
    ctx.strokeStyle = c.warned ? `rgba(255, 160, 64, ${0.65 + pulse * 0.35})` : "#403231";
    ctx.lineWidth = c.warned ? 2.2 : 1.5;
    ctx.stroke();

    // Glowing molten fissure cracks inside the crust
    ctx.strokeStyle = `rgba(255, ${100 + Math.round(pulse * 85)}, 28, ${0.65 + pulse * 0.35})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(c.x + c.w * 0.22, c.y + c.h - 4);
    ctx.lineTo(c.x + c.w * 0.38, c.y + c.h * 0.52);
    ctx.lineTo(c.x + c.w * 0.34, c.y + c.h * 0.22);
    ctx.moveTo(c.x + c.w * 0.58, c.y + c.h - 4);
    ctx.lineTo(c.x + c.w * 0.68, c.y + c.h * 0.46);
    ctx.lineTo(c.x + c.w * 0.77, c.y + c.h * 0.14);
    ctx.stroke();

    // Warning triangle marker when player approaches or faint beacon pulse
    const wy = c.y - 16 - Math.sin(time * 5 + c.pulsePhase) * 2.5;
    const wAlpha = c.warned ? 0.95 : 0.4 + pulse * 0.35;
    ctx.save();
    ctx.globalAlpha = wAlpha;
    ctx.fillStyle = c.warned ? "#ff5c38" : "#ffb020";
    ctx.beginPath();
    ctx.moveTo(cx, wy - 9);
    ctx.lineTo(cx + 8, wy + 5);
    ctx.lineTo(cx - 8, wy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#161211";
    ctx.font = "900 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", cx, wy + 3);
    ctx.restore();
  }

  function drawWindow(x, y, w, h) {
    const sky = ctx.createLinearGradient(x, y, x, y + h);
    sky.addColorStop(0, "#1d2d44");
    sky.addColorStop(1, "#334e6f");
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = "#181d26";
    ctx.lineWidth = 6;
    ctx.strokeRect(x, y, w, h);

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
  }

  function drawSign(x, y, label, accent) {
    ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
    const textW = ctx.measureText(label).width;
    const padX = 12;
    const w = textW + padX * 2;
    ctx.fillStyle = "rgba(12, 14, 18, 0.72)";
    roundRect(x, y, w, 26, 6);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 25);
    ctx.fillStyle = accent;
    ctx.fillText(label, x + padX, y + 17);
  }

  function drawPillar(x, w) {
    ctx.fillStyle = "#181b21";
    ctx.fillRect(x, 0, w, WORLD.floorY);
    ctx.fillStyle = "#292f3b";
    ctx.fillRect(x + 4, 0, Math.max(4, w * 0.2), WORLD.floorY);
    ctx.fillStyle = "#485163";
    for (let y = 36; y < WORLD.floorY - 20; y += 64) {
      ctx.beginPath();
      ctx.arc(x + w / 2, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawChain(x, startY, length) {
    ctx.strokeStyle = "#485163";
    ctx.lineWidth = 3;
    for (let y = startY; y < startY + length; y += 16) {
      ctx.beginPath();
      ctx.ellipse(x, y, 4.5, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, startY + length + 8, 7, 0.2, Math.PI * 1.1);
    ctx.stroke();
  }

  function drawWorkbench(x, floorY) {
    ctx.fillStyle = "#252b35";
    ctx.fillRect(x + 10, floorY - 58, 12, 58);
    ctx.fillRect(x + 148, floorY - 58, 12, 58);
    ctx.fillStyle = "#6c482e";
    roundRect(x, floorY - 68, 170, 14, 4);
    ctx.fillStyle = "#8f6140";
    ctx.fillRect(x + 4, floorY - 66, 162, 4);
    // Blueprint / tool silhouette
    ctx.fillStyle = "#5ba4d6";
    ctx.fillRect(x + 22, floorY - 73, 46, 5);
    ctx.fillStyle = "#8d99ae";
    ctx.fillRect(x + 105, floorY - 76, 36, 8);
  }

  function drawAnvil(x, floorY) {
    // Timber block base
    ctx.fillStyle = "#4a3324";
    ctx.fillRect(x + 14, floorY - 38, 66, 38);
    ctx.fillStyle = "#634532";
    ctx.fillRect(x + 18, floorY - 38, 18, 38);
    // Iron anvil body
    ctx.fillStyle = "#3f4654";
    ctx.fillRect(x + 22, floorY - 60, 50, 22);
    ctx.fillStyle = "#596375";
    ctx.beginPath();
    ctx.moveTo(x - 4, floorY - 70);
    ctx.lineTo(x + 92, floorY - 70);
    ctx.lineTo(x + 82, floorY - 54);
    ctx.lineTo(x + 16, floorY - 54);
    ctx.closePath();
    ctx.fill();
  }

  function drawIngotStack(x, floorY) {
    const drawIngot = (ix, iy) => {
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.moveTo(ix + 5, iy - 14);
      ctx.lineTo(ix + 39, iy - 14);
      ctx.lineTo(ix + 44, iy);
      ctx.lineTo(ix, iy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(ix + 7, iy - 12, 29, 3);
    };
    drawIngot(x, floorY);
    drawIngot(x + 48, floorY);
    drawIngot(x + 24, floorY - 15);
  }

  function drawAirBladder(b, time) {
    const dir = b.targetX >= b.nozzleX ? 1 : -1;
    const breath = Math.sin(time * 2.4 + b.phase) * 4;
    const squeeze = b.pump * 16;
    const active = b.hovered || b.nearPlayer;

    // 1. Iron conduit pipe connecting bellows nozzle to molten-slag chamber
    ctx.save();
    ctx.strokeStyle = "#3a404c";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(b.nozzleX, b.nozzleY);
    ctx.lineTo(b.targetX, b.targetY);
    ctx.stroke();

    // Glowing slag/heat pulse traveling along the pipe when pumped
    if (b.pulse > 0) {
      const px = b.nozzleX + (b.targetX - b.nozzleX) * b.pulse;
      const py = b.nozzleY + (b.targetY - b.nozzleY) * b.pulse;
      const pGlow = ctx.createRadialGradient(px, py, 2, px, py, 22);
      pGlow.addColorStop(0, "rgba(255, 225, 130, 0.95)");
      pGlow.addColorStop(0.5, "rgba(255, 120, 32, 0.55)");
      pGlow.addColorStop(1, "rgba(255, 80, 16, 0)");
      ctx.fillStyle = pGlow;
      ctx.beginPath();
      ctx.arc(px, py, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Support legs (ground bladders) or wall bracket (upper bladder)
    if (b.y + b.h >= WORLD.floorY - 4) {
      ctx.fillStyle = "#322018";
      ctx.fillRect(b.x + 14, b.y + b.h - 22, 10, 22);
      ctx.fillRect(b.x + b.w - 24, b.y + b.h - 22, 10, 22);
    } else {
      ctx.fillStyle = "#2b2524";
      ctx.fillRect(b.x - 16, b.y + b.h - 14, b.w + 16, 10);
      ctx.fillRect(b.x - 16, b.y + 8, 10, b.h - 12);
    }

    // 3. Interactive glow outline
    if (active) {
      ctx.save();
      ctx.strokeStyle = b.hovered ? "rgba(255, 200, 100, 0.9)" : "rgba(104, 181, 232, 0.7)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h - 10);
      ctx.restore();
    }

    // 4. Accordion air bladder body
    const topY = b.y + squeeze;
    const botY = b.y + b.h - 22;
    const hingeX = dir === 1 ? b.x : b.x + b.w;
    const freeX = dir === 1 ? b.x + b.w : b.x;

    ctx.fillStyle = b.hovered ? "#8c4d2b" : "#6e3d24";
    ctx.beginPath();
    ctx.moveTo(hingeX, botY - 12);
    ctx.lineTo(freeX, topY - breath);
    ctx.lineTo(freeX, botY);
    ctx.lineTo(hingeX, botY);
    ctx.closePath();
    ctx.fill();

    // Pleats
    ctx.strokeStyle = "#3a1e12";
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const px = hingeX + (freeX - hingeX) * t;
      const pyTop = botY - 12 + (topY - breath - (botY - 12)) * t;
      ctx.beginPath();
      ctx.moveTo(px, pyTop);
      ctx.lineTo(px, botY);
      ctx.stroke();
    }

    // Pressure plate / top lid
    ctx.strokeStyle = "#b07d56";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hingeX, botY - 12);
    ctx.lineTo(freeX, topY - breath);
    ctx.stroke();

    // Nozzle collar
    ctx.fillStyle = "#525b6c";
    ctx.fillRect(b.nozzleX - 6, b.nozzleY - 7, 12, 14);

    // Compact label & inflation bar above bladder
    const barW = 48;
    const barX = b.x + (b.w - barW) / 2;
    const barY = b.y - 14;
    ctx.fillStyle = "rgba(12, 14, 18, 0.72)";
    ctx.fillRect(barX, barY, barW, 5);
    ctx.fillStyle = b.hovered ? "#ffd166" : "#ff8c38";
    ctx.fillRect(barX + 1, barY + 1, Math.round((barW - 2) * b.inflation), 3);

    if (active) {
      ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#fff1d0";
      ctx.textAlign = "center";
      ctx.fillText(b.hovered ? `CLICK · ${b.label}` : `E · ${b.label}`, b.x + b.w / 2, barY - 4);
      ctx.textAlign = "left";
    }
  }

  function getHeatColor(norm) {
    if (norm < 0.35) return "#e05a2b";
    if (norm < 0.7) return "#ff9a2e";
    return "#ffe066";
  }

  function drawFurnaceObject(f, baseY, time) {
    const cx = f.cx;
    const hw = f.width / 2;
    const topY = baseY - f.height;
    const norm = Math.max(0, Math.min(1, (f.temp - f.minTemp) / (f.maxTemp - f.minTemp)));
    const flicker = 0.94 + Math.sin(time * 7.8 + cx) * 0.04 + Math.sin(time * 14.2) * 0.02;

    // 1. Dynamic ambient glow around heated furnace
    const glowRadius = (110 + f.archR * 1.6 + norm * 110) * flicker;
    const glow = ctx.createRadialGradient(cx, baseY - f.archR - 18, 12, cx, baseY - f.archR - 10, glowRadius);
    glow.addColorStop(0, `rgba(255, ${110 + Math.round(norm * 80)}, 32, ${0.18 + norm * 0.42})`);
    glow.addColorStop(0.5, `rgba(220, 72, 20, ${0.06 + norm * 0.16})`);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - glowRadius, baseY - glowRadius - 40, glowRadius * 2, glowRadius * 2);

    // 2. Chimney hood
    ctx.fillStyle = "#1b1413";
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.56, 0);
    ctx.lineTo(cx + hw * 0.56, 0);
    ctx.lineTo(cx + hw * 0.88, topY);
    ctx.lineTo(cx - hw * 0.88, topY);
    ctx.closePath();
    ctx.fill();

    // 3. Furnace body with cooling-to-heated color shift
    ctx.fillStyle = f.temp <= 420 ? "#202733" : "#291c18";
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.92, topY);
    ctx.lineTo(cx + hw * 0.92, topY);
    ctx.lineTo(cx + hw * 1.06, baseY);
    ctx.lineTo(cx - hw * 1.06, baseY);
    ctx.closePath();
    ctx.fill();

    // Cool slate tint when near minimum, warm amber tint when heated
    if (f.temp <= 450) {
      const coldAmt = Math.min(1, (450 - f.temp) / 130);
      ctx.fillStyle = `rgba(92, 148, 214, ${coldAmt * 0.22})`;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.92, topY);
      ctx.lineTo(cx + hw * 0.92, topY);
      ctx.lineTo(cx + hw * 1.06, baseY);
      ctx.lineTo(cx - hw * 1.06, baseY);
      ctx.closePath();
      ctx.fill();
    } else if (norm > 0.35) {
      ctx.fillStyle = `rgba(255, 118, 36, ${(norm - 0.35) * 0.22})`;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.92, topY);
      ctx.lineTo(cx + hw * 0.92, topY);
      ctx.lineTo(cx + hw * 1.06, baseY);
      ctx.lineTo(cx - hw * 1.06, baseY);
      ctx.closePath();
      ctx.fill();
    }

    // Iron bands
    ctx.fillStyle = "#402d27";
    ctx.fillRect(cx - hw * 0.95, topY, hw * 1.9, 14);
    ctx.fillRect(cx - hw * 1.06, baseY - 20, hw * 2.12, 20);

    // 4. Arched crucible opening with temperature-scaled fire
    const archCenterY = baseY - 26 - f.archR;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - f.archR, baseY - 24);
    ctx.lineTo(cx - f.archR, archCenterY);
    ctx.arc(cx, archCenterY, f.archR, Math.PI, 0, false);
    ctx.lineTo(cx + f.archR, baseY - 24);
    ctx.closePath();
    ctx.clip();

    const fireGrad = ctx.createLinearGradient(cx, archCenterY - f.archR, cx, baseY - 22);
    fireGrad.addColorStop(0, norm > 0.2 ? "#7a1d08" : "#2e1612");
    fireGrad.addColorStop(0.45, norm > 0.2 ? "#e64e12" : "#612516");
    fireGrad.addColorStop(0.8, `rgba(255, ${135 + Math.round(norm * 65)}, 42, ${0.4 + norm * 0.6})`);
    fireGrad.addColorStop(1, norm > 0.6 ? "#fff6c2" : "#ffb04f");
    ctx.fillStyle = fireGrad;
    ctx.fillRect(cx - f.archR - 4, archCenterY - f.archR - 4, f.archR * 2 + 8, f.archR * 2 + 12);

    // Molten pool
    ctx.fillStyle = `rgba(255, 240, 165, ${0.28 + norm * 0.6})`;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 32, f.archR * 0.88 * flicker, 8 + norm * 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flame tongues
    ctx.fillStyle = `rgba(255, 208, 92, ${0.2 + norm * 0.45})`;
    const flameCount = f.archR > 60 ? 5 : 3;
    const half = (flameCount - 1) / 2;
    for (let i = -half; i <= half; i++) {
      const fx = cx + i * (f.archR * 0.42);
      const fh = (18 + norm * f.archR * 0.85) + Math.sin(time * 6.2 + i * 1.6 + cx) * 11;
      ctx.beginPath();
      ctx.moveTo(fx - 12, baseY - 30);
      ctx.quadraticCurveTo(fx + Math.sin(time * 4 + i) * 7, baseY - 30 - fh, fx, baseY - 30 - fh - 10);
      ctx.quadraticCurveTo(fx - Math.sin(time * 4 + i) * 7, baseY - 30 - fh, fx + 12, baseY - 30);
      ctx.fill();
    }
    ctx.restore();

    // Arch border
    ctx.strokeStyle = norm > 0.65 ? "#8c5439" : "#523a31";
    ctx.lineWidth = f.archR > 60 ? 9 : 7;
    ctx.beginPath();
    ctx.moveTo(cx - f.archR, baseY - 24);
    ctx.lineTo(cx - f.archR, archCenterY);
    ctx.arc(cx, archCenterY, f.archR, Math.PI, 0, false);
    ctx.lineTo(cx + f.archR, baseY - 24);
    ctx.stroke();

    // 5. Visual temperature gauge on furnace body with safe-range bracket
    const gaugeW = 14;
    const gaugeH = Math.min(62, f.height * 0.28);
    const gx = cx + hw - 26;
    const gy = topY + 28;
    ctx.fillStyle = "#161211";
    roundRect(gx, gy, gaugeW, gaugeH, 5);
    const fillH = Math.max(4, Math.round((gaugeH - 6) * norm));
    const inSafe = f.temp >= SAFE_TEMP_MIN && f.temp <= SAFE_TEMP_MAX;
    const isHot = f.temp > SAFE_TEMP_MAX;
    const isCold = f.temp <= 420;
    const badgeColor = isHot ? "#ff5c5c" : inSafe ? "#52d17a" : isCold ? "#68b5e8" : getHeatColor(norm);
    ctx.fillStyle = isHot ? "#ff5c5c" : isCold ? "#68b5e8" : getHeatColor(norm);
    roundRect(gx + 3, gy + gaugeH - 3 - fillH, gaugeW - 6, fillH, 3);

    // Safe range ticks (green bracket along right edge of gauge)
    const safeMinY = gy + gaugeH - 3 - Math.round((gaugeH - 6) * ((SAFE_TEMP_MIN - f.minTemp) / (f.maxTemp - f.minTemp)));
    const safeMaxY = gy + gaugeH - 3 - Math.round((gaugeH - 6) * ((SAFE_TEMP_MAX - f.minTemp) / (f.maxTemp - f.minTemp)));
    ctx.strokeStyle = "#52d17a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx + gaugeW + 2, safeMaxY);
    ctx.lineTo(gx + gaugeW + 5, safeMaxY);
    ctx.lineTo(gx + gaugeW + 5, safeMinY);
    ctx.lineTo(gx + gaugeW + 2, safeMinY);
    ctx.stroke();

    // Heat increase flash ring when bellows transfers heat
    if (f.flash > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 102, ${f.flash * 0.85})`;
      ctx.lineWidth = 3 + f.flash * 4;
      ctx.beginPath();
      ctx.arc(cx, archCenterY, f.archR + 10 + (1 - f.flash) * 18, Math.PI, 0, false);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Numeric temperature badge above furnace hood
    const tempText = isHot ? `${Math.round(f.temp)}°C!` : isCold ? `${Math.round(f.temp)}°C LOW` : `${Math.round(f.temp)}°C`;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    const tw = ctx.measureText(tempText).width;
    const bx = cx - (tw + 14) / 2;
    const by = topY - 26;
    ctx.fillStyle = "rgba(12, 14, 18, 0.84)";
    roundRect(bx, by, tw + 14, 20, 6);
    ctx.strokeStyle = badgeColor;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx + 0.5, by + 0.5, tw + 13, 19);
    ctx.fillStyle = badgeColor;
    ctx.textAlign = "center";
    ctx.fillText(tempText, cx, by + 14);
    ctx.textAlign = "left";
  }

  function drawEmbers() {
    // Air puffs from bellows nozzles
    for (const p of airPuffs) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife) * 0.55;
      ctx.fillStyle = `rgba(220, 232, 245, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Molten slag droplets arcing from the furnace
    for (const d of slagDrops) {
      const alpha = Math.max(0, 1 - d.life / d.maxLife);
      ctx.fillStyle = `rgba(255, ${130 + Math.floor(alpha * 110)}, 40, ${alpha})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of embers) {
      const alpha = Math.max(0, 1 - e.life / e.maxLife);
      ctx.fillStyle = `rgba(255, ${155 + Math.floor(alpha * 85)}, 62, ${alpha})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating +°C heat transfer popups
    for (const hp of heatPopups) {
      const alpha = Math.max(0, 1 - hp.life / hp.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = hp.color;
      ctx.fillText(hp.text, hp.x, hp.y);
      ctx.restore();
    }
  }

  function drawPlayer(time) {
    const cx = player.x + player.w / 2;
    const bottomY = player.y + player.h;

    // Contact shadow
    const dist = Math.max(0, WORLD.floorY - bottomY);
    const shadowScale = Math.max(0.35, 1 - dist / 260);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.38 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(cx, Math.min(WORLD.floorY, bottomY + 2), 24 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Contact flash when touching a hot slag crust
    if (player.hitFlash > 0.05) {
      ctx.save();
      ctx.globalAlpha = player.hitFlash * 0.45;
      ctx.fillStyle = "#ff5c38";
      ctx.beginPath();
      ctx.arc(cx, bottomY - player.h / 2, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(player.facing * player.squashX, player.squashY);

    const isMoving = player.grounded && Math.abs(player.vx) > 20;
    const bob = isMoving ? Math.abs(Math.sin(player.walkCycle * 2)) * 3.5 : Math.sin(time * 3.2) * 1.5;
    const legSwing = isMoving ? Math.sin(player.walkCycle * 2) * 9 : 0;

    // Legs & boots
    ctx.fillStyle = "#1c1f26";
    ctx.fillRect(-10 - legSwing * 0.5, -26, 9, 26);
    ctx.fillStyle = "#2b303a";
    ctx.fillRect(1 + legSwing * 0.5, -26, 9, 26);
    ctx.fillStyle = "#111318";
    ctx.fillRect(-10 - legSwing * 0.5, -7, 12, 7);
    ctx.fillRect(1 + legSwing * 0.5, -7, 12, 7);

    // Torso & leather apron
    ctx.fillStyle = "#3a4252";
    roundRect(-15, -54 - bob, 30, 32, 6);
    ctx.fillStyle = "#8c4d27";
    ctx.fillRect(-11, -50 - bob, 22, 28);
    ctx.fillStyle = "#221814";
    ctx.fillRect(-14, -34 - bob, 28, 5);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(-2, -34 - bob, 7, 5);

    // Head, cap & glowing visor
    ctx.fillStyle = "#e0b08a";
    ctx.beginPath();
    ctx.arc(0, -64 - bob, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#262b33";
    ctx.beginPath();
    ctx.arc(0, -66 - bob, 13, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-13, -67 - bob, 29, 4);
    ctx.fillStyle = "#ffb347";
    ctx.fillRect(4, -67 - bob, 7, 4);

    // Front arm
    ctx.save();
    ctx.translate(4, -47 - bob);
    ctx.rotate(isMoving ? -Math.sin(player.walkCycle * 2) * 0.35 : 0.1);
    ctx.fillStyle = "#3a4252";
    ctx.fillRect(-4, 0, 8, 18);
    ctx.fillStyle = "#e0b08a";
    ctx.beginPath();
    ctx.arc(0, 20, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawMovableObject(obj) {
    ctx.save();
    ctx.fillStyle = obj.color;
    roundRect(obj.x, obj.y, obj.w, obj.h, 6);
    ctx.strokeStyle = obj.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(obj.x + 1, obj.y + 1, obj.w - 2, obj.h - 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(obj.x + 4, obj.y + 4, obj.w - 8, 5);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText(obj.label, obj.x + obj.w / 2, obj.y + obj.h / 2 + 4);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const time = now / 1000;

    update(dt, time);

    // Render scaled cleanly to the current canvas resolution with smooth gravity rotation
    ctx.save();
    ctx.fillStyle = "#0c0d10";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.scale(canvas.width / WORLD.width, canvas.height / WORLD.height);
    if (Math.abs(targetGravityAngle - visualGravityAngle) > 0.001 || (gravityStep % 4) !== 0) {
      ctx.translate(WORLD.width / 2, WORLD.height / 2);
      ctx.rotate(visualGravityAngle);
      ctx.translate(-WORLD.width / 2, -WORLD.height / 2);
    }

    drawScene(time);
    drawEmbers();

    // Subtle click-to-move target marker on the floor
    if (pointer.targetAlpha > 0.02 && pointer.targetX !== null) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 190, 96, ${0.75 * pointer.targetAlpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(pointer.targetX, WORLD.floorY - 2, 18, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Movable gravity-responsive foundry crates/ingots
    for (const obj of movableObjects) {
      drawMovableObject(obj);
    }

    drawPlayer(time);
    ctx.restore();

    // Subtle upright banner when gravity rotates
    if (gravityBanner > 0.02) {
      ctx.save();
      ctx.scale(canvas.width / WORLD.width, canvas.height / WORLD.height);
      const alpha = Math.min(1, gravityBanner);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(18, 16, 28, 0.86)";
      roundRect(WORLD.width / 2 - 128, 86, 256, 36, 999);
      ctx.strokeStyle = "#a78bfa";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#e9d5ff";
      ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`GRAVITY ROTATED 90°  ${GRAVITY_ARROWS[gravityStep]}`, WORLD.width / 2, 109);
      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
