/* Sound-Effekte (Web Audio, keine Dateien). „Order Filled“: kurzer Klick + zwei aufsteigende Töne.
   Browser erlauben Ton erst nach einer Berührung der Seite – darum wird der AudioContext beim ersten Klick/Tastendruck freigeschaltet. */
const Sfx = {
  ctx: null,
  unlocked: false,
  get() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { this.ctx = new AC(); } catch (_) { this.ctx = null; }
    return this.ctx;
  },
  unlock() {
    const c = this.get(); if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    this.unlocked = true;
  },
  vol() {
    const s = (typeof App !== 'undefined' && App.settings && App.settings.sound) || {};
    const v = Number(s.vol); return isFinite(v) ? Math.max(0, Math.min(100, v)) / 100 : 0.7;
  },
  enabled(kind) {
    const s = (typeof App !== 'undefined' && App.settings && App.settings.sound) || {};
    return s[kind] !== false;
  },
  /* einzelner Ton mit weicher Hüllkurve */
  tone(c, t0, freq, dur, gain, type) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  },
  /* Order gefüllt: Long etwas heller, Short etwas tiefer – so hört man die Richtung */
  fill(side) {
    if (!this.enabled('fill')) return false;
    const c = this.get(); if (!c) return false;
    if (c.state === 'suspended') c.resume().catch(() => {});
    const v = this.vol(); if (v <= 0) return false;
    const t = c.currentTime + 0.01, k = side < 0 ? 0.84 : 1;
    this.tone(c, t, 1760 * k, 0.03, 0.10 * v, 'square');          /* Klick */
    this.tone(c, t + 0.015, 880 * k, 0.16, 0.28 * v, 'sine');     /* erster Ton */
    this.tone(c, t + 0.095, 1318.5 * k, 0.26, 0.30 * v, 'sine');  /* zweiter Ton, höher */
    this.tone(c, t + 0.095, 2637 * k, 0.18, 0.06 * v, 'sine');    /* Glanz */
    return true;
  }
};
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { if (!Sfx.unlocked) Sfx.unlock(); }, { passive: true, capture: true }));
