// entry/game/src/input.js

/**
 * Input manager for Senja Pinball.
 *
 * Tracks keyboard state (isDown) and edge-triggered presses (wasPressed).
 * Edge presses are recorded in a Set on keydown and cleared only by
 * wasPressed() calls or endFrame(). A quick tap between two frames is
 * never missed.
 *
 * Also tracks mouse position, button state, and left/right half clicks
 * in logical canvas (1280×800) coordinates, accounting for letterbox scale.
 *
 * Named exports: createInput
 */

export function createInput() {
  // ── Keyboard state ─────────────────────────────────────────────────────────
  const held    = new Set(); // codes currently held down
  const pressed = new Set(); // codes pressed this frame (edge-triggered)

  const GAME_KEYS = new Set([
    "Space", "ArrowLeft", "ArrowRight", "KeyZ", "Slash",
    "KeyN", "KeyP", "KeyR", "Enter",
  ]);

  function onKeyDown(e) {
    if (GAME_KEYS.has(e.code)) {
      e.preventDefault();
    }
    if (!held.has(e.code)) {
      pressed.add(e.code); // only on the leading edge
    }
    held.add(e.code);
  }

  function onKeyUp(e) {
    if (GAME_KEYS.has(e.code)) {
      e.preventDefault();
    }
    held.delete(e.code);
  }

  /** Is the key currently held? */
  function isDown(code) {
    return held.has(code);
  }

  /**
   * Was this key pressed since the last time wasPressed was called for it
   * (or since endFrame)?  Consumes the press.
   */
  function wasPressed(code) {
    if (pressed.has(code)) {
      pressed.delete(code);
      return true;
    }
    return false;
  }

  // ── Mouse state ─────────────────────────────────────────────────────────────
  const mouse = {
    x: 0,
    y: 0,
    down: false,
    /** true only during the frame the button was first pressed */
    clickedLeft: false,
    clickedRight: false,
    /** raw pending click flags set on mousedown, consumed by endFrame */
    _pendingLeft: false,
    _pendingRight: false,
  };

  let _canvas = null;
  let _scaleFn = null; // () => { scaleX, scaleY, offsetX, offsetY }

  /**
   * Convert a MouseEvent's clientX/Y to logical 1280×800 canvas coordinates.
   */
  function toLogical(clientX, clientY) {
    if (!_canvas) return { x: clientX, y: clientY };

    const rect = _canvas.getBoundingClientRect();
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;

    if (_scaleFn) {
      const { scaleX, scaleY, offsetX, offsetY } = _scaleFn();
      return {
        x: (relX - offsetX) / scaleX,
        y: (relY - offsetY) / scaleY,
      };
    }

    // Fallback: canvas element size vs logical size
    const sx = 1280 / (rect.width  || 1280);
    const sy =  800 / (rect.height ||  800);
    return { x: relX * sx, y: relY * sy };
  }

  function onMouseMove(e) {
    const p = toLogical(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(e) {
    e.preventDefault();
    mouse.down = true;
    const p = toLogical(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    if (p.x < 640) {
      mouse._pendingLeft = true;
    } else {
      mouse._pendingRight = true;
    }
  }

  function onMouseUp(e) {
    mouse.down = false;
  }

  // ── Attach to a canvas ──────────────────────────────────────────────────────

  /**
   * attach(canvas, scaleFn?)
   *
   * Wires event listeners.  scaleFn is optional; if provided it must return
   * { scaleX, scaleY, offsetX, offsetY } describing how the canvas element
   * maps to logical 1280×800 (letterbox offset + scale).
   *
   * Keyboard listeners go on window; mouse listeners go on canvas.
   */
  function attach(canvas, scaleFn) {
    _canvas = canvas;
    _scaleFn = scaleFn || null;

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup",   onKeyUp);
    canvas.addEventListener("mousemove",   onMouseMove);
    canvas.addEventListener("mousedown",   onMouseDown);
    canvas.addEventListener("mouseup",     onMouseUp);
    canvas.addEventListener("contextmenu", e => e.preventDefault());
  }

  function detach() {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup",   onKeyUp);
    if (_canvas) {
      _canvas.removeEventListener("mousemove",   onMouseMove);
      _canvas.removeEventListener("mousedown",   onMouseDown);
      _canvas.removeEventListener("mouseup",     onMouseUp);
    }
    _canvas = null;
    _scaleFn = null;
  }

  // ── endFrame ────────────────────────────────────────────────────────────────

  /**
   * Called by the main loop AFTER updateWorld each frame.
   * Promotes pending mouse click flags to this-frame flags, then clears them.
   * Also clears any pressed keys that were never consumed via wasPressed().
   */
  function endFrame() {
    // Promote pending → current; both get cleared
    mouse.clickedLeft  = mouse._pendingLeft;
    mouse.clickedRight = mouse._pendingRight;
    mouse._pendingLeft  = false;
    mouse._pendingRight = false;

    // Clear any unconsumed key presses for the next frame
    pressed.clear();
  }

  // ── Convenience helpers ─────────────────────────────────────────────────────

  /** Is the left flipper input active (keyboard OR mouse hold on left half)? */
  function leftFlipper() {
    return isDown("ArrowLeft") || isDown("KeyZ") ||
           (mouse.down && mouse.x < 640);
  }

  /** Is the right flipper input active (keyboard OR mouse hold on right half)? */
  function rightFlipper() {
    return isDown("ArrowRight") || isDown("Slash") ||
           (mouse.down && mouse.x >= 640);
  }

  /** Is the plunger being charged (Space held or mouse held near plunger)? */
  function plungerHeld() {
    return isDown("Space") || mouse.down;
  }

  return {
    attach,
    detach,
    isDown,
    wasPressed,
    endFrame,
    leftFlipper,
    rightFlipper,
    plungerHeld,
    mouse,
  };
}
