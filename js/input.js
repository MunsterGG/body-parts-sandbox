// Keyboard, touch and Bluetooth controller (Gamepad API) input.
// All three feed the same move vector and the same event list.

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
    this._bindKeyboard();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const c = e.code;
      if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(c);
      if (c === 'Space' || c === 'Enter' || c === 'KeyJ') this.events.push('jump');
      else if (c === 'KeyE' || c === 'KeyF') this.events.push('grab');
      else if (c === 'Escape' || c === 'KeyP') this.events.push('pause');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  bindTouch({ stickEl, knobEl, jumpEl, grabEl }) {
    this.stickX = 0;
    this.stickY = 0;
    let activeId = null;

    const moveStick = (e) => {
      const r = stickEl.getBoundingClientRect();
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
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stickX = dx / max;
      this.stickY = -dy / max;
    };
    const endStick = (e) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      this.stickX = 0;
      this.stickY = 0;
      knobEl.style.transform = 'translate(0px, 0px)';
      stickEl.classList.remove('active');
    };

    stickEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (activeId !== null) return;
      activeId = e.pointerId;
      try { stickEl.setPointerCapture(activeId); } catch (_) { /* ignore */ }
      stickEl.classList.add('active');
      moveStick(e);
    });
    stickEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activeId) return;
      e.preventDefault();
      moveStick(e);
    });
    stickEl.addEventListener('pointerup', endStick);
    stickEl.addEventListener('pointercancel', endStick);
    stickEl.addEventListener('lostpointercapture', endStick);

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

  // Call once per frame. Returns { x, y, events }.
  sample() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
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
      let lx = ax.length > 0 ? ax[0] || 0 : 0;
      let ly = ax.length > 1 ? ax[1] || 0 : 0;
      const m = Math.hypot(lx, ly);
      if (m < 0.18) {
        lx = 0;
        ly = 0;
      } else {
        const s = Math.min(1, (m - 0.18) / 0.72) / m;
        lx *= s;
        ly *= s;
      }
      const bt = pad.buttons || [];
      const on = (i) => !!(bt[i] && (bt[i].pressed || bt[i].value > 0.5));
      let bx = 0;
      let by = 0;
      if (on(14)) bx -= 1;
      if (on(15)) bx += 1;
      if (on(12)) by += 1;
      if (on(13)) by -= 1;
      let px = lx + bx;
      let py = -ly + by;
      const pm = Math.hypot(px, py);
      if (pm > 1) {
        px /= pm;
        py /= pm;
      }
      x += px;
      y += py;

      // A / cross = jump, X / square (or B, Y) = grab, Start = pause.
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

    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    const events = this.events;
    this.events = [];
    return { x, y, events };
  }
}
