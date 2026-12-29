(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const zoneBadge = document.getElementById("zoneBadge");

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

  // Elevated iron catwalks / platforms
  const platforms = [
    { x: 96, y: 452, w: 280, h: 18 },
    { x: 420, y: 378, w: 210, h: 18 },
  ];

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
  const keys = { left: false, right: false, jump: false };
  const pointer = {
    x: 0,
    y: 0,
    down: false,
    targetX: null,
    targetAlpha: 0,
    hoverBellows: false,
  };
  let jumpBuffer = 0;
  let currentZone = "factory";
  let bellowsBoost = 0;

  const BELLOWS_BOX = { x: 760, y: WORLD.floorY - 82, w: 146, h: 82 };

  function toWorldCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD.width,
      y: ((clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  function isInsideBellows(wx, wy) {
    return (
      wx >= BELLOWS_BOX.x &&
      wx <= BELLOWS_BOX.x + BELLOWS_BOX.w &&
      wy >= BELLOWS_BOX.y &&
      wy <= BELLOWS_BOX.y + BELLOWS_BOX.h
    );
  }

  function pumpBellows() {
    bellowsBoost = 1;
    for (let i = 0; i < 14; i++) {
      const e = createEmber(false);
      e.vy *= 1.45;
      e.vx += (Math.random() - 0.5) * 80;
      e.life = 0;
      embers.push(e);
    }
    if (embers.length > 90) {
      embers.splice(0, embers.length - 90);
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
    } else if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      if (isDown && !keys.jump) jumpBuffer = 0.12;
      keys.jump = isDown;
      e.preventDefault();
    }
  }

  window.addEventListener("keydown", (e) => handleKey(e, true));
  window.addEventListener("keyup", (e) => handleKey(e, false));

  // Mouse / touch pointer interaction
  canvas.addEventListener("pointermove", (e) => {
    const p = toWorldCoords(e.clientX, e.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.hoverBellows = isInsideBellows(p.x, p.y);
    canvas.style.cursor = pointer.hoverBellows ? "pointer" : "crosshair";
    if (pointer.down) {
      pointer.targetX = Math.max(48, Math.min(WORLD.width - 48, p.x));
      pointer.targetAlpha = 1;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    const p = toWorldCoords(e.clientX, e.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    pointer.hoverBellows = isInsideBellows(p.x, p.y);

    if (pointer.hoverBellows) {
      pumpBellows();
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
    // Decay bellows pump boost
    bellowsBoost = Math.max(0, bellowsBoost - dt * 2.2);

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

    // Jump buffer
    if (jumpBuffer > 0) jumpBuffer -= dt;
    if (jumpBuffer > 0 && player.grounded) {
      player.vy = -player.jumpForce;
      player.grounded = false;
      jumpBuffer = 0;
      player.squashX = 0.84;
      player.squashY = 1.18;
    }

    // Gravity & integration
    const prevBottom = player.y + player.h;
    player.vy += WORLD.gravity * dt;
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

    // Furnace area props
    drawBellows(765, WORLD.floorY, time);
    drawFurnace(1005, WORLD.floorY, time);

    // Elevated iron catwalks on the Factory Floor
    for (const p of platforms) {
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

  function drawBellows(x, floorY, time) {
    const breath = Math.sin(time * 2.4) * 5 - bellowsBoost * 16;
    if (pointer.hoverBellows) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 190, 96, 0.7)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(x - 6, floorY - 82, 154, 82);
      ctx.restore();
    }
    // Wooden stand
    ctx.fillStyle = "#3a251c";
    ctx.fillRect(x + 16, floorY - 56, 12, 56);
    ctx.fillRect(x + 84, floorY - 56, 12, 56);
    // Accordion leather bag
    ctx.fillStyle = "#6e3d24";
    ctx.beginPath();
    ctx.moveTo(x, floorY - 56);
    ctx.lineTo(x + 112, floorY - 64 - breath);
    ctx.lineTo(x + 112, floorY - 40);
    ctx.lineTo(x, floorY - 40);
    ctx.closePath();
    ctx.fill();
    // Pleats
    ctx.strokeStyle = "#3d2013";
    ctx.lineWidth = 2;
    for (let px = 26; px <= 92; px += 22) {
      ctx.beginPath();
      ctx.moveTo(x + px, floorY - 58 - breath * (px / 112));
      ctx.lineTo(x + px, floorY - 40);
      ctx.stroke();
    }
    // Nozzle pointing into furnace
    ctx.fillStyle = "#4b5563";
    ctx.fillRect(x + 108, floorY - 56, 36, 10);
  }

  function drawFurnace(cx, baseY, time) {
    // Chimney hood
    ctx.fillStyle = "#1b1413";
    ctx.beginPath();
    ctx.moveTo(cx - 95, 0);
    ctx.lineTo(cx + 95, 0);
    ctx.lineTo(cx + 135, 250);
    ctx.lineTo(cx - 135, 250);
    ctx.closePath();
    ctx.fill();

    // Furnace body
    ctx.fillStyle = "#291c18";
    ctx.beginPath();
    ctx.moveTo(cx - 150, 250);
    ctx.lineTo(cx + 150, 250);
    ctx.lineTo(cx + 178, baseY);
    ctx.lineTo(cx - 178, baseY);
    ctx.closePath();
    ctx.fill();

    // Iron bands
    ctx.fillStyle = "#402d27";
    ctx.fillRect(cx - 156, 250, 312, 18);
    ctx.fillRect(cx - 176, baseY - 24, 352, 24);

    // Arched crucible opening
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 104, baseY - 30);
    ctx.lineTo(cx - 104, 428);
    ctx.arc(cx, 428, 104, Math.PI, 0, false);
    ctx.lineTo(cx + 104, baseY - 30);
    ctx.closePath();
    ctx.clip();

    const flicker = 0.94 + Math.sin(time * 8.1) * 0.04 + Math.sin(time * 14.5) * 0.02;
    const fireGrad = ctx.createLinearGradient(cx, 320, cx, baseY - 28);
    fireGrad.addColorStop(0, "#7a1d08");
    fireGrad.addColorStop(0.45, "#e64e12");
    fireGrad.addColorStop(0.8, "#ffa22e");
    fireGrad.addColorStop(1, "#fff2aa");
    ctx.fillStyle = fireGrad;
    ctx.fillRect(cx - 110, 310, 220, 260);

    // Molten pool
    ctx.fillStyle = "rgba(255, 244, 174, 0.78)";
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 40, 92 * flicker, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flame tongues
    ctx.fillStyle = "rgba(255, 204, 82, 0.48)";
    for (let i = -2; i <= 2; i++) {
      const fx = cx + i * 34;
      const fh = 52 + Math.sin(time * 6.2 + i * 1.6) * 16;
      ctx.beginPath();
      ctx.moveTo(fx - 16, baseY - 38);
      ctx.quadraticCurveTo(fx + Math.sin(time * 4 + i) * 9, baseY - 38 - fh, fx, baseY - 38 - fh - 14);
      ctx.quadraticCurveTo(fx - Math.sin(time * 4 + i) * 9, baseY - 38 - fh, fx + 16, baseY - 38);
      ctx.fill();
    }
    ctx.restore();

    // Arch border
    ctx.strokeStyle = "#523a31";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 104, baseY - 30);
    ctx.lineTo(cx - 104, 428);
    ctx.arc(cx, 428, 104, Math.PI, 0, false);
    ctx.lineTo(cx + 104, baseY - 30);
    ctx.stroke();

    // Small heat gauge mounted on upper right of furnace
    const gx = cx + 112;
    const gy = 290;
    ctx.fillStyle = "#161211";
    roundRect(gx, gy, 18, 66, 6);
    const level = 0.62 + Math.sin(time * 2.2) * 0.08;
    const fillH = Math.round(56 * level);
    ctx.fillStyle = "#ff852e";
    roundRect(gx + 4, gy + 61 - fillH, 10, fillH, 4);
  }

  function drawEmbers() {
    for (const e of embers) {
      const alpha = Math.max(0, 1 - e.life / e.maxLife);
      ctx.fillStyle = `rgba(255, ${155 + Math.floor(alpha * 85)}, 62, ${alpha})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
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

    // Render scaled cleanly to the current canvas resolution
    ctx.save();
    ctx.scale(canvas.width / WORLD.width, canvas.height / WORLD.height);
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

    drawPlayer(time);
    ctx.restore();

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
