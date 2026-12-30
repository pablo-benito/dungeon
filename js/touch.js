// On-screen touch controls: twin virtual sticks (move / aim+attack) and action buttons.

const DEADZONE = 0.16;

export class TouchControls {
  constructor(input) {
    this.input = input;
    this.moveZone = document.getElementById('touch-move-zone');
    this.aimZone = document.getElementById('touch-aim-zone');
    this.moveStick = document.getElementById('touch-move-stick');
    this.aimStick = document.getElementById('touch-aim-stick');
    this.buttons = {
      dash: document.getElementById('touch-dash'),
      potion: document.getElementById('touch-potion'),
      interact: document.getElementById('touch-interact'),
    };
    this.sticks = [];
    if (this.moveZone && this.moveStick) {
      this._bindStick(this.moveZone, this.moveStick, (nx, ny, active) => {
        input.setTouchMove(active ? nx : 0, active ? ny : 0);
      });
    }
    if (this.aimZone && this.aimStick) {
      this._bindStick(this.aimZone, this.aimStick, (nx, ny, active) => {
        input.setTouchAim(nx, ny, active);
      });
    }
    if (this.buttons.dash) this._bindButton(this.buttons.dash, 'Space');
    if (this.buttons.potion) this._bindButton(this.buttons.potion, 'KeyQ');
    if (this.buttons.interact) this._bindButton(this.buttons.interact, 'KeyE');
    input.onTouchReset = () => this.reset();
    for (const zone of [this.moveZone, this.aimZone]) {
      if (zone) zone.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  _bindStick(zone, stick, onChange) {
    const knob = stick.querySelector('.touch-stick-knob');
    const base = stick.querySelector('.touch-stick-base');
    const state = { pointerId: null, originX: 0, originY: 0, maxR: 40, stick, knob, onChange, zone };
    this.sticks.push(state);

    const updateKnob = (dx, dy) => {
      if (knob) knob.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
    };

    const release = () => {
      if (state.pointerId === null) return;
      const id = state.pointerId;
      state.pointerId = null;
      if (zone.hasPointerCapture && zone.hasPointerCapture(id)) {
        try { zone.releasePointerCapture(id); } catch (err) { /* already released */ }
      }
      stick.classList.remove('active');
      stick.style.left = '';
      stick.style.top = '';
      stick.style.bottom = '';
      updateKnob(0, 0);
      onChange(0, 0, false);
    };
    state.release = release;

    zone.addEventListener('pointerdown', (e) => {
      if (state.pointerId !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      state.pointerId = e.pointerId;
      const zr = zone.getBoundingClientRect();
      state.originX = e.clientX;
      state.originY = e.clientY;
      const knobSize = knob ? knob.offsetWidth : 44;
      const baseSize = base ? base.offsetWidth : 96;
      state.maxR = Math.max(26, baseSize * 0.34, baseSize * 0.5 - knobSize * 0.42);
      stick.style.left = `${e.clientX - zr.left}px`;
      stick.style.top = `${e.clientY - zr.top}px`;
      stick.style.bottom = 'auto';
      stick.classList.add('active');
      updateKnob(0, 0);
      try { zone.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
      onChange(0, 0, true);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== state.pointerId) return;
      e.preventDefault();
      let dx = e.clientX - state.originX, dy = e.clientY - state.originY;
      const len = Math.hypot(dx, dy);
      if (len < 0.001) { onChange(0, 0, true); updateKnob(0, 0); return; }
      const ux = dx / len, uy = dy / len;
      const dist = Math.min(len, state.maxR);
      dx = ux * dist; dy = uy * dist;
      updateKnob(dx, dy);
      let nx = dx / state.maxR, ny = dy / state.maxR;
      if (Math.hypot(nx, ny) < DEADZONE) { nx = 0; ny = 0; }
      onChange(nx, ny, true);
    });

    const end = (e) => {
      if (e.pointerId !== undefined && e.pointerId !== state.pointerId) return;
      release();
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', (e) => {
      if (e.pointerId === state.pointerId) release();
    });
  }

  _bindButton(el, code) {
    const press = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.input.press(code);
      el.classList.add('pressed');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
    };
    const release = () => el.classList.remove('pressed');
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  reset() {
    for (const st of this.sticks) if (st.release) st.release();
    for (const btn of Object.values(this.buttons)) if (btn) btn.classList.remove('pressed');
  }
}
