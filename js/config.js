export const CONFIG = {
  // Temperature scale (0 - 100°C normalized)
  TEMP_MIN: 0,
  TEMP_MAX: 100,
  TEMP_START: 68,
  TEMP_OPTIMAL_LOW: 45,
  TEMP_OPTIMAL_HIGH: 85,
  AMBIENT_COOL_RATE: 3.6, // per second in open abyss
  VENT_HEAT_RATE: 18.0, // max per second at vent core

  // Player physics
  PLAYER_RADIUS: 18,
  PLAYER_SPEED: 290,
  PLAYER_ACCEL: 14,
  PLAYER_DRAG: 5.5,
  DASH_SPEED: 760,
  DASH_DURATION: 0.2,
  DASH_COOLDOWN: 2.2,
  DASH_TEMP_COST: 4,

  // Scoring
  SURVIVAL_POINTS_PER_SEC: 10,
  SPORE_BASE_POINTS: 50,
  OPTIMAL_MULTIPLIER: 2,

  // World entities
  VENT_COUNT_MIN: 3,
  VENT_COUNT_MAX: 5,
  VENT_MIN_RADIUS: 78,
  VENT_MAX_RADIUS: 120,
  MAX_SPORES: 10,
  SPORE_SPAWN_INTERVAL: 1.1,
  CRYO_SPAWN_INTERVAL_BASE: 2.1,
  CRYO_SPAWN_INTERVAL_MIN: 0.65,
  CRYO_TEMP_DAMAGE: 18,
  SPORE_TEMP_GAIN: 9,

  // Visuals
  BG_SPECKS: 75,
  MAX_PARTICLES: 260,
  STORAGE_KEY: "ember_thermophile_best_score",
};

export const LEVELS = {
  cinder: {
    id: "cinder",
    label: "Cinder Hall",
    coolRate: 3.0,
    cryoIntervalBase: 2.5,
    scoreBonus: 1.0,
  },
  foundry: {
    id: "foundry",
    label: "Bellows Foundry",
    coolRate: 3.8,
    cryoIntervalBase: 1.9,
    scoreBonus: 1.35,
  },
  inferno: {
    id: "inferno",
    label: "Inferno Core",
    coolRate: 4.8,
    cryoIntervalBase: 1.4,
    scoreBonus: 1.75,
  },
};
