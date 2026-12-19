/**
 * Shareable neon-stele parameters for the immersive visit.
 * Values are decoded, trimmed and reduced to glyphs drawn by Dream Orphans.
 */
import {CC0_FONT} from "./assets/fonts/dream-orphans.js?v=20261218cc0";

export const NEON_MSG_MAX = 60;
export const NEON_LINE_MAX = 2;
export const NEON_STYLES = ["neon", "gold"];
export const NEON_SHAPES = ["flat", "arc", "ring", "heart", "halo"];
export const CUSTOM_STELE = {
  id: "visitor-neon",
  x: -1.85,
  z: 28.6,
  style: "neon",
  color: "#e85696",
  shape: "heart",
  rotate: true,
  rotationSpeed: 0.28,
  scale: 1.2,
  text: "MON NÉON 3D"
};

const GLYPHS = CC0_FONT.glyphs;

export function visitRequested(search = "") {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return params.get("visit") === "immersive" || neonArrival(params);
}

export function neonArrival(search = "") {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(String(search).replace(/^\?/, ""));
  return params.has("msg") || params.get("neon") === "1" || params.get("neon") === "true";
}

export function sanitizeNeonText(raw) {
  let text = String(raw ?? "");
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\\n/g, "\n");
  const lines = [];
  for (const line of text.split("\n").slice(0, NEON_LINE_MAX)) {
    let out = "";
    for (const ch of [...line.normalize("NFC")]) {
      if (ch === "\t") {
        out += " ";
        continue;
      }
      if (GLYPHS[ch]) out += ch;
    }
    lines.push(out.replace(/ {2,}/g, " ").trim());
  }
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  let joined = lines.join("\n");
  if (joined.length > NEON_MSG_MAX) joined = joined.slice(0, NEON_MSG_MAX).replace(/\n$/, "");
  return joined;
}

export function sanitizeNeonColor(raw, fallback = CUSTOM_STELE.color) {
  const value = String(raw || "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(value)) return "#" + value.toLowerCase();
  return fallback;
}

export function sanitizeNeonStyle(raw) {
  const value = String(raw || "").trim().toLowerCase();
  return NEON_STYLES.includes(value) ? value : CUSTOM_STELE.style;
}

export function sanitizeNeonShape(raw) {
  const value = String(raw || "").trim().toLowerCase();
  return NEON_SHAPES.includes(value) ? value : CUSTOM_STELE.shape;
}

export function sanitizeNeonRotate(raw, fallback = true) {
  if (raw == null || raw === "") return fallback;
  const value = String(raw).trim().toLowerCase();
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;
  return fallback;
}

export function defaultNeonState() {
  return {
    text: CUSTOM_STELE.text,
    style: CUSTOM_STELE.style,
    shape: CUSTOM_STELE.shape,
    color: CUSTOM_STELE.color,
    rotate: CUSTOM_STELE.rotate
  };
}

export function parseNeonShare(search = "") {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(String(search).replace(/^\?/, ""));
  const arrival = neonArrival(params);
  const state = defaultNeonState();
  if (params.has("msg")) {
    const cleaned = sanitizeNeonText(params.get("msg"));
    if (cleaned) state.text = cleaned;
  }
  if (params.has("style")) state.style = sanitizeNeonStyle(params.get("style"));
  if (params.has("shape")) state.shape = sanitizeNeonShape(params.get("shape"));
  if (params.has("color")) state.color = sanitizeNeonColor(params.get("color"));
  if (params.has("rotate")) state.rotate = sanitizeNeonRotate(params.get("rotate"), state.rotate);
  return {
    arrival,
    openPanel: params.get("neon") === "1" || params.get("neon") === "true",
    hasMessage: params.has("msg"),
    state
  };
}

export function neonShareQuery(state) {
  const clean = {
    text: sanitizeNeonText(state.text) || CUSTOM_STELE.text,
    style: sanitizeNeonStyle(state.style),
    shape: sanitizeNeonShape(state.shape),
    color: sanitizeNeonColor(state.color),
    rotate: Boolean(state.rotate)
  };
  const params = new URLSearchParams();
  params.set("msg", clean.text);
  params.set("style", clean.style);
  params.set("shape", clean.shape);
  params.set("color", clean.color.replace("#", ""));
  params.set("rotate", clean.rotate ? "1" : "0");
  return params.toString();
}

export function neonShareUrl(state, href = location.href) {
  const url = new URL(href);
  url.search = neonShareQuery(state);
  url.hash = "";
  return url.toString();
}

export function customSteleMessage(state) {
  const clean = {
    text: sanitizeNeonText(state?.text) || CUSTOM_STELE.text,
    style: sanitizeNeonStyle(state?.style),
    shape: sanitizeNeonShape(state?.shape),
    color: sanitizeNeonColor(state?.color),
    rotate: state?.rotate !== false
  };
  return {
    ...CUSTOM_STELE,
    ...clean
  };
}
