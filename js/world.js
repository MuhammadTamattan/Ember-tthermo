import { CONFIG } from "./config.js";
import { dist, rand } from "./utils.js";

export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.vents = []; // glowing furnaces (heat zones)
    this.spores = []; // drifting ember sparks/spores
    this.cryos = []; // cold draft shards
    this.specks = []; // floating ash/soot motes
    this.charcoalBeds = [];
    this.chains = [];
    this.bgCanvas = document.createElement("canvas");
    this.bgDirty = true;

    this.initSpecks();
    this.generateVents();
    this.generateRoomProps();
  }

  resize(width, height) {
    const sx = this.width ? width / this.width : 1;
    const sy = this.height ? height / this.height : 1;
    this.width = width;
    this.height = height;
    this.bgDirty = true;

    for (const v of this.vents) {
      v.x = Math.min(width - 80, Math.max(80, v.x * sx));
      v.y = Math.min(height - 80, Math.max(80, v.y * sy));
    }
    for (const s of this.spores) {
      s.x *= sx;
      s.y *= sy;
    }
    for (const c of this.cryos) {
      c.x *= sx;
      c.y *= sy;
    }
    for (const sp of this.specks) {
      sp.x *= sx;
      sp.y *= sy;
    }
    this.generateRoomProps();
  }

  initSpecks() {
    this.specks = [];
    for (let i = 0; i < CONFIG.BG_SPECKS; i++) {
      this.specks.push({
        x: rand(0, this.width),
        y: rand(0, this.height),
        r: rand(0.9, 2.4),
        speed: rand(12, 32),
        alpha: rand(0.16, 0.48),
        warm: Math.random() < 0.55,
      });
    }
  }

  generateRoomProps() {
    this.chains = [];
    const chainCount = Math.max(3, Math.floor(this.width / 260));
    for (let i = 0; i < chainCount; i++) {
      this.chains.push({
        x: ((i + 0.5) / chainCount) * this.width + rand(-35, 35),
        length: rand(this.height * 0.16, this.height * 0.34),
        phase: rand(0, Math.PI * 2),
        swaySpeed: rand(0.55, 0.95),
      });
    }

    this.charcoalBeds = [];
    const bedCount = Math.max(18, Math.floor(this.width / 46));
    const floorY = this.height - 34;
    for (let i = 0; i < bedCount; i++) {
      this.charcoalBeds.push({
        x: rand(24, Math.max(25, this.width - 24)),
        y: floorY + rand(-10, 14),
        w: rand(14, 34),
        h: rand(8, 16),
        phase: rand(0, Math.PI * 2),
        heat: rand(0.25, 1),
      });
    }
  }

  generateVents() {
    this.vents = [];
    const targetCount = Math.min(
      CONFIG.VENT_COUNT_MAX,
      Math.max(CONFIG.VENT_COUNT_MIN, Math.round((this.width * this.height) / 280000))
    );
    const pad = 120;
    let attempts = 0;
    while (this.vents.length < targetCount && attempts < 80) {
      attempts++;
      const radius = rand(CONFIG.VENT_MIN_RADIUS, CONFIG.VENT_MAX_RADIUS);
      const x = rand(pad, Math.max(pad + 1, this.width - pad));
      const y = rand(pad, Math.max(pad + 1, this.height - pad));
      const overlaps = this.vents.some((v) => dist(x, y, v.x, v.y) < v.radius + radius + 76);
      if (!overlaps) {
        this.vents.push({
          x,
          y,
          radius,
          coreRadius: rand(22, 30),
          phase: rand(0, Math.PI * 2),
          pulseSpeed: rand(1.6, 2.5),
        });
      }
    }
  }

  clearEntities() {
    this.spores = [];
    this.cryos = [];
  }

  spawnSpore() {
    if (this.spores.length >= CONFIG.MAX_SPORES) return;
    const margin = 52;
    this.spores.push({
      x: rand(margin, Math.max(margin + 1, this.width - margin)),
      y: rand(margin, Math.max(margin + 1, this.height - margin)),
      r: rand(7.5, 10.5),
      phase: rand(0, Math.PI * 2),
      vx: rand(-14, 14),
      vy: rand(-14, 14),
    });
  }

  spawnCryo(player, difficulty) {
    const edge = Math.floor(Math.random() * 4);
    const pad = 36;
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = rand(0, this.width);
      y = -pad;
    } else if (edge === 1) {
      x = this.width + pad;
      y = rand(0, this.height);
    } else if (edge === 2) {
      x = rand(0, this.width);
      y = this.height + pad;
    } else {
      x = -pad;
      y = rand(0, this.height);
    }

    const baseSpeed = 88 + difficulty * 34;
    const jitter = rand(-0.35, 0.35);
    const angle = Math.atan2(player.y - y, player.x - x) + jitter;
    const speed = baseSpeed * rand(0.85, 1.25);

    this.cryos.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: rand(12, 18),
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-1.8, 1.8),
      sides: Math.floor(rand(5, 8)),
    });
  }

  getHeatFactor(x, y) {
    let best = 0;
    for (const v of this.vents) {
      const d = dist(x, y, v.x, v.y);
      if (d < v.radius) {
        const factor = 1 - d / v.radius;
        if (factor > best) best = factor;
      }
    }
    return best;
  }

  buildBackground() {
    this.bgCanvas.width = Math.max(1, Math.floor(this.width));
    this.bgCanvas.height = Math.max(1, Math.floor(this.height));
    const bctx = this.bgCanvas.getContext("2d");

    // Dark smoky forge room backdrop
    const grad = bctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, "#0b090c");
    grad.addColorStop(0.55, "#151014");
    grad.addColorStop(1, "#1c1210");
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, this.width, this.height);

    // Stone brick masonry wall
    const brickH = 38;
    const brickW = 78;
    for (let row = 0; row * brickH < this.height; row++) {
      const y = row * brickH;
      const offset = row % 2 === 0 ? 0 : brickW * 0.5;
      for (let col = -1; col * brickW < this.width + brickW; col++) {
        const x = col * brickW + offset;
        const shade = 20 + Math.floor(Math.random() * 14);
        const warmTint = Math.floor(Math.random() * 6);
        bctx.fillStyle = `rgb(${shade + warmTint}, ${shade - 2}, ${shade + 1})`;
        bctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);

        // Subtle stone bevel highlight
        bctx.fillStyle = "rgba(255, 225, 195, 0.035)";
        bctx.fillRect(x + 2, y + 2, brickW - 4, 3);
        // Bottom shadow mortar
        bctx.fillStyle = "rgba(0, 0, 0, 0.32)";
        bctx.fillRect(x + 2, y + brickH - 5, brickW - 4, 3);
      }
    }

    // Recessed stone arches along upper wall
    const archSpan = 280;
    const archCount = Math.ceil(this.width / archSpan) + 1;
    bctx.save();
    for (let i = 0; i < archCount; i++) {
      const cx = i * archSpan + archSpan * 0.5 - 40;
      const topY = 92;
      const aw = 148;
      const ah = this.height * 0.55;
      bctx.fillStyle = "rgba(6, 4, 6, 0.42)";
      bctx.beginPath();
      bctx.moveTo(cx - aw / 2, topY + ah);
      bctx.lineTo(cx - aw / 2, topY + 60);
      bctx.arc(cx, topY + 60, aw / 2, Math.PI, 0, false);
      bctx.lineTo(cx + aw / 2, topY + ah);
      bctx.closePath();
      bctx.fill();

      bctx.strokeStyle = "rgba(90, 74, 66, 0.25)";
      bctx.lineWidth = 4;
      bctx.stroke();
    }
    bctx.restore();

    // Industrial iron pillars
    const pillarPositions = [0.06, 0.94];
    for (const frac of pillarPositions) {
      const px = this.width * frac - 16;
      const pGrad = bctx.createLinearGradient(px, 0, px + 32, 0);
      pGrad.addColorStop(0, "#121014");
      pGrad.addColorStop(0.35, "#2b252a");
      pGrad.addColorStop(0.7, "#1e1a1e");
      pGrad.addColorStop(1, "#0d0b0f");
      bctx.fillStyle = pGrad;
      bctx.fillRect(px, 0, 32, this.height);

      // Pillar rivets
      bctx.fillStyle = "rgba(180, 150, 130, 0.28)";
      for (let ry = 28; ry < this.height; ry += 56) {
        bctx.beginPath();
        bctx.arc(px + 8, ry, 2.2, 0, Math.PI * 2);
        bctx.arc(px + 24, ry, 2.2, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    // Horizontal industrial iron pipes near ceiling
    const pipeY = 38;
    const pipeGrad = bctx.createLinearGradient(0, pipeY, 0, pipeY + 14);
    pipeGrad.addColorStop(0, "#3a3234");
    pipeGrad.addColorStop(0.45, "#221c1e");
    pipeGrad.addColorStop(1, "#0e0a0c");
    bctx.fillStyle = pipeGrad;
    bctx.fillRect(0, pipeY, this.width, 14);
    for (let x = 90; x < this.width; x += 180) {
      bctx.fillStyle = "#3a2f2e";
      bctx.fillRect(x, pipeY - 3, 12, 20);
    }

    // Lower metal walkway platform
    const platY = this.height - 62;
    const platGrad = bctx.createLinearGradient(0, platY, 0, platY + 20);
    platGrad.addColorStop(0, "#3d3538");
    platGrad.addColorStop(0.3, "#251f22");
    platGrad.addColorStop(1, "#120e10");
    bctx.fillStyle = platGrad;
    bctx.fillRect(0, platY, this.width, 20);

    // Metal grating diagonal pattern
    bctx.strokeStyle = "rgba(255, 190, 130, 0.08)";
    bctx.lineWidth = 1.5;
    for (let x = 0; x < this.width + 30; x += 22) {
      bctx.beginPath();
      bctx.moveTo(x, platY + 2);
      bctx.lineTo(x + 12, platY + 18);
      bctx.stroke();
    }

    // Platform rivets
    bctx.fillStyle = "rgba(210, 170, 140, 0.3)";
    for (let x = 20; x < this.width; x += 64) {
      bctx.beginPath();
      bctx.arc(x, platY + 10, 2.2, 0, Math.PI * 2);
      bctx.fill();
    }

    // Elevated side metal balconies
    const drawBalcony = (x, y, w) => {
      bctx.fillStyle = "#241f22";
      bctx.fillRect(x, y, w, 12);
      bctx.fillStyle = "rgba(255, 180, 110, 0.14)";
      bctx.fillRect(x, y, w, 2);
      // Railing posts
      bctx.fillStyle = "#191518";
      for (let rx = x + 10; rx < x + w; rx += 36) {
        bctx.fillRect(rx, y - 22, 4, 22);
      }
      bctx.fillRect(x, y - 22, w, 3);
    };
    drawBalcony(0, this.height * 0.34, Math.min(200, this.width * 0.2));
    drawBalcony(
      this.width - Math.min(200, this.width * 0.2),
      this.height * 0.34,
      Math.min(200, this.width * 0.2)
    );

    // Charcoal ash floor base
    const floorGrad = bctx.createLinearGradient(0, this.height - 44, 0, this.height);
    floorGrad.addColorStop(0, "#140e0e");
    floorGrad.addColorStop(1, "#0a0707");
    bctx.fillStyle = floorGrad;
    bctx.fillRect(0, this.height - 44, this.width, 44);

    // Heavy soot vignette
    const vig = bctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.5,
      Math.min(this.width, this.height) * 0.25,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.72
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(0, 0, 0, 0.62)");
    bctx.fillStyle = vig;
    bctx.fillRect(0, 0, this.width, this.height);

    this.bgDirty = false;
  }

  update(dt, time, particles) {
    // Rising soot & warm ember motes
    for (const sp of this.specks) {
      sp.y -= sp.speed * dt;
      if (sp.y < -6) {
        sp.y = this.height + 6;
        sp.x = rand(0, this.width);
      }
    }

    // Furnace sparks and heat embers
    for (const v of this.vents) {
      if (Math.random() < dt * 8) {
        const angle = rand(0, Math.PI * 2);
        const rad = rand(0, v.coreRadius);
        particles.spawn({
          x: v.x + Math.cos(angle) * rad,
          y: v.y + Math.sin(angle) * rad,
          vx: rand(-16, 16),
          vy: rand(-68, -28),
          life: rand(0.55, 1.2),
          size: rand(1.8, 4.2),
          color: Math.random() < 0.5 ? "#ff9f43" : "#ffd166",
          glow: true,
          drag: 0.99,
        });
      }
    }

    // Spores drift
    for (const s of this.spores) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.phase += dt * 3;
      if (s.x < 24 || s.x > this.width - 24) s.vx *= -1;
      if (s.y < 24 || s.y > this.height - 24) s.vy *= -1;
    }

    // Cryos drift
    for (let i = this.cryos.length - 1; i >= 0; i--) {
      const c = this.cryos[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.rotSpeed * dt;
      if (
        c.x < -80 ||
        c.x > this.width + 80 ||
        c.y < -80 ||
        c.y > this.height + 80
      ) {
        this.cryos.splice(i, 1);
      }
    }
  }

  drawBellowsSilhouette(ctx, time) {
    const pump = Math.sin(time * 2.1) * 0.5 + 0.5;
    const bx = this.width * 0.14;
    const by = this.height - 96;
    const w = 96;
    const h = 28 + pump * 16;

    ctx.save();
    ctx.globalAlpha = 0.5;
    // Leather accordion bellows
    ctx.fillStyle = "#2d1d18";
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + w, by - h * 0.55);
    ctx.lineTo(bx + w, by + h * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#5c3b2e";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Nozzle
    ctx.fillStyle = "#3a3234";
    ctx.fillRect(bx - 18, by - 4, 20, 8);
    ctx.restore();
  }

  draw(ctx, time, parallaxX = 0, parallaxY = 0) {
    if (this.bgDirty) {
      this.buildBackground();
    }
    ctx.save();
    ctx.translate(parallaxX * 0.4, parallaxY * 0.4);
    ctx.drawImage(this.bgCanvas, 0, 0);
    ctx.restore();

    // Swaying hanging iron chains
    ctx.save();
    ctx.strokeStyle = "rgba(70, 58, 56, 0.55)";
    ctx.lineWidth = 3;
    for (const ch of this.chains) {
      const sway = Math.sin(time * ch.swaySpeed + ch.phase) * 8;
      ctx.beginPath();
      ctx.moveTo(ch.x, 0);
      ctx.quadraticCurveTo(ch.x + sway * 0.5, ch.length * 0.5, ch.x + sway, ch.length);
      ctx.stroke();

      // Hook at bottom
      ctx.fillStyle = "#3d3130";
      ctx.beginPath();
      ctx.arc(ch.x + sway, ch.length + 5, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Pumping bellows silhouette in background
    this.drawBellowsSilhouette(ctx, time);

    // Cooling charcoal ember beds along floor
    for (const bed of this.charcoalBeds) {
      const glow = 0.25 + (Math.sin(time * 1.8 + bed.phase) * 0.5 + 0.5) * 0.65 * bed.heat;
      ctx.fillStyle = "#1a1312";
      ctx.beginPath();
      ctx.ellipse(bed.x, bed.y, bed.w * 0.5, bed.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, ${Math.floor(75 + glow * 85)}, 28, ${glow * 0.65})`;
      ctx.beginPath();
      ctx.ellipse(bed.x, bed.y, bed.w * 0.36, bed.h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating soot & warm ember motes
    for (const sp of this.specks) {
      ctx.fillStyle = sp.warm
        ? `rgba(255, 168, 76, ${sp.alpha})`
        : `rgba(190, 180, 195, ${sp.alpha * 0.6})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing furnaces (heat zones)
    for (const v of this.vents) {
      const pulse = 1 + Math.sin(time * v.pulseSpeed + v.phase) * 0.06;
      const outerR = v.radius * pulse;

      // Warm radial firelight glow
      const grad = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, outerR);
      grad.addColorStop(0, "rgba(255, 204, 92, 0.62)");
      grad.addColorStop(0.3, "rgba(255, 114, 34, 0.3)");
      grad.addColorStop(0.7, "rgba(220, 62, 18, 0.09)");
      grad.addColorStop(1, "rgba(220, 62, 18, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(v.x, v.y, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dashed heat boundary ring
      ctx.save();
      ctx.strokeStyle = "rgba(255, 168, 76, 0.2)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Iron furnace ring housing
      const coreR = v.coreRadius;
      ctx.fillStyle = "#261d1c";
      ctx.beginPath();
      ctx.arc(v.x, v.y, coreR + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#4c3b36";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Molten furnace grate core
      const coreGrad = ctx.createRadialGradient(v.x, v.y, 2, v.x, v.y, coreR);
      coreGrad.addColorStop(0, "#fff5cc");
      coreGrad.addColorStop(0.45, "#ff7b2e");
      coreGrad.addColorStop(1, "#5c1b0c");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(v.x, v.y, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Iron cross-grate bars over furnace
      ctx.save();
      ctx.strokeStyle = "rgba(28, 18, 16, 0.72)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(v.x - coreR, v.y);
      ctx.lineTo(v.x + coreR, v.y);
      ctx.moveTo(v.x, v.y - coreR);
      ctx.lineTo(v.x, v.y + coreR);
      ctx.stroke();
      ctx.restore();
    }

    // Ember spores
    for (const s of this.spores) {
      const bob = 1 + Math.sin(s.phase) * 0.14;
      const r = s.r * bob;
      ctx.save();
      ctx.shadowColor = "#ff9f43";
      ctx.shadowBlur = 14;
      const sg = ctx.createRadialGradient(s.x - r * 0.2, s.y - r * 0.2, 1, s.x, s.y, r);
      sg.addColorStop(0, "#fff5cc");
      sg.addColorStop(0.5, "#ffd166");
      sg.addColorStop(1, "#ff6b2b");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Cryo-drifters (cold draft shards)
    for (const c of this.cryos) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.shadowColor = "#64d8ff";
      ctx.shadowBlur = 16;

      ctx.beginPath();
      for (let i = 0; i < c.sides; i++) {
        const a = (i / c.sides) * Math.PI * 2;
        const rad = i % 2 === 0 ? c.r * 1.15 : c.r * 0.68;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, c.r * 1.15);
      cg.addColorStop(0, "#e6fbff");
      cg.addColorStop(0.55, "#5bd0ff");
      cg.addColorStop(1, "#1e6f9f");
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = "rgba(220, 248, 255, 0.7)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }
}
