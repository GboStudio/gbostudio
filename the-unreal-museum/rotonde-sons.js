/**
 * Rotonde Pilote — les sons de la salle, fabriqués dans le navigateur : pas sur le marbre, bourdonnement
 * du néon, carillon des éclats, souffle doré de l’accrochage. Aucun fichier audio n’est téléchargé.
 * Tout reste muet tant que le visiteur n’a pas activé le son avec le bouton de la salle.
 */
import {NEON_SIGN} from "./rotonde-layout.mjs?v=20261224interne1";

const STEP_EVERY_M = 0.74;

export function initSons(app) {
  let ctx = null;
  let master = null;
  let hall = null;
  let hum = null;
  let noise = null;
  let enabled = Boolean(app.ambient?.isEnabled?.());
  const stats = {steps: 0, chimes: 0, state: "absent"};
  let lastX = app.view.x;
  let lastZ = app.view.z;
  let walked = 0;
  let foot = 1;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
    } catch {
      ctx = null;
      return false;
    }
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    // L’écho de la rotonde : un seul retour, assourdi, que les sons brefs se partagent.
    hall = ctx.createGain();
    hall.gain.value = 0.34;
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.12;
    const back = ctx.createGain();
    back.gain.value = 0.36;
    const soften = ctx.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 2300;
    hall.connect(delay);
    delay.connect(soften);
    soften.connect(back);
    back.connect(delay);
    soften.connect(master);
    // Une seconde de bruit blanc, réutilisée par les pas et le souffle.
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Bourdonnement du néon : un transformateur, tout bas, qui n’existe que près de l’enseigne.
    const buzz = ctx.createOscillator();
    buzz.type = "sawtooth";
    buzz.frequency.value = 100;
    const body = ctx.createOscillator();
    body.type = "sine";
    body.frequency.value = 50;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 210;
    band.Q.value = 2.2;
    hum = ctx.createGain();
    hum.gain.value = 0;
    buzz.connect(band);
    band.connect(hum);
    body.connect(hum);
    hum.connect(master);
    buzz.start();
    body.start();
    return true;
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    if (enabled) {
      if (ensure()) master.gain.setTargetAtTime(0.7, ctx.currentTime, 0.25);
    } else if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    stats.state = ctx ? ctx.state : "absent";
  }
  app.on("sound", setEnabled);
  // Le son déjà activé lors d’une visite précédente ne peut partir qu’après un premier geste.
  addEventListener("pointerdown", () => {
    if (enabled && !ctx) setEnabled(true);
  }, {passive: true});

  function burst({from = 0, length = 0.05, type = "bandpass", frequency = 1200, q = 1, gain = 0.1, pan = 0, at = 0}) {
    const start = ctx.currentTime + at;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const level = ctx.createGain();
    level.gain.setValueAtTime(gain, start);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter);
    filter.connect(level);
    let out = level;
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      level.connect(panner);
      out = panner;
    }
    out.connect(master);
    out.connect(hall);
    source.start(start, from, length + 0.02);
  }

  function tone(frequency, {at = 0, length = 1.2, gain = 0.1, type = "sine"} = {}) {
    const start = ctx.currentTime + at;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    // Une cloche : la note, et deux partiels un peu faux.
    for (const [ratio, share] of [[1, 1], [2.01, 0.32], [3.02, 0.12]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = frequency * ratio;
      const part = ctx.createGain();
      part.gain.value = share;
      osc.connect(part);
      part.connect(level);
      osc.start(start);
      osc.stop(start + length + 0.05);
    }
    level.connect(master);
    level.connect(hall);
  }

  function live() {
    return enabled && ctx && ctx.state === "running";
  }

  function step() {
    stats.steps++;
    if (!live()) return;
    foot = -foot;
    // Talon puis semelle sur la pierre : un claquement sec et son corps grave.
    burst({from: Math.random() * 0.8, length: 0.045, frequency: 1500 + Math.random() * 500, q: 1.4, gain: 0.075, pan: foot * 0.22});
    burst({from: Math.random() * 0.8, length: 0.07, type: "lowpass", frequency: 260, q: 0.7, gain: 0.11, pan: foot * 0.22, at: 0.012});
  }

  function chime(notes, {gap = 0.09, gain = 0.085, length = 1.3} = {}) {
    stats.chimes++;
    if (!live()) return;
    notes.forEach((note, index) => tone(note, {at: index * gap, gain, length}));
  }

  app.on("shard", () => chime([1318.5, 1975.5]));
  app.on("hunt-complete", () => chime([784, 987.8, 1174.7, 1568, 1975.5], {gap: 0.11, gain: 0.09, length: 1.8}));
  app.on("hang", () => {
    chime([523.25, 659.25, 783.99, 1046.5], {gap: 0.14, gain: 0.05, length: 2});
    if (live()) burst({length: 1.1, type: "highpass", frequency: 5200, q: 0.5, gain: 0.02});
  });
  // Un claveau se cale dans le portail : un choc de pierre, sourd et bref. On ne l’entend que dans la Rotonde.
  app.on("claveau", () => {
    if (!live() || app.room !== "rotonde") return;
    burst({from: Math.random() * 0.8, length: 0.05, frequency: 900 + Math.random() * 300, q: 1.1, gain: 0.05});
    burst({from: Math.random() * 0.8, length: 0.16, type: "lowpass", frequency: 170, q: 0.8, gain: 0.12, at: 0.01});
  });
  // Traversée du portail : un souffle qui monte, puis deux notes de l’autre côté.
  app.on("passage", () => {
    if (!live()) return;
    burst({length: 0.95, type: "bandpass", frequency: 620, q: 0.6, gain: 0.05});
    burst({length: 0.9, type: "highpass", frequency: 4200, q: 0.5, gain: 0.018, at: 0.7});
    chime([659.25, 987.77], {gap: 0.22, gain: 0.04, length: 2.2});
  });
  // Une image essayée dans un cadre de la galerie.
  app.on("essai", () => chime([523.25, 659.25, 783.99], {gap: 0.13, gain: 0.05, length: 1.8}));
  app.on("neon", () => {
    // Le tube se rallume : trois petits claquements.
    if (!live()) return;
    for (const at of [0, 0.07, 0.19]) burst({from: Math.random() * 0.8, length: 0.02, type: "highpass", frequency: 3200, q: 0.8, gain: 0.03, at});
  });

  return {
    name: "sons",
    stats: () => ({...stats, state: ctx ? ctx.state : "absent", enabled, hum: hum ? hum.gain.value : 0}),
    tick(dt) {
      const moved = Math.hypot(app.view.x - lastX, app.view.z - lastZ);
      lastX = app.view.x;
      lastZ = app.view.z;
      // Un saut de vue (lien direct, fin de vidéo) n’est pas un pas.
      if (!app.busy && moved > 0.0005 && moved < 0.5) {
        walked += moved;
        if (walked >= STEP_EVERY_M) {
          walked = 0;
          step();
        }
      }
      if (hum && ctx) {
        const far = Math.hypot(app.view.x - NEON_SIGN.x, app.view.z - NEON_SIGN.z);
        const near = Math.max(0, 1 - far / 5);
        hum.gain.setTargetAtTime(live() && !app.busy ? near * near * 0.035 : 0, ctx.currentTime, 0.3);
      }
    }
  };
}
