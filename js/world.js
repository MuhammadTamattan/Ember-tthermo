import { CONFIG } from "./config.js";
import { dist, rand } from "./utils.js";

export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.vents = [];
    this.spores = [];
    this.cryos = [];
    this.specks = [];
    this.initSpecks();
    this.generateVents();
  }

  resize(width, height) {
    const sx = this.width ? width / this.width : 1;
    const sy = this.height ? height / this.height : 1;
    this.width = width;
    this.height = height;

    for (const v of this.vents) {
      v.x = Math.min(width - 70, Math.max(70, v.x * sx));
      v.y = Math.min(height - 70, Math.max(70, v.y * sy));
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
  }

  initSpecks() {
    this.specks = [];
    for (let i = 0; i < CONFIG.BG_SPECKS; i++) {
      this.specks.push({
        x: rand(0, this.width),
        y: rand(0, this.height),
        r: rand(0.8, 2.2),
        speed: rand(8, 24),
        alpha: rand(0.12, 0.38),
      });
    }
  }

  generateVents() {
    this.vents = [];
    const targetCount = Math.min(
      CONFIG.VENT_COUNT_MAX,
      Math.max(CONFIG.VENT_COUNT_MIN, Math.round((this.width * this.height) / 280000))
    );
    const pad = 110;
    let attempts = 0;
    while (this.vents.length < targetCount && attempts < 80) {
      attempts++;
      const radius = rand(CONFIG.VENT_MIN_RADIUS, CONFIG.VENT_MAX_RADIUS);
      const x = rand(pad, Math.max(pad + 1, this.width - pad));
      const y = rand(pad, Math.max(pad + 1, this.height - pad));
      const overlaps = this.vents.some((v) => dist(x, y, v.x, v.y) < v.radius + radius + 70);
      if (!overlaps) {
        this.vents.push({
          x,
          y,
          radius,
          coreRadius: rand(18, 26),
          phase: rand(0, Math.PI * 2),
          pulseSpeed: rand(1.4, 2.2),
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

  update(dt, time, particles) {
    // Background specks drift upward gently
    for (const sp of this.specks) {
      sp.y -= sp.speed * dt;
      if (sp.y < -6) {
        sp.y = this.height + 6;
        sp.x = rand(0, this.width);
      }
    }

    // Vent ambient bubbles
    for (const v of this.vents) {
      if (Math.random() < dt * 7) {
        const angle = rand(0, Math.PI * 2);
        const rad = rand(0, v.coreRadius);
        particles.spawn({
          x: v.x + Math.cos(angle) * rad,
          y: v.y + Math.sin(angle) * rad,
          vx: rand(-12, 12),
          vy: rand(-55, -24),
          life: rand(0.6, 1.25),
          size: rand(2, 4.5),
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

  draw(ctx, time) {
    // Deep abyss gradient
    const bg = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.55,
      40,
      this.width * 0.5,
      this.height * 0.55,
      Math.max(this.width, this.height) * 0.78
    );
    bg.addColorStop(0, "#101b30");
    bg.addColorStop(0.6, "#090f1d");
    bg.addColorStop(1, "#050810");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle deep-sea specks
    for (const sp of this.specks) {
      ctx.fillStyle = `rgba(180, 210, 255, ${sp.alpha})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hydrothermal vents
    for (const v of this.vents) {
      const pulse = 1 + Math.sin(time * v.pulseSpeed + v.phase) * 0.06;
      const outerR = v.radius * pulse;

      // Thermal glow field
      const grad = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, outerR);
      grad.addColorStop(0, "rgba(255, 196, 86, 0.58)");
      grad.addColorStop(0.28, "rgba(255, 118, 40, 0.28)");
      grad.addColorStop(0.7, "rgba(255, 84, 30, 0.08)");
      grad.addColorStop(1, "rgba(255, 84, 30, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(v.x, v.y, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dashed boundary ring
      ctx.save();
      ctx.strokeStyle = "rgba(255, 168, 76, 0.16)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Vent chimney core
      const coreGrad = ctx.createRadialGradient(v.x, v.y, 2, v.x, v.y, v.coreRadius);
      coreGrad.addColorStop(0, "#fff2c2");
      coreGrad.addColorStop(0.45, "#ff7b2e");
      coreGrad.addColorStop(1, "#3b1b12");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.coreRadius, 0, Math.PI * 2);
      ctx.fill();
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

    // Cryo-drifters (icy shard hazards)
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
