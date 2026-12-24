/**
 * Rotonde Pilote — pictogrammes de l’interface, tracés au trait dans une grille de 24.
 * Données fixes : aucun pictogramme n’est construit à partir d’un texte de visiteur.
 */
const FILLED = {fill: "currentColor", stroke: "none"};

export const ICONS = {
  menu: [["path", {d: "M5 7.5h14M5 12h14M5 16.5h14"}]],
  eclat: [["path", {d: "M12 2.8 18.2 12 12 21.2 5.8 12Z", ...FILLED}]],
  photo: [["path", {d: "M4 8.4h3.2l1.5-2.2h6.6l1.5 2.2H20v10.4H4Z"}], ["circle", {cx: 12, cy: 13.3, r: 3.3}]],
  lune: [["path", {d: "M19.6 14.4A8 8 0 0 1 9.6 4.4a8 8 0 1 0 10 10Z"}]],
  soleil: [["circle", {cx: 12, cy: 12, r: 3.7}], ["path", {d: "M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"}]],
  plan: [["circle", {cx: 12, cy: 12, r: 8.6}], ["path", {d: "M15.2 8.8l-1.9 4.5-4.5 1.9 1.9-4.5Z"}]],
  aide: [["circle", {cx: 12, cy: 12, r: 8.6}], ["path", {d: "M9.7 9.6a2.4 2.4 0 1 1 3.8 2c-.9.6-1.5 1.1-1.5 2.1"}], ["circle", {cx: 12, cy: 16.6, r: 0.7, ...FILLED}]],
  porte: [["path", {d: "M4 20.2h16M6.5 20.2V4.8l8-1.6v17M14.5 6h3v14.2"}], ["circle", {cx: 11.6, cy: 12.4, r: 0.8, ...FILLED}]],
  gauche: [["path", {d: "M14.5 5.5 8 12l6.5 6.5"}]],
  droite: [["path", {d: "M9.5 5.5 16 12l-6.5 6.5"}]],
  lecture: [["path", {d: "M8 5.2v13.6L19 12Z", ...FILLED}]],
  pause: [["path", {d: "M8.2 5.5v13M15.8 5.5v13"}]],
  video: [["rect", {x: 3.5, y: 6.5, width: 13, height: 11, rx: 2}], ["path", {d: "M16.5 10.6 20.5 8v8l-4-2.6"}]],
  lien: [["path", {d: "M10.2 13.8a3.6 3.6 0 0 0 5.1 0l3-3a3.6 3.6 0 0 0-5.1-5.1l-1.2 1.2M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-3 3a3.6 3.6 0 0 0 5.1 5.1l1.2-1.2"}]],
  image: [["rect", {x: 3.8, y: 4.8, width: 16.4, height: 14.4, rx: 1.6}], ["path", {d: "M4.5 16.2l4.4-4.4 3.5 3.5 2.4-2.4 4.6 4.6"}], ["circle", {cx: 15.4, cy: 9.2, r: 1.4}]],
  modele: [["path", {d: "M12 3.2 19.6 7.6v8.8L12 20.8 4.4 16.4V7.6ZM4.4 7.6 12 12l7.6-4.4M12 12v8.8"}]],
  rejouer: [["path", {d: "M5 12a7 7 0 1 0 2.2-5.1M5 4.6v3.6h3.6"}]],
  partager: [["path", {d: "M12 15.5V4.2M8 8l4-3.8 4 3.8M5.5 12.5v6.3h13v-6.3"}]],
  telecharger: [["path", {d: "M12 4.2v11.3M8 11.6l4 3.9 4-3.9M5.5 18.8h13"}]],
  fermer: [["path", {d: "M6.5 6.5l11 11M17.5 6.5l-11 11"}]],
  regard: [["path", {d: "M2.8 12s3.4-6 9.2-6 9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6Z"}], ["circle", {cx: 12, cy: 12, r: 2.6}]],
  pas: [["ellipse", {cx: 12, cy: 16, rx: 7.5, ry: 3}], ["path", {d: "M12 3.5v8M9 8.6l3 3 3-3"}]],
  plume: [["path", {d: "M5 19l1.1-4.2L15.8 5.1a1.5 1.5 0 0 1 2.1 0l1 1a1.5 1.5 0 0 1 0 2.1L9.2 17.9Z"}], ["path", {d: "M14.2 6.7l3.1 3.1"}]],
  cadre: [["rect", {x: 4.5, y: 4.5, width: 15, height: 15, rx: 0.8}], ["rect", {x: 8, y: 8, width: 8, height: 8}]],
  loupe: [["circle", {cx: 10.6, cy: 10.6, r: 6}], ["path", {d: "M15.2 15.2 20.2 20.2M10.6 8v5.2M8 10.6h5.2"}]],
  telephone: [["rect", {x: 7.2, y: 3, width: 9.6, height: 18, rx: 2}], ["path", {d: "M3 9.5a9 9 0 0 0 0 5M21 9.5a9 9 0 0 1 0 5"}]],
  place: [["path", {d: "M12 21s6-5.4 6-10.2A6 6 0 0 0 6 10.8C6 15.6 12 21 12 21Z"}], ["circle", {cx: 12, cy: 10.6, r: 2.2}]],
  chrono: [["circle", {cx: 12, cy: 13.2, r: 7.4}], ["path", {d: "M12 13.2V9M9.6 3h4.8M12 3v2.8"}]]
};

export const ICON_NAMES = Object.keys(ICONS);

const SVG_NS = "http://www.w3.org/2000/svg";

function safe(value) {
  return String(value).replace(/[^\w .,\-]/g, "");
}

/** Pictogramme en texte, pour le gabarit fixe de l’interface. */
export function iconMarkup(name) {
  const parts = Object.hasOwn(ICONS, name) ? ICONS[name] : null;
  if (!parts) return "";
  const body = parts.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([key, value]) => `${key}="${safe(value)}"`).join(" ")}/>`).join("");
  return `<svg class="rotonde-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/** Pictogramme en nœud DOM, pour les boutons créés pendant la visite. */
export function iconNode(name, doc = globalThis.document) {
  const parts = Object.hasOwn(ICONS, name) ? ICONS[name] : null;
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "rotonde-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  for (const [tag, attrs] of parts || []) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    svg.appendChild(node);
  }
  return svg;
}
