// Keyboard, mouse and touch input. Aiming is computed in screen coordinates and the game inverts it.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, down: false, clicked: false };
    this.hasPointer = false;
    // Touch state filled by TouchControls: move vector (-1..1), aim vector (-1..1) and whether the aim stick is held.
    this.touch = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aiming: false, attack: false, clicked: false };
    this.touchMode = false;
    this.onTouchReset = null;

    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.clearTouch(); });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.hasPointer = true;
    });
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        if (!this.touchMode) this.setTouchMode(true);
        return;
      }
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.hasPointer = true;
      if (e.button === 0 && e.target === this.canvas) {
        this.mouse.down = true; this.mouse.clicked = true;
      }
    });
    window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch' && e.button === 0) this.mouse.down = false; });
    window.addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch') this.mouse.down = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Fallback for browsers/environments that do not send pointer events on touch.
    window.addEventListener('touchstart', () => { if (!this.touchMode) this.setTouchMode(true); }, { capture: true, passive: true });

    // A phone/tablet reports a coarse primary pointer; also catch touch on hybrid laptops.
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const noHover = typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
    if (coarse || (navigator.maxTouchPoints > 0 && noHover)) this.setTouchMode(true);
  }

  setTouchMode(on) {
    this.touchMode = !!on;
    if (document.body) document.body.classList.toggle('touch-mode', this.touchMode);
  }

  down(code) { return this.keys.has(code); }
  press(code) { this.pressed.add(code); }
  consume(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  // ---------- Touch controls (written by TouchControls) ----------
  setTouchMove(x, y) { this.touch.moveX = x; this.touch.moveY = y; }
  setTouchAim(x, y, active) {
    if (active && !this.touch.aiming) this.touch.clicked = true;
    this.touch.aimX = x; this.touch.aimY = y;
    this.touch.aiming = !!active;
    this.touch.attack = !!active;
  }
  clearTouch() {
    this.touch.moveX = 0; this.touch.moveY = 0;
    this.touch.aimX = 0; this.touch.aimY = 0;
    this.touch.aiming = false; this.touch.attack = false; this.touch.clicked = false;
    if (this.onTouchReset) this.onTouchReset();
  }

  moveVector() {
    let x = 0, y = 0;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.touch.moveX !== 0 || this.touch.moveY !== 0) { x = this.touch.moveX; y = this.touch.moveY; }
    const l = Math.hypot(x, y);
    return l > 0 ? { x: x / l, y: y / l } : { x: 0, y: 0 };
  }

  endFrame() { this.pressed.clear(); this.mouse.clicked = false; this.touch.clicked = false; }
  clear() {
    this.keys.clear();
    this.mouse.down = false; this.mouse.clicked = false;
    this.clearTouch();
  }
}
