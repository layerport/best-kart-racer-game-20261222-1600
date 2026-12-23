// input.js — keyboard and mouse. Arrow keys / WASD drive, SPACE drifts,
// E uses the held item, P pauses, R restarts. Clicking the on-screen item
// slot or the restart button does the same with the mouse.

const Input = {
  up: false,
  down: false,
  left: false,
  right: false,
  drift: false,
  usePressed: false,
  pausePressed: false,
  restartPressed: false,
  mouseX: 0,
  mouseY: 0,
  mouseClicked: false,
  /** Rectangles the race registers as clickable (item slot, restart button). */
  clickZones: [],

  attach(canvas) {
    const keymap = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      Space: 'drift',
    };
    window.addEventListener('keydown', (e) => {
      if (keymap[e.code] !== undefined) {
        Input[keymap[e.code]] = true;
        e.preventDefault();
      }
      if (e.code === 'KeyE' && !e.repeat) Input.usePressed = true;
      if (e.code === 'KeyP' && !e.repeat) Input.pausePressed = true;
      if (e.code === 'KeyR' && !e.repeat) Input.restartPressed = true;
      AudioEngine.init();
    });
    window.addEventListener('keyup', (e) => {
      if (keymap[e.code] !== undefined) Input[keymap[e.code]] = false;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      Input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
      Input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
      Input.mouseClicked = true;
      AudioEngine.init();
    });
    // Losing the window must not leave a key stuck down.
    window.addEventListener('blur', () => {
      Input.up = Input.down = Input.left = Input.right = Input.drift = false;
    });
  },

  /** Drive input for the player kart, as karts.js expects it. */
  drive() {
    let steer = 0;
    if (this.left) steer -= 1;
    if (this.right) steer += 1;
    return {
      steer,
      gas: this.up ? 1 : 0,
      brake: this.down ? 1 : 0,
      drift: this.drift,
    };
  },

  /** True once when the player pressed E or clicked the item slot. */
  consumeUse() {
    let used = this.usePressed;
    this.usePressed = false;
    if (this.mouseClicked) {
      for (const zone of this.clickZones) {
        if (zone.id === 'item' && this.mouseX >= zone.x && this.mouseX <= zone.x + zone.w &&
            this.mouseY >= zone.y && this.mouseY <= zone.y + zone.h) {
          used = true;
        }
      }
    }
    return used;
  },

  consumePause() {
    const p = this.pausePressed;
    this.pausePressed = false;
    return p;
  },

  consumeRestart() {
    let r = this.restartPressed;
    this.restartPressed = false;
    if (this.mouseClicked) {
      for (const zone of this.clickZones) {
        if (zone.id === 'restart' && this.mouseX >= zone.x && this.mouseX <= zone.x + zone.w &&
            this.mouseY >= zone.y && this.mouseY <= zone.y + zone.h) {
          r = true;
        }
      }
    }
    return r;
  },

  endFrame() {
    this.mouseClicked = false;
  },
};
