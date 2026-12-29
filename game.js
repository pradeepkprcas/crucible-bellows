(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const WORLD = {
    width: 1280,
    height: 720,
    floorY: 596,
    gravity: 1750,
  };

  // Elevated foundry catwalk / iron platforms
  const platforms = [
    { x: 110, y: 470, w: 260, h: 18 },
    { x: 910, y: 445, w: 260, h: 18 },
  ];

  // Player state
  const player = {
    x: 260,
    y: WORLD.floorY - 76,
    w: 42,
    h: 76,
    vx: 0,
    vy: 0,
    speed: 340,
    accel: 2400,
    friction: 1800,
    jumpForce: 690,
    facing: 1,
    grounded: true,
    walkCycle: 0,
    squashX: 1,
    squashY: 1,
  };

  // Ambient ember particles rising from the crucible
  const embers = Array.from({ length: 42 }, () => createEmber(true));

  // Subtle background dust/smoke motes
  const smoke = Array.from({ length: 14 }, (_, i) => ({
    x: 470 + (i % 7) * 55 + Math.random() * 20,
    y: 120 + Math.random() * 340,
    r: 28 + Math.random() * 44,
    speedY: 14 + Math.random() * 20,
    drift: Math.random() * Math.PI * 2,
    alpha: 0.04 + Math.random() * 0.05,
  }));

  // Input state
  const keys = {
    left: false,
    right: false,
    jump: false,
  };
  let jumpBuffer = 0;

  function createEmber(randomY = false) {
    return {
      x: 500 + Math.random() * 280,
      y: randomY ? 120 + Math.random() * 430 : 490 + Math.random() * 40,
      vx: (Math.random() - 0.5) * 42,
      vy: -(45 + Math.random() * 95),
      size: 1.5 + Math.random() * 3,
      life: Math.random(),
      maxLife: 1.2 + Math.random() * 2.2,
    };
  }

  function handleKey(e, isDown) {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") {
      keys.left = isDown;
    } else if (code === "ArrowRight" || code === "KeyD") {
      keys.right = isDown;
    } else if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
      if (isDown && !keys.jump) {
        jumpBuffer = 0.12;
      }
      keys.jump = isDown;
      e.preventDefault();
    }
  }

  window.addEventListener("keydown", (e) => handleKey(e, true));
  window.addEventListener("keyup", (e) => handleKey(e, false));

  function update(dt, time) {
    // Horizontal movement
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir !== 0) {
      player.vx += dir * player.accel * dt;
      player.vx = Math.max(-player.speed, Math.min(player.speed, player.vx));
      player.facing = dir;
    } else {
      const decel = player.friction * dt;
      if (Math.abs(player.vx) <= decel) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * decel;
      }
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

    // World bounds
    if (player.x < 24) {
      player.x = 24;
      player.vx = 0;
    } else if (player.x + player.w > WORLD.width - 24) {
      player.x = WORLD.width - 24 - player.w;
      player.vx = 0;
    }

    // Platform one-way collision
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

    // Ease squash/stretch back to 1
    player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

    // Walk animation cycle
    if (player.grounded && Math.abs(player.vx) > 20) {
      player.walkCycle += dt * (Math.abs(player.vx) / 38);
    } else {
      player.walkCycle = 0;
    }

    // Update embers
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.life += dt;
      e.x += (e.vx + Math.sin(time * 2.5 + i) * 18) * dt;
      e.y += e.vy * dt;
      if (e.life >= e.maxLife || e.y < -10) {
        embers[i] = createEmber(false);
        embers[i].life = 0;
      }
    }

    // Update smoke plumes
    for (const s of smoke) {
      s.y -= s.speedY * dt;
      s.x += Math.sin(time * 0.6 + s.drift) * 10 * dt;
      if (s.y + s.r < 0) {
        s.y = 430 + Math.random() * 60;
        s.x = 520 + Math.random() * 240;
      }
    }
  }

  function drawBackground(time) {
    // Base foundry wall gradient
    const wallGrad = ctx.createLinearGradient(0, 0, 0, WORLD.floorY);
    wallGrad.addColorStop(0, "#150e0d");
    wallGrad.addColorStop(0.55, "#231512");
    wallGrad.addColorStop(1, "#2f1710");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Subtle brickwork courses
    ctx.save();
    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
    ctx.lineWidth = 2;
    const brickH = 32;
    const brickW = 76;
    for (let y = 0; y < WORLD.floorY; y += brickH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.width, y);
      ctx.stroke();
      const offset = (Math.floor(y / brickH) % 2) * (brickW / 2);
      for (let x = offset; x < WORLD.width; x += brickW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + brickH);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Warm furnace ambient glow on the walls
    const pulse = 0.92 + Math.sin(time * 3.1) * 0.05 + Math.sin(time * 7.4) * 0.03;
    const glow = ctx.createRadialGradient(640, 445, 30, 640, 420, 480 * pulse);
    glow.addColorStop(0, "rgba(255, 138, 36, 0.42)");
    glow.addColorStop(0.35, "rgba(214, 72, 22, 0.20)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Distant pipes & overhead beams
    ctx.fillStyle = "#191312";
    ctx.fillRect(0, 68, WORLD.width, 28);
    ctx.fillStyle = "#2b201d";
    ctx.fillRect(0, 68, WORLD.width, 5);
    ctx.fillRect(0, 91, WORLD.width, 5);

    // Hanging chains
    drawChain(185, 96, 175);
    drawChain(1095, 96, 145);

    // Central Crucible Furnace
    drawFurnace(time);

    // Vertical riveted iron pillars
    drawPillar(40);
    drawPillar(410);
    drawPillar(826);
    drawPillar(1196);

    // Elevated smoke
    for (const s of smoke) {
      ctx.fillStyle = `rgba(38, 28, 24, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Elevated iron catwalks / platforms
    for (const p of platforms) {
      // Support struts
      ctx.fillStyle = "#1e1614";
      ctx.fillRect(p.x + 18, p.y + p.h, 12, WORLD.floorY - (p.y + p.h));
      ctx.fillRect(p.x + p.w - 30, p.y + p.h, 12, WORLD.floorY - (p.y + p.h));

      // Deck
      ctx.fillStyle = "#332724";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#5c4237";
      ctx.fillRect(p.x, p.y, p.w, 4);
      ctx.fillStyle = "#171110";
      ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);

      // Rivets
      ctx.fillStyle = "#7b5848";
      for (let rx = p.x + 14; rx < p.x + p.w - 10; rx += 28) {
        ctx.beginPath();
        ctx.arc(rx, p.y + 9, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Floor surface
    const floorGrad = ctx.createLinearGradient(0, WORLD.floorY, 0, WORLD.height);
    floorGrad.addColorStop(0, "#3b261e");
    floorGrad.addColorStop(0.16, "#241916");
    floorGrad.addColorStop(1, "#120c0b");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, WORLD.floorY, WORLD.width, WORLD.height - WORLD.floorY);

    // Molten reflection on floor center
    const refl = ctx.createRadialGradient(640, WORLD.floorY + 18, 20, 640, WORLD.floorY + 26, 300 * pulse);
    refl.addColorStop(0, "rgba(255, 118, 32, 0.32)");
    refl.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = refl;
    ctx.fillRect(0, WORLD.floorY, WORLD.width, WORLD.height - WORLD.floorY);

    // Floor rim highlight
    ctx.fillStyle = "#6e4330";
    ctx.fillRect(0, WORLD.floorY, WORLD.width, 3);

    // Floor grate lines
    ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
    ctx.lineWidth = 2;
    for (let x = 0; x < WORLD.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, WORLD.floorY + 3);
      ctx.lineTo(x - 16, WORLD.height);
      ctx.stroke();
    }
  }

  function drawPillar(x) {
    ctx.fillStyle = "#1d1514";
    ctx.fillRect(x, 0, 44, WORLD.floorY);
    ctx.fillStyle = "#2d211f";
    ctx.fillRect(x + 4, 0, 8, WORLD.floorY);
    ctx.fillStyle = "#110c0b";
    ctx.fillRect(x + 36, 0, 8, WORLD.floorY);

    // Rivets
    ctx.fillStyle = "#4d3831";
    for (let y = 36; y < WORLD.floorY - 20; y += 56) {
      ctx.beginPath();
      ctx.arc(x + 12, y, 2.5, 0, Math.PI * 2);
      ctx.arc(x + 32, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawChain(x, startY, length) {
    ctx.strokeStyle = "#3a2d29";
    ctx.lineWidth = 3;
    for (let y = startY; y < startY + length; y += 16) {
      ctx.beginPath();
      ctx.ellipse(x, y, 4.5, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Small hook
    ctx.beginPath();
    ctx.arc(x, startY + length + 8, 7, 0.2, Math.PI * 1.1);
    ctx.stroke();
  }

  function drawFurnace(time) {
    const cx = 640;
    const baseY = WORLD.floorY;

    // Chimney hood
    ctx.fillStyle = "#1c1413";
    ctx.beginPath();
    ctx.moveTo(cx - 110, 0);
    ctx.lineTo(cx + 110, 0);
    ctx.lineTo(cx + 150, 260);
    ctx.lineTo(cx - 150, 260);
    ctx.closePath();
    ctx.fill();

    // Furnace body
    ctx.fillStyle = "#271b18";
    ctx.beginPath();
    ctx.moveTo(cx - 165, 260);
    ctx.lineTo(cx + 165, 260);
    ctx.lineTo(cx + 195, baseY);
    ctx.lineTo(cx - 195, baseY);
    ctx.closePath();
    ctx.fill();

    // Metal rim bands
    ctx.fillStyle = "#3b2a25";
    ctx.fillRect(cx - 172, 260, 344, 18);
    ctx.fillRect(cx - 190, baseY - 26, 380, 26);

    // Arched crucible opening
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 112, baseY - 34);
    ctx.lineTo(cx - 112, 435);
    ctx.arc(cx, 435, 112, Math.PI, 0, false);
    ctx.lineTo(cx + 112, baseY - 34);
    ctx.closePath();
    ctx.clip();

    const flicker = 0.94 + Math.sin(time * 8.2) * 0.04 + Math.sin(time * 15) * 0.02;
    const fireGrad = ctx.createLinearGradient(cx, 320, cx, baseY - 30);
    fireGrad.addColorStop(0, "#7a1d08");
    fireGrad.addColorStop(0.45, "#e04c12");
    fireGrad.addColorStop(0.78, "#ff9d2e");
    fireGrad.addColorStop(1, "#fff1a8");
    ctx.fillStyle = fireGrad;
    ctx.fillRect(cx - 120, 310, 240, 260);

    // Molten pool ripples
    ctx.fillStyle = "rgba(255, 242, 166, 0.72)";
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 46, 98 * flicker, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dancing flame tongues
    ctx.fillStyle = "rgba(255, 198, 72, 0.45)";
    for (let i = -2; i <= 2; i++) {
      const fx = cx + i * 38;
      const fh = 55 + Math.sin(time * 6 + i * 1.7) * 18;
      ctx.beginPath();
      ctx.moveTo(fx - 18, baseY - 42);
      ctx.quadraticCurveTo(fx + Math.sin(time * 4 + i) * 10, baseY - 42 - fh, fx, baseY - 42 - fh - 16);
      ctx.quadraticCurveTo(fx - Math.sin(time * 4 + i) * 10, baseY - 42 - fh, fx + 18, baseY - 42);
      ctx.fill();
    }
    ctx.restore();

    // Thick iron arch border
    ctx.strokeStyle = "#4d362d";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 112, baseY - 34);
    ctx.lineTo(cx - 112, 435);
    ctx.arc(cx, 435, 112, Math.PI, 0, false);
    ctx.lineTo(cx + 112, baseY - 34);
    ctx.stroke();
  }

  function drawEmbers() {
    for (const e of embers) {
      const alpha = Math.max(0, 1 - e.life / e.maxLife);
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(alpha * 90)}, 60, ${alpha})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(time) {
    const cx = player.x + player.w / 2;
    const bottomY = player.y + player.h;

    // Ground contact shadow
    const distToFloor = Math.max(0, WORLD.floorY - bottomY);
    const shadowScale = Math.max(0.35, 1 - distToFloor / 260);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.38 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(cx, Math.min(WORLD.floorY, bottomY + 2), 24 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(player.facing * player.squashX, player.squashY);

    const isMoving = player.grounded && Math.abs(player.vx) > 20;
    const bob = isMoving
      ? Math.abs(Math.sin(player.walkCycle * 2)) * 3.5
      : Math.sin(time * 3.2) * 1.6;
    const legSwing = isMoving ? Math.sin(player.walkCycle * 2) * 9 : 0;

    // Back leg
    ctx.fillStyle = "#1c1a1c";
    ctx.fillRect(-10 - legSwing * 0.5, -26, 9, 26);

    // Front leg
    ctx.fillStyle = "#2c2627";
    ctx.fillRect(1 + legSwing * 0.5, -26, 9, 26);

    // Boots
    ctx.fillStyle = "#120f0f";
    ctx.fillRect(-10 - legSwing * 0.5, -7, 12, 7);
    ctx.fillRect(1 + legSwing * 0.5, -7, 12, 7);

    // Torso (leather smith apron over dark tunic)
    ctx.fillStyle = "#3a2a24";
    roundRect(-15, -54 - bob, 30, 32, 6);
    ctx.fillStyle = "#7a4424";
    ctx.fillRect(-11, -50 - bob, 22, 28);
    // Belt
    ctx.fillStyle = "#221814";
    ctx.fillRect(-14, -34 - bob, 28, 5);
    ctx.fillStyle = "#d99742";
    ctx.fillRect(-2, -34 - bob, 7, 5);

    // Head
    ctx.fillStyle = "#e0b08a";
    ctx.beginPath();
    ctx.arc(0, -64 - bob, 12, 0, Math.PI * 2);
    ctx.fill();

    // Foundry cap / helmet
    ctx.fillStyle = "#2a2322";
    ctx.beginPath();
    ctx.arc(0, -66 - bob, 13, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-13, -67 - bob, 29, 4);

    // Goggle visor glint facing right (flipped by scale.x)
    ctx.fillStyle = "#ffb347";
    ctx.fillRect(4, -67 - bob, 7, 4);

    // Front arm
    ctx.save();
    ctx.translate(4, -47 - bob);
    ctx.rotate(isMoving ? -Math.sin(player.walkCycle * 2) * 0.35 : 0.1);
    ctx.fillStyle = "#3a2a24";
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
    drawBackground(time);
    drawEmbers();
    drawPlayer(time);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
