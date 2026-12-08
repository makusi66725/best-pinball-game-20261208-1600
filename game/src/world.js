// Senja Pinball — world.js
// Game state, physics and rules. Scoring lives here too (points, banners,
// multiplier); rendering lives in render.js, input in input.js.
// Original code, written for this entry from the UAT spec.
import { CONFIG } from './config.js';
import { createRng } from './random.js';

// Flipper geometry: pivots from CONFIG.flippers. Angle theta is measured
// from the horizontal in canvas coordinates (y grows down): rest angle is
// +32deg (tip down/inward), active angle is -32deg (tip up).
const REST = (CONFIG.physics.flipperRestAngleDeg * Math.PI) / 180;
const ACTIVE = -(CONFIG.physics.flipperActiveAngleDeg * Math.PI) / 180;
const FLIP_SPEED = 22; // rad/s the flipper swings
const FLIP_HALF = 9; // flipper half-thickness for collision

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py); returns [x, y, t].
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return [x1 + dx * t, y1 + dy * t, t];
}

export function createWorld(rngSeed) {
  const rng = createRng(rngSeed >>> 0 || 1);
  const C = CONFIG;
  const T = C.table; // {x:360, y:20, width:560, height:760}
  const R = C.physics.ballRadius;

  // Static wall segments [x1, y1, x2, y2, kind]. kind 'wall' | 'slingL' | 'slingR'.
  const WALLS = [
    [T.x, 300, T.x, 700, 'wall'], // left outer wall
    [920, 300, 920, 700, 'wall'], // right outer wall (launch lane outer)
    [C.laneDivider.x1, C.laneDivider.y1, C.laneDivider.x2, C.laneDivider.y2, 'wall'], // lane divider
    [C.guideWall.x1, C.guideWall.y1, C.guideWall.x2, C.guideWall.y2, 'wall'], // bottom-right guide
    [T.x, 700, C.flippers.left.pivotX - 2, C.flippers.left.pivotY + 2, 'wall'], // left bottom funnel
    [C.guideWall.x2, C.guideWall.y2, C.flippers.right.pivotX + 2, C.flippers.right.pivotY + 2, 'wall'], // right bottom funnel
    [415, 650, 465, 695, 'slingL'], // left slingshot
    [845, 650, 795, 695, 'slingR'], // right slingshot
  ];

  function freshState() {
    return {
      mode: 'title',
      score: 0,
      multiplier: 1,
      ballsLeft: C.ballsPerGame,
      highScore: readBest(),
      ball: {
        x: C.launch.plungerX,
        y: C.launch.plungerY,
        vx: 0,
        vy: 0,
        active: false,
        enteredPlayfield: false,
        trail: [],
      },
      flippers: {
        left: { angle: REST, active: false, prevAngle: REST },
        right: { angle: REST, active: false, prevAngle: REST },
      },
      bumpers: C.bumpers.map((b) => ({ x: b.x, y: b.y, r: b.r, lit: 0 })),
      ramps: { left: { cooldown: 0 }, right: { cooldown: 0 } },
      spinner: { x: C.spinner.x, y: C.spinner.cy, angle: 0, vel: 0, cooldown: 0, lastTick: 0 },
      targets: C.targets.map((t) => ({ x: t.x, y: t.y, letter: t.letter, lit: false })),
      rollovers: C.rollovers.map((r) => ({ x: r.x, y: r.y, lit: false })),
      slingCooldown: { left: 0, right: 0 },
      plungerPower: 0,
      plungerCharging: false,
      banners: [],
      tilt: { warnUntil: 0, presses: [], shake: 0 },
      time: 0,
    };
  }

  const state = freshState();

  function readBest() {
    try {
      return Number.parseInt(window.localStorage.getItem(C.storageKey) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(C.storageKey, String(value));
    } catch {
      // Storage can be off: best score then lasts this visit only.
    }
  }

  function addBanner(text, seconds) {
    state.banners.push({ text, t: seconds });
  }

  function parkBall() {
    const b = state.ball;
    b.x = C.launch.plungerX;
    b.y = C.launch.plungerY;
    b.vx = 0;
    b.vy = 0;
    b.active = false;
    b.enteredPlayfield = false;
    b.trail.length = 0;
    state.plungerPower = 0;
    state.plungerCharging = false;
  }

  function serveBall() {
    parkBall();
    state.mode = 'ready';
  }

  function startGame() {
    const keepBest = state.highScore;
    const fresh = freshState();
    for (const k of Object.keys(fresh)) state[k] = fresh[k];
    state.highScore = keepBest;
    serveBall();
  }

  function reset() {
    const keepBest = state.highScore;
    const fresh = freshState();
    for (const k of Object.keys(fresh)) state[k] = fresh[k];
    state.highScore = keepBest;
    parkBall();
    state.mode = 'title';
  }

  function launchBall(power) {
    const b = state.ball;
    b.active = true;
    b.enteredPlayfield = false;
    b.vy = -(C.launch.minPower + C.launch.powerRange * clamp(power, 0, 1));
    b.vx = 0;
    state.mode = 'playing';
    state.plungerPower = 0;
    state.plungerCharging = false;
  }

  function loseBall(audio) {
    state.ballsLeft -= 1;
    if (audio) audio.drain();
    if (state.ballsLeft > 0) {
      serveBall();
    } else {
      state.mode = 'gameover';
      if (state.score > state.highScore) {
        state.highScore = state.score;
        saveBest(state.highScore);
      }
      if (audio) audio.gameOver();
    }
  }

  // ---- collision helpers -------------------------------------------------

  // Circle vs segment: push the ball out and reflect velocity. Returns true on hit.
  function collideSegment(b, x1, y1, x2, y2) {
    const [cx, cy] = closestOnSegment(b.x, b.y, x1, y1, x2, y2);
    let dx = b.x - cx;
    let dy = b.y - cy;
    let d2 = dx * dx + dy * dy;
    if (d2 >= R * R || d2 === 0) return false;
    const d = Math.sqrt(d2);
    dx /= d;
    dy /= d;
    b.x = cx + dx * R;
    b.y = cy + dy * R;
    const vn = b.vx * dx + b.vy * dy;
    if (vn < 0) {
      const rest = C.physics.wallRestitution;
      b.vx -= (1 + rest) * vn * dx;
      b.vy -= (1 + rest) * vn * dy;
    }
    return true;
  }

  function flipperTip(f) {
    const p = f.side === 'left' ? C.flippers.left : C.flippers.right;
    const dir = f.side === 'left' ? 1 : -1;
    return {
      x: p.pivotX + dir * Math.cos(f.angle) * C.flippers.left.length,
      y: p.pivotY + Math.sin(f.angle) * C.flippers.left.length,
    };
  }

  function flipperSegment(f) {
    const p = f.side === 'left' ? C.flippers.left : C.flippers.right;
    const tip = flipperTip(f);
    return [p.pivotX, p.pivotY, tip.x, tip.y];
  }

  // ---- scoring -----------------------------------------------------------

  function award(points) {
    state.score += points * state.multiplier;
  }

  function checkTargets(audio) {
    if (!state.targets.every((t) => t.lit)) return;
    state.multiplier = Math.min(C.scoring.maxMultiplier, state.multiplier + 1);
    for (const t of state.targets) t.lit = false;
    addBanner('SENJA!', 1.5);
    if (audio) audio.multiplierUp();
  }

  function checkRollovers() {
    if (!state.rollovers.every((r) => r.lit)) return;
    state.multiplier = Math.min(C.scoring.maxMultiplier, state.multiplier + 1);
    state.score += C.scoring.rolloverSet;
    for (const r of state.rollovers) r.lit = false;
    addBanner('ROLLOVER +1000', 1.5);
  }

  // ---- physics step ------------------------------------------------------

  function physicsStep(dt, input, audio) {
    const b = state.ball;
    if (!b.active) return;
    const sub = 3;
    const h = dt / sub;
    for (let s = 0; s < sub; s += 1) {
      b.vy += C.physics.gravity * h;
      // Mild air drag so the ball never accelerates forever.
      b.vx *= Math.pow(C.physics.friction, h * 60);
      b.vy *= Math.pow(C.physics.friction, h * 60);
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > C.physics.maxBallSpeed) {
        b.vx = (b.vx / speed) * C.physics.maxBallSpeed;
        b.vy = (b.vy / speed) * C.physics.maxBallSpeed;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;

      // Top arch: inside the circle while over the playfield (x < divider).
      if (b.x < C.laneDivider.x1 && b.y < C.arch.cy) {
        const dx = b.x - C.arch.cx;
        const dy = b.y - C.arch.cy;
        const d = Math.hypot(dx, dy);
        const maxD = C.arch.r - R;
        if (d > maxD && d > 0) {
          const nx = dx / d;
          const ny = dy / d;
          b.x = C.arch.cx + nx * maxD;
          b.y = C.arch.cy + ny * maxD;
          const vn = b.vx * nx + b.vy * ny;
          if (vn > 0) {
            b.vx -= (1 + C.physics.wallRestitution) * vn * nx;
            b.vy -= (1 + C.physics.wallRestitution) * vn * ny;
          }
        }
      }
      // Ceiling of the launch lane.
      if (b.x > C.laneDivider.x1 && b.y < T.y + R) {
        b.y = T.y + R;
        if (b.vy < 0) b.vy = -b.vy * C.physics.wallRestitution;
      }
      // One-way gate: ball at the top of the lane, moving up, goes to the playfield.
      if (!b.enteredPlayfield && b.x > C.laneDivider.x1 && b.y < 130 && b.vy < 0) {
        b.vx = -300;
        b.enteredPlayfield = true;
      }

      // Walls (slingshots kick instead of just bouncing).
      for (const [x1, y1, x2, y2, kind] of WALLS) {
        if (kind === 'slingL' || kind === 'slingR') {
          const side = kind === 'slingL' ? 'left' : 'right';
          if (state.slingCooldown[side] > 0) continue;
          const [cx, cy] = closestOnSegment(b.x, b.y, x1, y1, x2, y2);
          if (dist2(b.x, b.y, cx, cy) < (R + 6) * (R + 6)) {
            // Kick away from the slingshot, down-outward.
            const nx = side === 'left' ? 0.7 : -0.7;
            b.vx += nx * 320;
            b.vy -= 260;
            state.slingCooldown[side] = 0.25;
            state.score += C.scoring.bumper * 0.1 * state.multiplier;
          }
          continue;
        }
        collideSegment(b, x1, y1, x2, y2);
      }

      // Flippers: segment collision + tip velocity while swinging.
      for (const side of ['left', 'right']) {
        const f = state.flippers[side];
        f.side = side;
        const [px, py, tx, ty] = flipperSegment(f);
        const [cx, cy] = closestOnSegment(b.x, b.y, px, py, tx, ty);
        const rr = R + FLIP_HALF;
        if (dist2(b.x, b.y, cx, cy) < rr * rr) {
          let dx = b.x - cx;
          let dy = b.y - cy;
          let d = Math.hypot(dx, dy);
          if (d === 0) {
            dx = 0;
            dy = -1;
            d = 1;
          }
          dx /= d;
          dy /= d;
          b.x = cx + dx * rr;
          b.y = cy + dy * rr;
          // Tip velocity from the swing: angular velocity * radius, perpendicular.
          const p = side === 'left' ? C.flippers.left : C.flippers.right;
          const dir = side === 'left' ? 1 : -1;
          const omega = (f.angle - f.prevAngle) / h; // rad/s this substep
          const rx = cx - p.pivotX;
          const ry = cy - p.pivotY;
          const tipVx = -omega * ry;
          const tipVy = omega * rx;
          void dir;
          b.vx += tipVx * 1.1;
          b.vy += tipVy * 1.1;
          // Rising flipper adds a strong upward kick.
          if (f.active) b.vy -= 420 * h * 60 * 0.12;
          const vn = b.vx * dx + b.vy * dy;
          if (vn < 0) {
            b.vx -= 1.35 * vn * dx;
            b.vy -= 1.35 * vn * dy;
          }
          if (b.vy > -140 && f.active) b.vy = -320 - rng.next() * 60;
        }
      }

      // Bumpers.
      for (let i = 0; i < state.bumpers.length; i += 1) {
        const bp = state.bumpers[i];
        const rr = bp.r + R;
        if (dist2(b.x, b.y, bp.x, bp.y) < rr * rr) {
          let dx = b.x - bp.x;
          let dy = b.y - bp.y;
          let d = Math.hypot(dx, dy);
          if (d === 0) {
            dx = 0;
            dy = 1;
            d = 1;
          }
          dx /= d;
          dy /= d;
          b.x = bp.x + dx * rr;
          b.y = bp.y + dy * rr;
          const kick = 240 + rng.next() * 60;
          b.vx += dx * kick;
          b.vy += dy * kick - 60;
          bp.lit = 1;
          award(C.bumpers[i].points);
          if (audio) audio.bumper();
        }
      }

      // Ramps (entry zones with cooldown).
      for (const side of ['left', 'right']) {
        const rp = C.ramps[side];
        if (state.ramps[side].cooldown <= 0 && dist2(b.x, b.y, rp.entryX, rp.entryY) < 45 * 45) {
          award(rp.points);
          addBanner('RAMP!', 1.5);
          state.ramps[side].cooldown = 2;
          if (audio) audio.ramp();
        }
      }

      // Spinner.
      const sp = state.spinner;
      if (dist2(b.x, b.y, sp.x, sp.y) < 30 * 30) {
        sp.vel += 6;
        if (state.time - sp.cooldown > 0.15) {
          award(C.spinner.points);
          sp.cooldown = state.time;
          if (audio) audio.spinner();
        }
      }

      // Drop targets.
      for (let i = 0; i < state.targets.length; i += 1) {
        const t = state.targets[i];
        if (t.lit) continue;
        if (Math.abs(b.x - t.x) < C.targetSize.w / 2 + R && Math.abs(b.y - t.y) < C.targetSize.h / 2 + R) {
          t.lit = true;
          award(C.targets[i].points);
          if (audio) audio.target();
          checkTargets(audio);
        }
      }

      // Rollover lanes.
      for (let i = 0; i < state.rollovers.length; i += 1) {
        const r = state.rollovers[i];
        if (r.lit) continue;
        if (dist2(b.x, b.y, r.x, r.y) < (r.r + R) * (r.r + R)) {
          r.lit = true;
          if (audio) audio.rollover();
          checkRollovers();
        }
      }

      // Failed plunge: ball fell back down the lane without entering play.
      if (b.active && !b.enteredPlayfield && b.x > C.laneDivider.x1 && b.y > 730) {
        parkBall();
        state.mode = 'ready';
        return;
      }
      // Drain: below the table while in play.
      if (b.active && b.enteredPlayfield && b.y > 795) {
        loseBall(audio);
        return;
      }
      // Safety: ball somehow below the table outside the lane.
      if (b.active && b.y > 820) {
        loseBall(audio);
        return;
      }
    }

    // Trail + timers (once per frame, not per substep).
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 12) b.trail.shift();
    for (const bp of state.bumpers) bp.lit = Math.max(0, bp.lit - dt * 1.5);
    for (const side of ['left', 'right']) {
      state.ramps[side].cooldown = Math.max(0, state.ramps[side].cooldown - dt);
      state.slingCooldown[side] = Math.max(0, state.slingCooldown[side] - dt);
    }
    state.banners = state.banners.filter((bn) => (bn.t -= dt) > 0);
    state.spinner.angle += state.spinner.vel * dt;
    state.spinner.vel *= Math.pow(0.25, dt);
    if (state.tilt.shake > 0) state.tilt.shake = Math.max(0, state.tilt.shake - dt * 2);
  }

  function updateFlippers(dt, input, audio) {
    for (const side of ['left', 'right']) {
      const f = state.flippers[side];
      f.prevAngle = f.angle;
      const held = side === 'left' ? input.leftFlipper() : input.rightFlipper();
      const wasActive = f.active;
      f.active = held;
      const target = held ? ACTIVE : REST;
      const step = FLIP_SPEED * dt;
      if (f.angle < target) f.angle = Math.min(target, f.angle + step);
      else if (f.angle > target) f.angle = Math.max(target, f.angle - step);
      if (held && !wasActive && audio) audio.flipper();
    }
  }

  // ---- main update -------------------------------------------------------

  function update(dt, input, audio) {
    dt = Math.min(dt, 1 / 30);
    state.time += dt;

    // Pause toggle works in playing/paused.
    if (input.wasPressed('KeyP')) {
      if (state.mode === 'playing') state.mode = 'paused';
      else if (state.mode === 'paused') state.mode = 'playing';
    }
    if (state.mode === 'paused') return;

    if (state.mode === 'title') {
      if (input.wasPressed('Enter') || input.wasPressed('Space')) startGame();
      return;
    }
    if (state.mode === 'gameover') {
      if (input.wasPressed('KeyR')) reset();
      else if (input.wasPressed('Enter')) startGame();
      return;
    }

    if (state.mode === 'ready') {
      const charging = input.plungerHeld() && !input.wasPressed('KeyP');
      if (charging) {
        state.plungerCharging = true;
        state.plungerPower = Math.min(1, state.plungerPower + C.launch.chargeRate * dt);
      } else if (state.plungerCharging) {
        if (audio) audio.launch();
        launchBall(state.plungerPower);
      }
      // Nudge does nothing useful pre-launch; ignore.
      return;
    }

    // Playing.
    if (input.wasPressed('KeyN')) {
      const now = state.time;
      state.tilt.presses = state.tilt.presses.filter((t) => now - t < 2);
      if (now < state.tilt.warnUntil) {
        // Ignored while the warning is up.
      } else {
        state.tilt.presses.push(now);
        if (state.tilt.presses.length > 3) {
          state.tilt.warnUntil = now + 3;
          state.tilt.presses.length = 0;
          addBanner('TILT WARNING', 1.5);
          if (audio) audio.tiltWarning();
        } else {
          const b = state.ball;
          if (b.active) {
            b.vx += (rng.next() - 0.5) * 2 * C.nudge.impulse;
            b.vy -= C.nudge.impulse * 0.4;
          }
          state.tilt.shake = 0.35;
        }
      }
    }

    updateFlippers(dt, input, audio);
    physicsStep(dt, input, audio);
  }

  return {
    state,
    update,
    startGame,
    launchBall,
    reset,
    get score() {
      return state.score;
    },
    get ballsLeft() {
      return state.ballsLeft;
    },
    get mode() {
      return state.mode;
    },
  };
}
