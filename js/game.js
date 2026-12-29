import { CONFIG, LEVELS } from "./config.js";
import { AudioEngine } from "./audio.js";
import { ParticleSystem } from "./particles.js";
import { Player } from "./player.js";
import { World } from "./world.js";
import { clamp, dist, normalize } from "./utils.js";

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.audio = new AudioEngine();
    this.particles = new ParticleSystem();
    this.world = new World(this.width, this.height);
    this.player = new Player(this.width / 2, this.height / 2);

    this.state = "menu"; // "menu" | "playing" | "paused" | "gameover"
    this.level = LEVELS.cinder;
    this.score = 0;
    this.bestScore = Number(localStorage.getItem(CONFIG.STORAGE_KEY) || 0);
    this.sporesCollected = 0;
    this.storedEnergy = 0;
    this.maxEnergy = 100;
    this.activations = 0;
    this.elapsed = 0;
    this.time = 0;
    this.sporeTimer = 0;
    this.cryoTimer = 0;
    this.shakeTimer = 0;

    this.keys = new Set();
    this.pointer = { active: false, x: this.width / 2, y: this.height / 2 };

    this.rafId = null;
    this.lastFrame = 0;

    this.resize();
    this.ui.updateBest(this.bestScore);
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.world.resize(this.width, this.height);
    this.player.x = clamp(this.player.x, 30, this.width - 30);
    this.player.y = clamp(this.player.y, 30, this.height - 30);
  }

  setLevel(levelId) {
    if (LEVELS[levelId]) {
      this.level = LEVELS[levelId];
    }
  }

  returnToMenu() {
    this.state = "menu";
    this.world.clearEntities();
    this.particles.clear();
    this.ui.showMenu();
  }

  start() {
    this.audio.unlock();
    this.audio.playStart();
    this.state = "playing";
    this.score = 0;
    this.sporesCollected = 0;
    this.storedEnergy = 0;
    this.activations = 0;
    this.elapsed = 0;
    this.sporeTimer = 0;
    this.cryoTimer = 1.2;
    this.shakeTimer = 0;

    this.particles.clear();
    this.world.generateVents(this.level.id);
    this.world.lockDoors();
    this.world.clearEntities();
    this.player.reset(this.width / 2, this.height / 2);

    for (let i = 0; i < 6; i++) {
      this.world.spawnSpore();
    }

    this.ui.showPlaying();
    this.syncHud();
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.ui.showPause();
    } else if (this.state === "paused") {
      this.state = "playing";
      this.ui.showPlaying();
    }
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.ui.setMuted(muted);
  }

  triggerDash() {
    if (this.state !== "playing") return;
    this.audio.unlock();
    const dir = this.getInputDirection();
    this.player.tryDash(dir.x, dir.y, this.particles, this.audio);
  }

  stokeNearbyVent() {
    if (this.state !== "playing") return;
    const vent = this.world.getNearestVent(this.player.x, this.player.y);
    if (vent && this.world.stokeVent(vent, 42, this.particles)) {
      this.audio.unlock();
      this.audio.playSpore(true);
      this.score += 20;
    }
  }

  getInputDirection() {
    let x = 0;
    let y = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;

    if (x !== 0 || y !== 0) {
      return normalize(x, y);
    }

    if (this.pointer.active) {
      const dx = this.pointer.x - this.player.x;
      const dy = this.pointer.y - this.player.y;
      if (Math.hypot(dx, dy) > 12) {
        return normalize(dx, dy);
      }
    }

    return { x: 0, y: 0 };
  }

  run() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.lastFrame = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  update(dt) {
    this.time += dt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Keep background world alive on menu screen
    if (this.state === "menu") {
      this.world.update(dt, this.time, this.particles);
      this.particles.update(dt);
      return;
    }

    if (this.state !== "playing") {
      this.particles.update(dt);
      return;
    }

    this.elapsed += dt;
    const difficulty = Math.min(3.5, this.elapsed / 30);

    // Spawning
    this.sporeTimer -= dt;
    if (this.sporeTimer <= 0) {
      this.world.spawnSpore();
      this.sporeTimer = CONFIG.SPORE_SPAWN_INTERVAL;
    }

    this.cryoTimer -= dt;
    if (this.cryoTimer <= 0) {
      this.world.spawnCryo(this.player, difficulty);
      this.cryoTimer = Math.max(
        CONFIG.CRYO_SPAWN_INTERVAL_MIN,
        this.level.cryoIntervalBase - difficulty * 0.42
      );
    }

    const inputDir = this.getInputDirection();
    this.player.update(dt, inputDir, this.world, this.particles, this.level.coolRate);
    this.world.update(dt, this.time, this.particles);
    this.particles.update(dt);

    // Multiplier & passive survival score
    const optimal = this.player.isOptimal();
    const mult = (optimal ? CONFIG.OPTIMAL_MULTIPLIER : 1) * this.level.scoreBonus;
    this.score += CONFIG.SURVIVAL_POINTS_PER_SEC * mult * dt;

    // Harvest Cinder Hearth Thermopile heat gradient for bonus energy & score
    const harvested = this.world.harvestThermopile(
      this.player.x,
      this.player.y,
      dt,
      this.particles
    );
    if (harvested > 0) {
      this.storedEnergy = Math.min(this.maxEnergy, this.storedEnergy + harvested * 1.4);
      this.score += harvested * 4.5 * mult;
      this.player.dashCooldown = Math.max(0, this.player.dashCooldown - dt * 1.4);
      if (this.storedEnergy >= this.maxEnergy) {
        this.storedEnergy = 0;
        this.activations += 1;
        this.world.unlockDoors();
        this.score += 200 * mult;
        this.player.temp = clamp(this.player.temp + 18, CONFIG.TEMP_MIN, CONFIG.TEMP_MAX);
        this.particles.burst(this.player.x, this.player.y, 24, "#ffd166", 70, 240, 4.5);
        this.audio.playSpore(true);
      }
    }

    // Collect spores
    for (let i = this.world.spores.length - 1; i >= 0; i--) {
      const s = this.world.spores[i];
      if (dist(this.player.x, this.player.y, s.x, s.y) < this.player.r + s.r + 4) {
        this.world.spores.splice(i, 1);
        this.sporesCollected += 1;
        this.score += CONFIG.SPORE_BASE_POINTS * mult;
        this.player.temp = clamp(
          this.player.temp + CONFIG.SPORE_TEMP_GAIN,
          CONFIG.TEMP_MIN,
          CONFIG.TEMP_MAX
        );
        this.particles.burst(s.x, s.y, 12, "#ffd166", 45, 160, 3.5);
        this.audio.playSpore(optimal);
      }
    }

    // Collide with cryo-drifters
    for (let i = this.world.cryos.length - 1; i >= 0; i--) {
      const c = this.world.cryos[i];
      if (dist(this.player.x, this.player.y, c.x, c.y) < this.player.r + c.r * 0.85) {
        if (this.player.isDashing()) {
          // Shatter cryo when dashing!
          this.particles.burst(c.x, c.y, 18, "#8be9ff", 80, 220, 4);
          this.score += 75 * mult;
          this.world.cryos.splice(i, 1);
          this.audio.playSpore(true);
        } else if (this.player.invulnTimer <= 0) {
          this.player.temp = clamp(
            this.player.temp - CONFIG.CRYO_TEMP_DAMAGE,
            CONFIG.TEMP_MIN,
            CONFIG.TEMP_MAX
          );
          this.player.invulnTimer = 0.85;
          this.shakeTimer = 0.22;
          this.particles.burst(this.player.x, this.player.y, 16, "#64d8ff", 60, 190, 4);
          this.world.cryos.splice(i, 1);
          this.audio.playHit();
        }
      }
    }

    // Check game over
    if (this.player.temp <= 0) {
      this.endGame();
      return;
    }

    this.syncHud();
  }

  endGame() {
    this.state = "gameover";
    const finalScore = Math.floor(this.score);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      localStorage.setItem(CONFIG.STORAGE_KEY, String(this.bestScore));
    }
    this.particles.burst(this.player.x, this.player.y, 28, "#64d8ff", 40, 220, 4.5);
    this.audio.playGameOver();
    this.ui.showGameOver({
      score: finalScore,
      best: this.bestScore,
      time: Math.floor(this.elapsed),
      spores: this.sporesCollected,
    });
  }

  syncHud() {
    const optimal = this.player.isOptimal();
    const dashReady = 1 - this.player.dashCooldown / CONFIG.DASH_COOLDOWN;
    this.ui.updateHud({
      score: Math.floor(this.score),
      best: Math.max(this.bestScore, Math.floor(this.score)),
      temp: this.player.temp,
      optimal,
      dashRatio: clamp(dashReady, 0, 1),
      dashReady: this.player.dashCooldown <= 0,
      energy: Math.round(this.storedEnergy),
      activations: this.activations,
    });
  }

  render() {
    this.ctx.save();
    if (this.shakeTimer > 0) {
      const mag = this.shakeTimer * 26;
      this.ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const px = ((this.player.x / Math.max(1, this.width)) - 0.5) * -14;
    const py = ((this.player.y / Math.max(1, this.height)) - 0.5) * -10;
    this.world.draw(this.ctx, this.time, px, py);
    this.particles.draw(this.ctx);

    if (this.state === "playing" || this.state === "paused") {
      this.player.draw(this.ctx);

      // Show interactive stoke prompt when near a cooling furnace
      const nearby = this.world.getNearestVent(this.player.x, this.player.y);
      if (nearby && nearby.temp < 72 && this.state === "playing") {
        this.ctx.save();
        this.ctx.font = "700 11px Inter, Segoe UI, sans-serif";
        this.ctx.textAlign = "center";
        this.ctx.fillStyle = "rgba(10, 14, 22, 0.78)";
        this.ctx.fillRect(nearby.x - 36, nearby.y - nearby.coreRadius - 32, 72, 20);
        this.ctx.strokeStyle = "rgba(255, 209, 102, 0.75)";
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(nearby.x - 36, nearby.y - nearby.coreRadius - 32, 72, 20);
        this.ctx.fillStyle = "#ffd166";
        this.ctx.fillText("[E] STOKE", nearby.x, nearby.y - nearby.coreRadius - 18);
        this.ctx.restore();
      }
    }

    this.ctx.restore();
  }
}
