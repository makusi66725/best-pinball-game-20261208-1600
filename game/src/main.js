// Senja Pinball — main.js
// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, ready, playing, paused and game over (the world owns the
// mode; this file maps it to a screen for the renderer).
//
// ?seed=N fixes the RNG seed. ?shot=start|play|ramp|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
// Original code, written for this entry.
import { CONFIG } from './config.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput();
const audio = createAudio();

input.attach(canvas, () => renderer.getView());

// Audio needs a user gesture before it can start.
window.addEventListener('keydown', () => audio.unlock(), { once: true });
window.addEventListener('mousedown', () => audio.unlock(), { once: true });

// Test hook: the shot/UAT harness drives the world through this.
// Shape: { state, ball, score, ballsLeft, mode, multiplier, targets, lanes }
// plus the live objects (world, input, audio, canvas).
window.__pinball = {
  get state() { return world.state; },
  get mode() { return world.state.mode; },
  get score() { return world.state.score; },
  get ballsLeft() { return world.state.ballsLeft; },
  get multiplier() { return world.state.multiplier; },
  get ball() { return world.state.ball; },
  get targets() { return world.state.targets; },
  get lanes() { return world.state.rollovers; },
  world, input, audio, canvas,
};

function screenFor(mode) {
  if (mode === 'title') return SCREEN_TITLE;
  if (mode === 'paused') return SCREEN_PAUSED;
  if (mode === 'gameover') return SCREEN_OVER;
  return SCREEN_PLAY;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let last = performance.now();
  let accumulator = 0;
  let lastMode = world.state.mode;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      world.update(STEP, input, audio);
      accumulator -= STEP;
    }
    const mode = world.state.mode;
    if (mode !== lastMode) {
      lastMode = mode;
      if (mode === 'title') announce('Senja Pinball. Press Enter to start.');
      else if (mode === 'ready') announce('Ready. Hold Space to charge the plunger, release to launch.');
      else if (mode === 'playing') announce(`Playing. Score ${world.state.score}. ${world.state.ballsLeft} balls left.`);
      else if (mode === 'paused') announce('Paused. Press P to resume.');
      else if (mode === 'gameover') announce(`Game over. Score ${world.state.score}. Best ${world.state.highScore}. Press R to play again.`);
    }
    renderer.draw(world.state, screenFor(mode), world.state.highScore);
    // The main loop calls endFrame AFTER updateWorld each frame.
    input.endFrame();
  }

  // Leaving the tab pauses a running game rather than letting the ball drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.mode === 'playing') {
      world.state.mode = 'paused';
      announce('Paused.');
    }
  });

  announce('Senja Pinball. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
