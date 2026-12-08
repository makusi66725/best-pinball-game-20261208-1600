// Senja Pinball — shots.js
// The screenshot scenes behind ?shot=start|play|ramp|end (with &seed=N).
// Each one stages a fixed, deterministic scene from a fresh world —
// no physics runs in shot mode, so the frame is exactly what is staged.
// Original code, written for this entry.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Set `world` to the named scene and return the screen to draw and the
 * best score to show. Any unknown name is the start (title) scene.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'ramp' && name !== 'end') {
    world.reset();
    return { screen: SCREEN_TITLE, best: 0 };
  }

  world.startGame();
  const s = world.state;

  if (name === 'play') {
    // Mid-game: ball among the bumpers, some letters lit, 2 balls left.
    s.score = 12450;
    s.ballsLeft = 2;
    s.multiplier = 1;
    s.ball.x = 640;
    s.ball.y = 240;
    s.ball.vx = 60;
    s.ball.vy = 140;
    s.ball.active = true;
    s.ball.enteredPlayfield = true;
    s.targets[0].lit = true;
    s.targets[1].lit = true;
    s.bumpers[1].lit = 1;
    s.mode = 'playing';
    return { screen: SCREEN_PLAY, best: 15000 };
  }

  if (name === 'ramp') {
    // Ball on the left ramp with the RAMP! banner and lights lit.
    s.score = 23800;
    s.ballsLeft = 2;
    s.multiplier = 2;
    s.ball.x = 410;
    s.ball.y = 240;
    s.ball.vx = -40;
    s.ball.vy = -120;
    s.ball.active = true;
    s.ball.enteredPlayfield = true;
    s.banners.push({ text: 'RAMP!', t: 1.5 });
    s.targets[0].lit = true;
    s.targets[1].lit = true;
    s.targets[2].lit = true;
    s.rollovers[0].lit = true;
    s.rollovers[1].lit = true;
    s.bumpers[0].lit = 1;
    s.bumpers[2].lit = 1;
    s.mode = 'playing';
    return { screen: SCREEN_PLAY, best: 25000 };
  }

  // end: game over, final score 41,200.
  s.score = 41200;
  s.ballsLeft = 0;
  s.highScore = Math.max(s.highScore, 41200);
  s.mode = 'gameover';
  return { screen: SCREEN_OVER, best: 41200 };
}
