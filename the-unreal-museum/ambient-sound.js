/**
 * Optional gallery ambience for the immersive visit.
 * 100% Web Audio API: no audio files, no extra network bytes.
 * Muted by default. AudioContext is created only after a user gesture.
 */

const FADE_IN_S = 0.45;
const FADE_OUT_S = 0.25;
const MASTER_LEVEL = 0.22;
const STELE_CAP = 8;
const HALO_RANGE_M = 7.5;

function speakerIcon(muted) {
  if (muted) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 9.2v5.6h3.1L12 18.4V5.6L7.6 9.2H4.5z"/><path d="M16.2 9.1 20.4 14.9M20.4 9.1 16.2 14.9"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 9.2v5.6h3.1L12 18.4V5.6L7.6 9.2H4.5z"/><path d="M15.4 9.1a3.4 3.4 0 0 1 0 5.8"/><path d="M17.7 7.2a6.1 6.1 0 0 1 0 9.6"/></svg>';
}

function fillBrownNoise(data) {
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.018 * white) / 1.018;
    data[i] = last * 3.4;
  }
}

function makeNoiseBuffer(ctx, seconds) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  fillBrownNoise(buffer.getChannelData(0));
  return buffer;
}

function makeHallImpulse(ctx, seconds) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const envelope = Math.pow(1 - t, 2.35) * (channel === 0 ? 0.42 : 0.38);
      data[i] = (Math.random() * 2 - 1) * envelope;
    }
  }
  return buffer;
}

export function createAmbientSound({overlay, tools} = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "neon-studio-sound-btn";
  button.id = "museumAmbientSound";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", "Activer l’ambiance sonore");
  button.title = "Activer l’ambiance sonore";
  button.innerHTML = speakerIcon(true);

  const host = tools || overlay;
  if (host) host.appendChild(button);

  const steleX = new Float32Array(STELE_CAP);
  const steleZ = new Float32Array(STELE_CAP);
  let steleCount = 0;

  let ctx = null;
  let master = null;
  let nodes = [];
  let sources = [];
  let haloGain = null;
  let wantedOn = false;
  let visitOpen = false;
  let fading = 0;
  let disposed = false;

  function remember(node) {
    nodes.push(node);
    return node;
  }

  function syncButton() {
    const on = wantedOn && visitOpen && !document.hidden;
    button.setAttribute("aria-pressed", String(wantedOn));
    button.setAttribute("aria-label", wantedOn ? "Couper l’ambiance sonore" : "Activer l’ambiance sonore");
    button.title = wantedOn ? "Couper l’ambiance sonore" : "Activer l’ambiance sonore";
    button.innerHTML = speakerIcon(!wantedOn);
    button.classList.toggle("is-on", wantedOn);
    button.dataset.ambientAudible = on ? "1" : "0";
  }

  function stopGraph() {
    for (let i = 0; i < sources.length; i++) {
      try { sources[i].stop(); } catch { /* already stopped */ }
      try { sources[i].disconnect(); } catch { /* already disconnected */ }
    }
    for (let i = 0; i < nodes.length; i++) {
      try { nodes[i].disconnect(); } catch { /* already disconnected */ }
    }
    sources = [];
    nodes = [];
    master = null;
    haloGain = null;
  }

  function buildGraph() {
    const now = ctx.currentTime;
    master = remember(ctx.createGain());
    master.gain.setValueAtTime(0, now);
    master.connect(ctx.destination);

    const noise = remember(ctx.createBufferSource());
    noise.buffer = makeNoiseBuffer(ctx, 2.4);
    noise.loop = true;
    const noiseFilter = remember(ctx.createBiquadFilter());
    noiseFilter.type = "lowpass";
    noiseFilter.frequency.setValueAtTime(210, now);
    noiseFilter.Q.setValueAtTime(0.55, now);
    const noiseGain = remember(ctx.createGain());
    noiseGain.gain.setValueAtTime(0.11, now);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);

    const convolver = remember(ctx.createConvolver());
    convolver.buffer = makeHallImpulse(ctx, 2.6);
    const wet = remember(ctx.createGain());
    wet.gain.setValueAtTime(0.34, now);
    const dry = remember(ctx.createGain());
    dry.gain.setValueAtTime(0.72, now);
    noiseGain.connect(dry);
    noiseGain.connect(convolver);
    convolver.connect(wet);
    dry.connect(master);
    wet.connect(master);

    const padFilter = remember(ctx.createBiquadFilter());
    padFilter.type = "lowpass";
    padFilter.frequency.setValueAtTime(740, now);
    padFilter.Q.setValueAtTime(0.4, now);
    const padGain = remember(ctx.createGain());
    padGain.gain.setValueAtTime(0.045, now);
    padFilter.connect(padGain);
    padGain.connect(master);

    const padFreqs = [110, 110.37, 164.81, 196.0, 220.18];
    const padTypes = ["sine", "sine", "triangle", "sine", "triangle"];
    const padLevels = [0.22, 0.16, 0.09, 0.07, 0.05];
    for (let i = 0; i < padFreqs.length; i++) {
      const osc = remember(ctx.createOscillator());
      osc.type = padTypes[i];
      osc.frequency.setValueAtTime(padFreqs[i], now);
      const g = remember(ctx.createGain());
      g.gain.setValueAtTime(padLevels[i], now);
      osc.connect(g);
      g.connect(padFilter);
      osc.start(now);
      sources.push(osc);
    }

    const lfo = remember(ctx.createOscillator());
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(0.07, now);
    const lfoDepth = remember(ctx.createGain());
    lfoDepth.gain.setValueAtTime(90, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(padFilter.frequency);
    lfo.start(now);
    sources.push(lfo);

    const haloFilter = remember(ctx.createBiquadFilter());
    haloFilter.type = "bandpass";
    haloFilter.frequency.setValueAtTime(1860, now);
    haloFilter.Q.setValueAtTime(4.2, now);
    haloGain = remember(ctx.createGain());
    haloGain.gain.setValueAtTime(0, now);
    haloFilter.connect(haloGain);
    haloGain.connect(master);

    const haloA = remember(ctx.createOscillator());
    haloA.type = "sine";
    haloA.frequency.setValueAtTime(1318.5, now);
    const haloB = remember(ctx.createOscillator());
    haloB.type = "sine";
    haloB.frequency.setValueAtTime(1760.4, now);
    const haloMixA = remember(ctx.createGain());
    haloMixA.gain.setValueAtTime(0.55, now);
    const haloMixB = remember(ctx.createGain());
    haloMixB.gain.setValueAtTime(0.28, now);
    haloA.connect(haloMixA);
    haloB.connect(haloMixB);
    haloMixA.connect(haloFilter);
    haloMixB.connect(haloFilter);
    haloA.start(now);
    haloB.start(now);
    sources.push(haloA, haloB);

    const haloLfo = remember(ctx.createOscillator());
    haloLfo.type = "sine";
    haloLfo.frequency.setValueAtTime(0.11, now);
    const haloLfoDepth = remember(ctx.createGain());
    haloLfoDepth.gain.setValueAtTime(140, now);
    haloLfo.connect(haloLfoDepth);
    haloLfoDepth.connect(haloFilter.frequency);
    haloLfo.start(now);
    sources.push(haloLfo);

    noise.start(now);
    sources.push(noise);
  }

  async function ensureContext() {
    if (disposed) return false;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    if (!ctx) {
      ctx = new Ctor();
      buildGraph();
    }
    if (ctx.state === "suspended") {
      try { await ctx.resume(); } catch { return false; }
    }
    return ctx.state === "running";
  }

  function rampMaster(target, seconds) {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const current = master.gain.value;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(current, now);
    master.gain.linearRampToValueAtTime(target, now + seconds);
    const token = ++fading;
    window.setTimeout(() => {
      if (disposed || token !== fading || !ctx) return;
      if (target <= 0.0001 && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
    }, Math.ceil(seconds * 1000) + 30);
  }

  async function enableFromGesture() {
    wantedOn = true;
    visitOpen = true;
    syncButton();
    const ready = await ensureContext();
    if (!ready || disposed) return;
    rampMaster(MASTER_LEVEL, FADE_IN_S);
  }

  function disableWithFade() {
    wantedOn = false;
    syncButton();
    if (!ctx || !master) return;
    rampMaster(0, FADE_OUT_S);
  }

  function pauseSoft() {
    if (!wantedOn || !ctx || !master) return;
    rampMaster(0, FADE_OUT_S);
    syncButton();
  }

  async function resumeSoft() {
    if (!wantedOn || !visitOpen || document.hidden || disposed) return;
    const ready = await ensureContext();
    if (!ready) return;
    rampMaster(MASTER_LEVEL, FADE_IN_S);
    syncButton();
  }

  function onToggle(event) {
    event.preventDefault();
    event.stopPropagation();
    if (wantedOn) disableWithFade();
    else enableFromGesture();
  }

  function onVisibility() {
    if (document.hidden) pauseSoft();
    else resumeSoft();
  }

  button.addEventListener("click", onToggle);
  document.addEventListener("visibilitychange", onVisibility);

  function setVisitOpen(open) {
    visitOpen = Boolean(open);
    if (!visitOpen) pauseSoft();
    else resumeSoft();
    syncButton();
  }

  function setSteles(signs) {
    const list = signs || [];
    const n = Math.min(list.length, STELE_CAP);
    for (let i = 0; i < n; i++) {
      const root = list[i] && list[i].root;
      steleX[i] = root ? root.position.x : 0;
      steleZ[i] = root ? root.position.z : 0;
    }
    steleCount = n;
  }

  function update(x, z) {
    if (!wantedOn || !ctx || !haloGain || ctx.state !== "running") return;
    let nearestSq = Infinity;
    for (let i = 0; i < steleCount; i++) {
      const dx = x - steleX[i];
      const dz = z - steleZ[i];
      const d = dx * dx + dz * dz;
      if (d < nearestSq) nearestSq = d;
    }
    const dist = nearestSq === Infinity ? HALO_RANGE_M : Math.sqrt(nearestSq);
    const t = Math.max(0, 1 - dist / HALO_RANGE_M);
    const level = 0.018 * t * t;
    haloGain.gain.setTargetAtTime(level, ctx.currentTime, 0.14);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    wantedOn = false;
    visitOpen = false;
    button.removeEventListener("click", onToggle);
    document.removeEventListener("visibilitychange", onVisibility);
    fading++;
    stopGraph();
    if (ctx) {
      const closing = ctx;
      ctx = null;
      closing.close().catch(() => {});
    }
    button.remove();
  }

  syncButton();

  return {
    button,
    setVisitOpen,
    setSteles,
    update,
    dispose,
    isEnabled: () => wantedOn,
    hasContext: () => Boolean(ctx)
  };
}
