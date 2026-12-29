import { Game } from "./game.js";

const canvas = document.getElementById("game-canvas");

const elements = {
  hud: document.getElementById("hud"),
  hudScore: document.getElementById("hud-score"),
  hudBest: document.getElementById("hud-best"),
  hudMult: document.getElementById("hud-mult"),
  hudEnergy: document.getElementById("hud-energy"),
  hudActivations: document.getElementById("hud-activations"),
  multBox: document.getElementById("multiplier-box"),
  hudTempText: document.getElementById("hud-temp-text"),
  hudTempFill: document.getElementById("hud-temp-fill"),
  hudDashText: document.getElementById("hud-dash-text"),
  hudDashFill: document.getElementById("hud-dash-fill"),
  btnMute: document.getElementById("btn-mute"),
  btnPause: document.getElementById("btn-pause"),
  overlayMenu: document.getElementById("overlay-menu"),
  overlayInstructions: document.getElementById("overlay-instructions"),
  overlayPause: document.getElementById("overlay-pause"),
  overlayGameOver: document.getElementById("overlay-gameover"),
  btnStart: document.getElementById("btn-start"),
  btnInstructions: document.getElementById("btn-instructions"),
  btnInstructionsBack: document.getElementById("btn-instructions-back"),
  btnResume: document.getElementById("btn-resume"),
  btnRestartPause: document.getElementById("btn-restart-pause"),
  btnMenuPause: document.getElementById("btn-menu-pause"),
  btnRetry: document.getElementById("btn-retry"),
  btnMenuOver: document.getElementById("btn-menu-over"),
  levelButtons: document.querySelectorAll(".level-btn"),
  overScore: document.getElementById("over-score"),
  overBest: document.getElementById("over-best"),
  overTime: document.getElementById("over-time"),
  overSpores: document.getElementById("over-spores"),
};

const ui = {
  showMenu() {
    elements.hud.classList.add("hidden");
    elements.overlayMenu.classList.remove("hidden");
    elements.overlayInstructions.classList.add("hidden");
    elements.overlayPause.classList.add("hidden");
    elements.overlayGameOver.classList.add("hidden");
  },
  showPlaying() {
    elements.hud.classList.remove("hidden");
    elements.overlayMenu.classList.add("hidden");
    elements.overlayInstructions.classList.add("hidden");
    elements.overlayPause.classList.add("hidden");
    elements.overlayGameOver.classList.add("hidden");
  },
  showPause() {
    elements.overlayPause.classList.remove("hidden");
  },
  showGameOver({ score, best, time, spores }) {
    elements.overScore.textContent = score;
    elements.overBest.textContent = best;
    elements.overTime.textContent = `${time}s`;
    elements.overSpores.textContent = spores;
    elements.overlayGameOver.classList.remove("hidden");
  },
  updateBest(best) {
    elements.hudBest.textContent = best;
  },
  updateHud({ score, best, temp, optimal, dashRatio, dashReady, energy = 0, activations = 0 }) {
    elements.hudScore.textContent = score;
    elements.hudBest.textContent = best;
    elements.hudMult.textContent = optimal ? "2x" : "1x";
    if (elements.hudEnergy) elements.hudEnergy.textContent = `${energy}%`;
    if (elements.hudActivations) elements.hudActivations.textContent = activations;
    elements.multBox.classList.toggle("optimal", optimal);
    elements.hudTempText.textContent = `${Math.round(temp)}°C`;
    elements.hudTempFill.style.width = `${temp}%`;
    elements.hudDashFill.style.width = `${dashRatio * 100}%`;
    elements.hudDashText.textContent = dashReady ? "READY" : "CHARGING";
  },
  setMuted(muted) {
    elements.btnMute.textContent = muted ? "🔇" : "🔊";
  },
};

const game = new Game(canvas, ui);

// UI buttons
elements.btnStart.addEventListener("click", () => game.start());
elements.btnInstructions.addEventListener("click", () => {
  elements.overlayMenu.classList.add("hidden");
  elements.overlayInstructions.classList.remove("hidden");
});
elements.btnInstructionsBack.addEventListener("click", () => {
  elements.overlayInstructions.classList.add("hidden");
  elements.overlayMenu.classList.remove("hidden");
});
elements.btnRetry.addEventListener("click", () => game.start());
elements.btnMenuOver.addEventListener("click", () => game.returnToMenu());
elements.btnResume.addEventListener("click", () => game.togglePause());
elements.btnRestartPause.addEventListener("click", () => game.start());
elements.btnMenuPause.addEventListener("click", () => game.returnToMenu());
elements.btnPause.addEventListener("click", () => game.togglePause());
elements.btnMute.addEventListener("click", () => game.toggleMute());

elements.levelButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    elements.levelButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    game.setLevel(btn.dataset.level);
  });
});

// Resize
window.addEventListener("resize", () => game.resize());

// Auto-pause when tab is hidden
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") {
    game.togglePause();
  }
});

// Keyboard controls
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  game.keys.add(e.code);

  if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
    game.triggerDash();
  } else if (e.code === "KeyE") {
    game.stokeNearbyVent();
  } else if (e.code === "KeyP" || e.code === "Escape") {
    game.togglePause();
  } else if (e.code === "KeyM") {
    game.toggleMute();
  }
});

window.addEventListener("keyup", (e) => {
  game.keys.delete(e.code);
});

// Pointer / touch controls
canvas.addEventListener("pointermove", (e) => {
  game.pointer.active = true;
  game.pointer.x = e.clientX;
  game.pointer.y = e.clientY;
});

canvas.addEventListener("pointerleave", () => {
  game.pointer.active = false;
});

canvas.addEventListener("pointerdown", (e) => {
  game.pointer.active = true;
  game.pointer.x = e.clientX;
  game.pointer.y = e.clientY;
  if (game.state === "playing") {
    game.triggerDash();
  }
});

game.run();
