// input.js — keyboard + mouse state for Lantern Bay Kart Rally.
// One job only: turn device events into a plain input snapshot the race reads.

'use strict';

const Input = {
  up: false,
  down: false,
  left: false,
  right: false,
  drift: false,
  useItem: false, // edge-triggered: true for one frame when Space is pressed
  _useItemQueued: false,
  enter: false, // edge-triggered
  _enterQueued: false,
  restart: false, // edge-triggered
  _restartQueued: false,
  mute: false, // edge-triggered
  _muteQueued: false,
  pointerX: 0,
  pointerY: 0,
  pointerDown: false, // edge-triggered
  _pointerQueued: false,
};

const KEY_MAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};

function inputInstall() {
  window.addEventListener('keydown', (e) => {
    const name = KEY_MAP[e.code];
    if (name) {
      Input[name] = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') {
      Input._useItemQueued = true;
      e.preventDefault();
    } else if (e.code === 'Enter') {
      Input._enterQueued = true;
    } else if (e.code === 'KeyR') {
      Input._restartQueued = true;
    } else if (e.code === 'KeyM') {
      Input._muteQueued = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = KEY_MAP[e.code];
    if (name) Input[name] = false;
  });
  window.addEventListener('blur', () => {
    Input.up = Input.down = Input.left = Input.right = Input.drift = false;
  });
  const canvas = document.getElementById('game');
  if (canvas) {
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      Input.pointerX = (e.clientX - r.left) * (canvas.width / r.width);
      Input.pointerY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      Input.pointerX = (e.clientX - r.left) * (canvas.width / r.width);
      Input.pointerY = (e.clientY - r.top) * (canvas.height / r.height);
      Input._pointerQueued = true;
    });
  }
}

// Call once per frame at the top of the loop: promote queued edges.
function inputBeginFrame() {
  Input.useItem = Input._useItemQueued;
  Input._useItemQueued = false;
  Input.enter = Input._enterQueued;
  Input._enterQueued = false;
  Input.restart = Input._restartQueued;
  Input._restartQueued = false;
  Input.mute = Input._muteQueued;
  Input._muteQueued = false;
  Input.pointerDown = Input._pointerQueued;
  Input._pointerQueued = false;
}
