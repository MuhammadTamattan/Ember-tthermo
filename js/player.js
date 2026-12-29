import { CONFIG } from "./config.js";
import { clamp, lerp, normalize } from "./utils.js";

export class Player {
  constructor(x, y) {
    this.reset(x, y);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.r = CONFIG.PLAYER_RADIUS;
    this.temp = CONFIG.TEMP_START;
    this.facing = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0;
    this.wobblePhase = 0;
    this.tail = [];
    for (let i = 0; i < 6; i++) {
      this.tail.push({ x, y });
    }
  }

  isOptimal() {
    return this.temp >= CONFIG.TEMP_OPTIMAL_LOW && this.temp <= CONFIG.TEMP_OPTIMAL_HIGH;
  }

  isDashing() {
    return this.dashTimer > 0;
  }

  tryDash(dirX, dirY, particles, audio) {
    if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
    const dir = dirX !== 0 || dirY !== 0 ? normalize(dirX, dirY) : { x: Math.cos(this.facing), y: Math.sin(this.facing) };
    this.vx = dir.x * CONFIG.DASH_SPEED;
    this.vy = dir.y * CONFIG.DASH_SPEED;
    this.facing = Math.atan2(dir.y, dir.x);
    this.dashTimer = CONFIG.DASH_DURATION;
    this.dashCooldown = CONFIG.DASH_COOLDOWN;
    this.temp = clamp(this.temp - CONFIG.DASH_TEMP_COST, CONFIG.TEMP_MIN, CONFIG.TEMP_MAX);
    particles.burst(this.x, this.y, 16, "#ffd166", 70, 220, 4);
    audio.playDash();
    return true;
  }

  update(dt, inputDir, world, particles, coolRate = CONFIG.AMBIENT_COOL_RATE) {
    this.wobblePhase += dt * 7;

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      particles.spawn({
        x: this.x + (Math.random() - 0.5) * 10,
        y: this.y + (Math.random() - 0.5) * 10,
        vx: -this.vx * 0.12,
        vy: -this.vy * 0.12,
        life: 0.28,
        size: 6,
        color: "#ff9f43",
        glow: true,
        drag: 0.9,
      });
    } else {
      const targetVx = inputDir.x * CONFIG.PLAYER_SPEED;
      const targetVy = inputDir.y * CONFIG.PLAYER_SPEED;
      const accel = inputDir.x !== 0 || inputDir.y !== 0 ? CONFIG.PLAYER_ACCEL : CONFIG.PLAYER_DRAG;
      const t = Math.min(1, accel * dt);
      this.vx = lerp(this.vx, targetVx, t);
      this.vy = lerp(this.vy, targetVy, t);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Keep inside viewport bounds
    this.x = clamp(this.x, this.r + 6, world.width - this.r - 6);
    this.y = clamp(this.y, this.r + 6, world.height - this.r - 6);

    if (Math.hypot(this.vx, this.vy) > 12) {
      this.facing = Math.atan2(this.vy, this.vx);
    }

    // Trailing flagella segments
    if (this.tail.length > 0) {
      this.tail[0].x = lerp(this.tail[0].x, this.x, Math.min(1, dt * 18));
      this.tail[0].y = lerp(this.tail[0].y, this.y, Math.min(1, dt * 18));
      for (let i = 1; i < this.tail.length; i++) {
        this.tail[i].x = lerp(this.tail[i].x, this.tail[i - 1].x, Math.min(1, dt * 14));
        this.tail[i].y = lerp(this.tail[i].y, this.tail[i - 1].y, Math.min(1, dt * 14));
      }
    }

    // Temperature physics
    const heatFactor = world.getHeatFactor(this.x, this.y);
    const deltaTemp = (heatFactor * CONFIG.VENT_HEAT_RATE - coolRate) * dt;
    this.temp = clamp(this.temp + deltaTemp, CONFIG.TEMP_MIN, CONFIG.TEMP_MAX);
  }

  draw(ctx) {
    const heatT = clamp(this.temp / CONFIG.TEMP_MAX, 0, 1);
    const optimal = this.isOptimal();

    // Dynamic palette shifting with temperature
    const outerColor = heatT > 0.38 ? (optimal ? "#ffd166" : "#ff7b2e") : "#64d8ff";
    const midColor = heatT > 0.38 ? "#ff6b2b" : "#3a9ec9";
    const coreColor = heatT > 0.38 ? "#fff7d6" : "#dcf8ff";

    // Draw trailing flagella
    ctx.save();
    for (let i = this.tail.length - 1; i >= 0; i--) {
      const seg = this.tail[i];
      const frac = 1 - i / this.tail.length;
      ctx.fillStyle = outerColor;
      ctx.globalAlpha = frac * 0.28;
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, this.r * (0.35 + frac * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Main microbe body
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.facing);

    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    ctx.shadowColor = outerColor;
    ctx.shadowBlur = optimal ? 26 : 16;

    // Undulating organic membrane
    ctx.beginPath();
    const lobes = 12;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const wobble = Math.sin(a * 3 + this.wobblePhase) * 2.2;
      const rad = this.r + wobble;
      const px = Math.cos(a) * rad * 1.12;
      const py = Math.sin(a) * rad * 0.96;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const grad = ctx.createRadialGradient(4, 0, 2, 0, 0, this.r * 1.15);
    grad.addColorStop(0, coreColor);
    grad.addColorStop(0.55, outerColor);
    grad.addColorStop(1, midColor);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner nucleus
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(5, 0, this.r * 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
