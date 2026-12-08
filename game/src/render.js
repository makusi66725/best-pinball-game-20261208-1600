// Senja Pinball — render.js
// Canvas renderer: room, dusk table, playfield art, flippers, ball, HUD,
// banners and screen overlays. Original code, written for this entry.
import { CONFIG } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'playing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'gameover';

const W = 1280;
const H = 800;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const C = CONFIG;
  const COL = C.colours;

  function resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.min(vw / W, vh / H);
    canvas.style.width = `${Math.floor(W * scale)}px`;
    canvas.style.height = `${Math.floor(H * scale)}px`;
    canvas.style.position = 'absolute';
    canvas.style.left = `${Math.floor((vw - W * scale) / 2)}px`;
    canvas.style.top = `${Math.floor((vh - H * scale) / 2)}px`;
  }

  // Mapping from client coords to logical 1280x800 coords (for input.js).
  function getView() {
    const rect = canvas.getBoundingClientRect();
    return {
      scaleX: rect.width / W,
      scaleY: rect.height / H,
      offsetX: 0,
      offsetY: 0,
    };
  }

  window.addEventListener('resize', resize);
  resize();

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function tablePath() {
    ctx.beginPath();
    ctx.moveTo(360, 300);
    ctx.arc(640, 300, 280, Math.PI, 0, false); // top arch
    ctx.lineTo(920, 780);
    ctx.lineTo(360, 780);
    ctx.closePath();
  }

  function drawRoom() {
    ctx.fillStyle = COL.roomBg;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(640, 260, 40, 640, 260, 620);
    glow.addColorStop(0, 'rgba(255,106,0,0.16)');
    glow.addColorStop(0.5, 'rgba(201,64,128,0.10)');
    glow.addColorStop(1, 'rgba(5,3,16,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  function drawSkyline() {
    // Silhouette rooftops hugging the arch, windows lit.
    ctx.save();
    tablePath();
    ctx.clip();
    ctx.fillStyle = COL.skylineFill;
    const roofs = [
      [380, 150, 46, 130], [432, 110, 40, 170], [478, 170, 52, 110],
      [536, 90, 44, 190], [586, 140, 48, 140], [640, 80, 46, 200],
      [692, 150, 44, 130], [742, 100, 48, 180], [796, 160, 44, 120],
      [846, 120, 40, 160],
    ];
    for (const [x, y, w, h] of roofs) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,215,0,0.75)';
    for (const [x, y, w, h] of roofs) {
      for (let wy = y + 12; wy < y + h - 8; wy += 22) {
        for (let wx = x + 8; wx < x + w - 8; wx += 16) {
          if (((wx * 7 + wy * 13) % 5) < 2) ctx.fillRect(wx, wy, 5, 7);
        }
      }
    }
    ctx.restore();
  }

  function drawTable(state) {
    // Table body: dusk gradient inside the arch outline.
    const g = ctx.createLinearGradient(0, 20, 0, 780);
    g.addColorStop(0, COL.sunsetMid);
    g.addColorStop(0.45, COL.sunsetBot);
    g.addColorStop(1, COL.tableBg);
    tablePath();
    ctx.fillStyle = g;
    ctx.fill();
    drawSkyline();
    tablePath();
    ctx.strokeStyle = COL.neonCyan;
    ctx.lineWidth = 3;
    ctx.shadowColor = COL.neonCyan;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Launch lane.
    ctx.fillStyle = COL.laneBg;
    ctx.fillRect(878, 22, 40, 720);
    ctx.strokeStyle = COL.neonOrange;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(876, 120);
    ctx.lineTo(876, 660);
    ctx.stroke();
    // Guide wall.
    ctx.beginPath();
    ctx.moveTo(876, 660);
    ctx.lineTo(760, 700);
    ctx.strokeStyle = COL.neonCyan;
    ctx.stroke();
  }

  function drawRamps() {
    for (const side of ['left', 'right']) {
      const rp = C.ramps[side];
      ctx.beginPath();
      ctx.moveTo(rp.entryX, rp.entryY);
      ctx.quadraticCurveTo(
        side === 'left' ? 380 : 900, 180,
        rp.exitX, rp.exitY,
      );
      ctx.strokeStyle = COL.rampEdge;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rp.entryX, rp.entryY, 26, 0, Math.PI * 2);
      ctx.fillStyle = COL.rampFill;
      ctx.fill();
      ctx.strokeStyle = COL.rampEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = COL.neonOrange;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(side === 'left' ? 'RAMP' : 'RAMP', rp.entryX, rp.entryY + 42);
    }
  }

  function drawBumpers(state) {
    for (const bp of state.bumpers) {
      const g = ctx.createRadialGradient(bp.x - 6, bp.y - 8, 2, bp.x, bp.y, bp.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, COL.bumperFill);
      g.addColorStop(1, '#005566');
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = COL.bumperEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (bp.lit > 0) {
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, bp.r + 4 + bp.lit * 6, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${bp.lit})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = '#083038';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('100', bp.x, bp.y);
    }
  }

  function drawSpinner(state) {
    const sp = state.spinner;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle);
    ctx.fillStyle = COL.spinnerFill;
    ctx.shadowColor = COL.spinnerFill;
    ctx.shadowBlur = 8;
    rr(-16, -4, 32, 8, 4);
    ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  function drawTargets(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of state.targets) {
      ctx.fillStyle = t.lit ? COL.targetActive : COL.targetHit;
      ctx.strokeStyle = COL.targetEdge;
      ctx.lineWidth = 1.5;
      rr(t.x - C.targetSize.w / 2, t.y - C.targetSize.h / 2, C.targetSize.w, C.targetSize.h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.lit ? '#ffffff' : COL.neonPink;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(t.letter, t.x, t.y - 18);
    }
  }

  function drawRollovers(state) {
    for (const r of state.rollovers) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = r.lit ? COL.rolloverActive : COL.rolloverHit;
      ctx.fill();
      ctx.strokeStyle = COL.goldDim;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = r.lit ? '#221a00' : COL.gold;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', r.x, r.y);
    }
  }

  function drawSlingshots() {
    ctx.fillStyle = 'rgba(255,0,204,0.25)';
    ctx.strokeStyle = COL.neonMagenta;
    ctx.lineWidth = 2;
    for (const [x1, y1, x2, y2] of [[415, 650, 465, 695], [845, 650, 795, 695]]) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y2 + 22);
      ctx.lineTo(x1, y1 + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawFlipper(side, f) {
    const p = side === 'left' ? C.flippers.left : C.flippers.right;
    const dir = side === 'left' ? 1 : -1;
    // Draw the segment directly: pivot -> tip.
    const tipX = p.pivotX + dir * Math.cos(f.angle) * C.flippers.left.length;
    const tipY = p.pivotY + Math.sin(f.angle) * C.flippers.left.length;
    ctx.save();
    ctx.strokeStyle = COL.flipperEdge;
    ctx.lineCap = 'round';
    ctx.lineWidth = 16;
    ctx.shadowColor = COL.flipperEdge;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(p.pivotX, p.pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = COL.flipperFill;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(p.pivotX, p.pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.pivotX, p.pivotY, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  function drawPlunger(state) {
    const x = C.launch.plungerX;
    // Plunger housing.
    ctx.fillStyle = 'rgba(255,140,0,0.25)';
    ctx.strokeStyle = COL.plungerFill;
    ctx.lineWidth = 2;
    rr(x - 9, 690, 18, 78, 6);
    ctx.fill();
    ctx.stroke();
    // Power meter.
    const h = 62 * state.plungerPower;
    ctx.fillStyle = state.plungerPower > 0.8 ? '#ff2222' : COL.plungerFill;
    ctx.fillRect(x - 6, 690 + 68 - h - 4, 12, h);
    // Spring ball on the plunger.
    if (!state.ball.active) {
      ctx.beginPath();
      ctx.arc(x, 742, 10, 0, Math.PI * 2);
      ctx.fillStyle = COL.ballFill;
      ctx.fill();
    }
    if (state.mode === 'ready') {
      ctx.fillStyle = COL.uiText;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOLD SPACE — RELEASE TO LAUNCH', 640, 768);
    }
  }

  function drawBall(state) {
    const b = state.ball;
    if (!b.active) return;
    // Trail.
    for (let i = 0; i < b.trail.length; i += 1) {
      const p = b.trail[i];
      const a = (i / b.trail.length) * 0.25;
      ctx.beginPath();
      ctx.arc(p.x, p.y, C.physics.ballRadius * (0.4 + 0.6 * (i / b.trail.length)), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232,216,255,${a})`;
      ctx.fill();
    }
    const g = ctx.createRadialGradient(b.x - 3, b.y - 4, 1, b.x, b.y, C.physics.ballRadius);
    g.addColorStop(0, COL.ballShine);
    g.addColorStop(0.6, COL.ballFill);
    g.addColorStop(1, '#8a6fd6');
    ctx.beginPath();
    ctx.arc(b.x, b.y, C.physics.ballRadius, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHUD(state, best) {
    // Left panel: title + score.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COL.neonOrange;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('SENJA', 24, 78);
    ctx.fillStyle = COL.neonPink;
    ctx.fillText('PINBALL', 24, 112);
    ctx.fillStyle = COL.uiText;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('DUSK ARCADE', 24, 136);

    ctx.fillStyle = COL.scoreText;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('SCORE', 24, 190);
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.shadowColor = COL.scoreGlow;
    ctx.shadowBlur = 10;
    ctx.fillText(String(state.score).padStart(6, '0'), 24, 232);
    ctx.shadowBlur = 0;

    ctx.fillStyle = COL.uiText;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('HI-SCORE', 24, 272);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(String(Math.max(best, state.highScore)).padStart(6, '0'), 24, 302);

    ctx.fillStyle = COL.neonMagenta;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('MULTIPLIER', 24, 342);
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`x${state.multiplier}`, 24, 376);

    ctx.fillStyle = COL.uiText;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('BALLS', 24, 416);
    for (let i = 0; i < C.ballsPerGame; i += 1) {
      ctx.beginPath();
      ctx.arc(36 + i * 30, 436, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < state.ballsLeft ? COL.ballFill : 'rgba(232,216,255,0.18)';
      ctx.fill();
    }

    // SENJA progress.
    ctx.fillStyle = COL.neonPink;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('SENJA — COMPLETE FOR x2, x3…', 24, 486);
    ctx.font = 'bold 26px system-ui, sans-serif';
    let lx = 24;
    for (const t of state.targets) {
      ctx.fillStyle = t.lit ? COL.targetActive : 'rgba(255,79,160,0.3)';
      ctx.fillText(t.letter, lx, 516);
      lx += 26;
    }

    // Right panel: how to play.
    ctx.fillStyle = COL.neonCyan;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('HOW TO PLAY', 968, 78);
    ctx.fillStyle = COL.uiText;
    ctx.font = '14px system-ui, sans-serif';
    const lines = [
      'Z / ←  left flipper',
      ' /  →  right flipper',
      'SPACE  charge plunger',
      'P  pause',
      'N  nudge (careful: tilt!)',
      '',
      'Bumpers +100 · Ramps +500',
      'Targets +250 · Spinner +50',
      'Finish SENJA for multiplier',
      'Light all 3 lanes +1000',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 968, 106 + i * 24));

    // Footer hints.
    ctx.fillStyle = 'rgba(224,208,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Z / ← left flipper   ·   / → right flipper   ·   SPACE plunger   ·   P pause   ·   N nudge', 640, 789);
    ctx.textAlign = 'left';
  }

  function drawBanners(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    state.banners.forEach((bn, i) => {
      const a = Math.min(1, bn.t * 2);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.shadowColor = COL.neonOrange;
      ctx.shadowBlur = 18;
      ctx.fillStyle = COL.scoreText;
      ctx.fillText(bn.text, 640, 330 - i * 52);
      ctx.restore();
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(5,3,16,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent || COL.scoreText;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.shadowColor = accent || COL.scoreGlow;
    ctx.shadowBlur = 22;
    ctx.fillText(title, 640, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COL.uiText;
    ctx.font = '20px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, 640, 380 + i * 34));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const shake = state.tilt ? state.tilt.shake : 0;
    if (shake > 0) {
      const s = shake * 7;
      ctx.translate(Math.sin(state.time * 97) * s, Math.cos(state.time * 83) * s);
    }
    drawRoom();
    drawTable(state);
    drawRamps();
    drawRollovers(state);
    drawTargets(state);
    drawBumpers(state);
    drawSpinner(state);
    drawSlingshots();
    drawFlipper('left', state.flippers.left);
    drawFlipper('right', state.flippers.right);
    drawPlunger(state);
    drawBall(state);
    drawHUD(state, best);
    drawBanners(state);

    if (screen === SCREEN_TITLE) {
      overlay('SENJA PINBALL', [
        'D U S K   A R C A D E',
        '',
        'Press ENTER to start',
        'Z / ← and / → flip the flippers · SPACE launches the ball',
        `Best score: ${Math.max(best, state.highScore)}`,
      ], COL.neonOrange);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P to resume'], COL.neonCyan);
    } else if (screen === SCREEN_OVER) {
      overlay('GAME OVER', [
        `Final score: ${state.score}`,
        `Best score: ${Math.max(best, state.highScore)}`,
        '',
        'Press R to play again · ENTER for a new game',
      ], COL.neonPink);
    }
  }

  return { draw, resize, getView };
}
