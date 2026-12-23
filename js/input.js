// Keyboard, touch and Bluetooth controller (Gamepad API) input.
// Move stick = left stick / WASD. Look stick = right stick / look pad / J L I K.
// A / cross = jump (only after it is unlocked), X / square = use, Start = pause.

export class Input {
  constructor() {
    this.keys = new Set();
    this.events = [];
    this.isTouch =
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      (navigator.maxTouchPoints || 0) > 0;
    this.padName = '';
    this.padConnected = false;
    this.prevPad = new Map();
    this.stickX = 0;
    this.stickY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this._bindKeyboard();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const c = e.code;
      if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(c);
      if (c === 'Space' || c === 'Enter') this.events.push('jump');
      else if (c === 'KeyE' || c === 'KeyF') this.events.push('grab');
      else if (c === 'Escape' || c === 'KeyP') this.events.push('pause');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  _bindStick(el, knob, set) {
    let activeId = null;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const ox = r.left + r.width / 2;
      const oy = r.top + r.height / 2;
      const max = r.width * 0.3;
      let dx = e.clientX - ox;
      let dy = e.clientY - oy;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx *= max / len;
        dy *= max / len;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      set(dx / max, -dy / max);
    };
    const end = (e) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      set(0, 0);
      knob.style.transform = 'translate(0px, 0px)';
      el.classList.remove('active');
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (activeId !== null) return;
      activeId = e.pointerId;
      try { el.setPointerCapture(activeId); } catch (_) { /* ignore */ }
      el.classList.add('active');
      move(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activeId) return;
      e.preventDefault();
      move(e);
    });
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  bindTouch({ stickEl, knobEl, lookEl, lookKnobEl, jumpEl, grabEl }) {
    this._bindStick(stickEl, knobEl, (x, y) => { this.stickX = x; this.stickY = y; });
    this._bindStick(lookEl, lookKnobEl, (x, y) => { this.lookX = x; this.lookY = y; });

    const bindButton = (el, name) => {
      let id = null;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        id = e.pointerId;
        try { el.setPointerCapture(id); } catch (_) { /* ignore */ }
        el.classList.add('down');
        this.events.push(name);
      });
      const up = (e) => {
        if (id === null || e.pointerId !== id) return;
        id = null;
        el.classList.remove('down');
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    bindButton(jumpEl, 'jump');
    bindButton(grabEl, 'grab');
  }

  // Call once per frame. Returns { x, y, lookX, lookY, events }.
  sample() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    let lx = this.lookX;
    let ly = this.lookY;
    if (k.has('KeyJ')) lx -= 1;
    if (k.has('KeyL')) lx += 1;
    if (k.has('KeyI')) ly += 1;
    if (k.has('KeyK')) ly -= 1;

    x += this.stickX || 0;
    y += this.stickY || 0;

    // Bluetooth controller through the Gamepad API (standard mapping).
    let padSeen = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      padSeen = true;
      if (!this.padName) this.padName = (pad.id || 'Controller').slice(0, 40);
      const ax = pad.axes || [];
      const dead = (v) => {
        const m = Math.abs(v);
        if (m < 0.18) return 0;
        return Math.sign(v) * Math.min(1, (m - 0.18) / 0.72);
      };
      const px = dead(ax.length > 0 ? ax[0] || 0 : 0);
      const py = dead(ax.length > 1 ? ax[1] || 0 : 0);
      const rx = dead(ax.length > 2 ? ax[2] || 0 : 0);
      const ry = dead(ax.length > 3 ? ax[3] || 0 : 0);
      const bt = pad.buttons || [];
      const on = (i) => !!(bt[i] && (bt[i].pressed || bt[i].value > 0.5));
      let bx = 0;
      let by = 0;
      if (on(14)) bx -= 1;
      if (on(15)) bx += 1;
      if (on(12)) by += 1;
      if (on(13)) by -= 1;
      x += px + bx;
      y += -py + by;
      lx += rx;
      ly += -ry;

      // A / cross = jump, X / square (or B, Y) = use, Start = pause.
      const cur = { jump: on(0), grab: on(2) || on(1) || on(3), pause: on(9) };
      const prev = this.prevPad.get(pad.index) || {};
      if (cur.jump && !prev.jump) this.events.push('jump');
      if (cur.grab && !prev.grab) this.events.push('grab');
      if (cur.pause && !prev.pause) this.events.push('pause');
      this.prevPad.set(pad.index, cur);
    }
    if (!padSeen) {
      this.padName = '';
      this.prevPad.clear();
    }
    this.padConnected = padSeen;

    const clampMag = (vx, vy) => {
      const mag = Math.hypot(vx, vy);
      if (mag > 1) { vx /= mag; vy /= mag; }
      return [vx, vy];
    };
    [x, y] = clampMag(x, y);
    [lx, ly] = clampMag(lx, ly);
    const events = this.events;
    this.events = [];
    return { x, y, lookX: lx, lookY: ly, events };
  }
}
