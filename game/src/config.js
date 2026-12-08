// entry/game/src/config.js

export const CONFIG = {
  canvas: {
    width: 1280,
    height: 800,
  },

  table: {
    x: 360,
    y: 20,
    width: 560,
    height: 760,
  },

  arch: {
    cx: 640,
    cy: 300,
    r: 280,
  },

  laneDivider: {
    x1: 876,
    y1: 120,
    x2: 876,
    y2: 660,
  },

  // Bottom-right guide wall: from lane divider bottom to inner playfield corner
  guideWall: {
    x1: 876,
    y1: 660,
    x2: 760,
    y2: 700,
  },

  physics: {
    gravity: 1500,           // px/s^2
    ballRadius: 10,
    wallRestitution: 0.35,
    flipperRestAngleDeg: 32,  // degrees below horizontal (down)
    flipperActiveAngleDeg: 32, // degrees above horizontal (up)
    flipperPower: 18000,       // angular impulse strength
    friction: 0.985,           // per-frame velocity damping
    maxBallSpeed: 1800,
  },

  launch: {
    // ball.vy = -(1100 + 800 * power), power in [0..1]
    minPower: 1100,
    powerRange: 800,
    chargeRate: 1.4,   // power units per second while holding
    plungerX: 900,     // launch lane centre x
    plungerY: 740,     // plunger starting y
  },

  flippers: {
    left: {
      pivotX: 450,
      pivotY: 720,
      length: 80,
    },
    right: {
      pivotX: 830,
      pivotY: 720,
      length: 80,
    },
  },

  bumpers: [
    { x: 540, y: 220, r: 26, points: 100, label: "B1" },
    { x: 640, y: 170, r: 26, points: 100, label: "B2" },
    { x: 740, y: 220, r: 26, points: 100, label: "B3" },
  ],

  ramps: {
    left: {
      entryX: 400,
      entryY: 280,
      exitX: 410,
      exitY: 160,
      points: 500,
      label: "LEFT RAMP",
    },
    right: {
      entryX: 820,
      entryY: 280,
      exitX: 810,
      exitY: 160,
      points: 500,
      label: "RIGHT RAMP",
    },
  },

  spinner: {
    x: 640,
    cy: 310,
    width: 30,
    height: 8,
    points: 50,
    label: "SPINNER",
  },

  targets: [
    { x: 490, y: 420, letter: "S", points: 250 },
    { x: 540, y: 420, letter: "E", points: 250 },
    { x: 590, y: 420, letter: "N", points: 250 },
    { x: 640, y: 420, letter: "J", points: 250 },
    { x: 690, y: 420, letter: "A", points: 250 },
  ],

  targetSize: { w: 30, h: 10 },

  rollovers: [
    { x: 480, y: 100, r: 12, label: "1" },
    { x: 640, y: 80,  r: 12, label: "2" },
    { x: 800, y: 100, r: 12, label: "3" },
  ],

  scoring: {
    bumper: 100,
    ramp: 500,
    target: 250,
    spinnerTick: 50,
    rolloverSet: 1000,
    multiplierLetterBonus: 0,   // extra pts on multiplier advance (beyond letter pts)
    maxMultiplier: 5,
  },

  nudge: {
    impulse: 180,          // px/s applied to ball
    maxWarnings: 3,
    cooldownMs: 800,
  },

  ballsPerGame: 3,

  colours: {
    // Table background
    tableBg:         "#0d0a2e",
    tableEdge:       "#1a1050",

    // Room / canvas background
    roomBg:          "#050310",
    roomGlow:        "#1a0a40",

    // Sunset / dusk sky gradient at top
    sunsetTop:       "#ff6a00",
    sunsetMid:       "#c94080",
    sunsetBot:       "#2d1b6e",

    // Neon outlines
    neonCyan:        "#00ffe7",
    neonMagenta:     "#ff00cc",
    neonPink:        "#ff4fa0",
    neonOrange:      "#ff8c00",

    // Ball
    ballFill:        "#e8d8ff",
    ballShine:       "#ffffff",

    // UI / score
    scoreText:       "#ffd700",
    scoreGlow:       "#ffaa00",
    uiText:          "#e0d0ff",

    // Flippers
    flipperFill:     "#ff4fa0",
    flipperEdge:     "#ff00cc",

    // Bumpers
    bumperFill:      "#00ffe7",
    bumperEdge:      "#0088aa",
    bumperFlash:     "#ffffff",

    // Targets
    targetActive:    "#ff4fa0",
    targetHit:       "#331830",
    targetEdge:      "#ff00cc",

    // Rollovers
    rolloverActive:  "#ffd700",
    rolloverHit:     "#665000",

    // Ramps
    rampFill:        "rgba(255,140,0,0.18)",
    rampEdge:        "#ff8c00",

    // Spinner
    spinnerFill:     "#00ffe7",

    // Plunger / launch lane
    plungerFill:     "#ff8c00",
    laneBg:          "#0a0820",

    // Skyline silhouette
    skylineFill:     "#0d0828",
    skylineEdge:     "#2a1a60",

    // Gold accents
    gold:            "#ffd700",
    goldDim:         "#886600",
  },

  title: "Senja Pinball — Dusk Arcade",

  storageKey: "senjaHighScore",
};
