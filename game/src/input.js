// Pilot input: keyboard, mouse steering and touch stick, one shape out.

import { clamp } from './rng.js';

export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = { roll: 0, pitch: 0, throttleDelta: 0, mouseSteer: null, stick: null };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) hooks.onKey?.(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  let mouseDown = false;
  canvas.addEventListener('pointerdown', (e) => {
    mouseDown = true;
    canvas.setPointerCapture?.(e.pointerId);
    updateMouse(e);
    hooks.onPointer?.();
  });
  canvas.addEventListener('pointermove', (e) => { if (mouseDown) updateMouse(e); });
  const release = () => { mouseDown = false; state.mouseSteer = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  function updateMouse(e) {
    const r = canvas.getBoundingClientRect();
    state.mouseSteer = {
      roll: clamp(((e.clientX - r.left) / r.width - 0.5) * 2.4, -1, 1),
      pitch: clamp((0.52 - (e.clientY - r.top) / r.height) * 2.6, -1, 1),
    };
  }

  // Touch stick (shown only on touch devices via body.touch).
  if (window.matchMedia?.('(pointer: coarse)').matches) document.body.classList.add('touch');
  const stick = document.getElementById('stick');
  const knob = document.getElementById('stick-knob');
  if (stick && knob) {
    const move = (e) => {
      const r = stick.getBoundingClientRect();
      const dx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
      const dy = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
      state.stick = { roll: dx, pitch: -dy };
      knob.style.transform = `translate(${dx * 4.6}vmin, ${dy * 4.6}vmin)`;
    };
    stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); move(e); hooks.onPointer?.(); });
    stick.addEventListener('pointermove', (e) => { if (state.stick) move(e); });
    const end = () => { state.stick = null; knob.style.transform = ''; };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
  }
  const bindHold = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(true); });
    el.addEventListener('pointerup', () => fn(false));
    el.addEventListener('pointerleave', () => fn(false));
  };
  let touchThrottle = 0;
  bindHold('btn-throttle-up', (on) => { touchThrottle = on ? 0.55 : 0; });
  bindHold('btn-throttle-down', (on) => { touchThrottle = on ? -0.55 : 0; });
  document.getElementById('btn-drop')?.addEventListener('click', () => hooks.onKey?.(' '));

  return {
    read() {
      let roll = 0;
      let pitch = 0;
      if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
      if (keys.has('arrowright') || keys.has('d')) roll += 1;
      if (keys.has('arrowup') || keys.has('w')) pitch += 1;
      if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
      if (state.mouseSteer) { roll = state.mouseSteer.roll; pitch = state.mouseSteer.pitch; }
      if (state.stick) { roll = state.stick.roll; pitch = state.stick.pitch; }
      let throttleDelta = touchThrottle;
      if (keys.has('shift')) throttleDelta += 0.55;
      if (keys.has('control')) throttleDelta -= 0.55;
      if (keys.has('e')) throttleDelta += 0.55;
      if (keys.has('q')) throttleDelta -= 0.55;
      return { roll, pitch, throttleDelta };
    },
  };
}
