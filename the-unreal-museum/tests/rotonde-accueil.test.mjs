/**
 * La page légère du prénom : à l’adresse du musée, un tableau accroché se peint en deux dimensions, sans
 * charger la visite. Elle doit rester petite, ne rien envoyer, ne rien enregistrer, et mener à la Rotonde.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {existsSync, readFileSync, statSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {
  POSTER_SIZE,
  WALL_EDGE,
  drawBefore,
  drawBehind,
  drawHanging,
  drawNamePoster,
  fitText,
  hangLayout
} from "../rotonde-cimaise.mjs";
import {PAINTING_NAME_MAX} from "../rotonde-peintre.mjs";
import {inAppBrowser, ownBrowser} from "../rotonde-tableau.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const at = name => new URL("../" + name, import.meta.url);

/** Contexte de remplacement : il accepte tous les gestes du dessin et en garde la trace. */
function fakeContext() {
  const trace = {calls: 0, texts: [], images: 0};
  const gradient = {addColorStop() {}};
  const ctx = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      if (key === "measureText") return text => ({width: String(text).length * parseFloat(String(target.font || "10px").match(/(\d+(?:\.\d+)?)px/)?.[1] || 10) * 0.5});
      if (key === "fillText") return text => { trace.texts.push(String(text)); trace.calls++; };
      if (key === "drawImage") return () => { trace.images++; trace.calls++; };
      return () => { trace.calls++; };
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    }
  });
  return {ctx, trace};
}

test("the frame takes the painting’s shape and everything stays on the canvas", () => {
  for (const [w, h, ratio] of [[640, 794, 3 / 4], [1080, 1920, 3 / 4], [400, 400, 4 / 3], [300, 900, 1], [900, 300, 3 / 4]]) {
    const layout = hangLayout(w, h, {ratio});
    const {frame, opening, lamp, plate, bar} = layout;
    assert.ok(Math.abs(opening.w / opening.h - ratio) < 1e-6, "the opening keeps the painting’s proportions");
    assert.ok(Math.abs(frame.w - opening.w - bar * 2) < 1e-6 && Math.abs(frame.h - opening.h - bar * 2) < 1e-6);
    assert.ok(Math.abs(frame.x + frame.w / 2 - w / 2) < 1e-6, "centred");
    assert.ok(frame.x >= 0 && frame.x + frame.w <= w + 1e-6);
    // L’applique au-dessus, la plaque en dessous, toutes deux dans la toile.
    assert.ok(lamp.y - lamp.r >= 0 && lamp.y + lamp.r < frame.y, `${w}×${h} lamp`);
    assert.ok(plate.y - plate.h / 2 > frame.y + frame.h && plate.y + plate.h / 2 <= h + 1e-6, `${w}×${h} plate`);
    assert.ok(plate.w < frame.w && lamp.w < frame.w);
  }
  // Des valeurs absurdes ne cassent rien.
  const odd = hangLayout(0, -5, {ratio: 0, span: 9, bar: 0});
  assert.ok(odd.frame.w > 0 && odd.frame.h > 0 && Number.isFinite(odd.plate.y));
  assert.deepEqual(POSTER_SIZE, {width: 1080, height: 1920});
  assert.match(WALL_EDGE, /^#[0-9a-f]{6}$/);
});

test("a hung painting is drawn wall first, then the painting, then the frame over it", () => {
  const layout = hangLayout(640, 794);
  const order = [];
  const {ctx, trace} = fakeContext();
  const spy = new Proxy(ctx, {get: (target, key) => (key === "drawImage" ? (...args) => { order.push("painting"); return target.drawImage(...args); } : key === "strokeRect" ? (...args) => { order.push("frame"); return target.strokeRect(...args); } : target[key]), set: (target, key, value) => { target[key] = value; return true; }});
  drawHanging(spy, layout, {width: 300, height: 400}, {plate: "Léa"});
  assert.equal(trace.images, 1);
  assert.ok(order.indexOf("painting") >= 0 && order.indexOf("painting") < order.lastIndexOf("frame"), "the frame covers the edge of the canvas");
  assert.ok(trace.texts.includes("Léa"), "the plate carries the word");
  // Sans peinture, le cadre attend, vide ; sans mot, pas de plaque.
  const empty = fakeContext();
  drawBehind(empty.ctx, layout, {});
  drawBefore(empty.ctx, layout, {});
  assert.equal(empty.trace.images, 0);
  assert.deepEqual(empty.trace.texts, []);
});

test("the poster shows the name, the museum and its address, and nothing else", () => {
  const {ctx, trace} = fakeContext();
  const layout = drawNamePoster(ctx, 1080, 1920, {painting: {width: 810, height: 1080}, name: "Léa", kicker: "Tableau de prénom", address: "gbostudio.fr/the-unreal-museum", foot: "et le tien ?"});
  assert.deepEqual(trace.texts, ["Léa", "TABLEAU DE PRÉNOM", "Léa", "THE UNREAL MUSEUM", "gbostudio.fr/the-unreal-museum", "et le tien ?"]);
  // Le tableau occupe les deux tiers de la largeur, et le haut comme le bas restent libres pour les stories.
  // (Passe « réel 10 » : le cadre, de 78 % de la largeur, passe à 68 % et pend plus haut ; le musée, l’adresse
  // et l’invitation remontent ainsi au-dessus du bas de l’image, où une application pose sa légende.)
  assert.ok(layout.frame.w / 1080 >= 0.66);
  assert.ok(layout.frame.y > 1920 * 0.16 && layout.frame.y + layout.frame.h < 1920 * 0.72);
  // Un prénom très long tient quand même dans la largeur.
  const long = fakeContext();
  const size = fitText(long.ctx, "W".repeat(PAINTING_NAME_MAX), {size: 127, max: 900});
  assert.ok(size < 127 && long.ctx.measureText("W".repeat(PAINTING_NAME_MAX)).width <= 900 * 1.07);
});

test("the light page is wired into the landing page, before anything heavy", () => {
  const index = read("index.html");
  const first = index.slice(index.indexOf("<main"), index.indexOf("um-manifesto"));
  // La première section : la question, le champ, la toile ; le titre de la page est cette question.
  assert.match(first, /<section class="um-tableau" aria-labelledby="museum-home-title" data-prenom>/);
  assert.match(first, /<h1 id="museum-home-title" data-prenom-title>Quel tableau porte <em>votre prénom&nbsp;\?<\/em><\/h1>/);
  assert.match(first, new RegExp(`<input type="text" maxlength="${PAINTING_NAME_MAX}"[^>]*data-prenom-input>`));
  assert.match(first, /<canvas class="um-tableau-toile"[^>]*role="img" aria-label="[^"]+" data-prenom-canvas><\/canvas>/);
  assert.match(first, /role="status" aria-live="polite" data-prenom-status/);
  assert.ok(first.indexOf("data-prenom-form") < first.indexOf("data-prenom-canvas"), "the field comes before the painting");
  assert.ok(first.indexOf("um-tableau") < first.indexOf("um-hero-temple"), "the name comes before the temple");
  // Le module se charge après la carte d’import (sinon le navigateur ignorerait la carte).
  const map = index.indexOf('<script type="importmap">');
  const module = index.indexOf('<script type="module" src="accueil-prenom.js?v=');
  assert.ok(map > 0 && module > map);
  assert.match(index, /<link rel="stylesheet" href="accueil-prenom\.css\?v=/);
  // Plus d’image lourde à charger avant le tableau : le temple attend plus bas.
  assert.doesNotMatch(index.slice(0, index.indexOf("</head>")), /rel="preload" as="image"/);
  assert.match(first, /<img src="assets\/accueil\/temple-nuit-1600\.jpg"[^>]*loading="lazy"/);
  for (const file of ["assets/accueil/temple-nuit-780.webp", "assets/accueil/temple-nuit-1600.webp", "assets/accueil/temple-nuit-1600.jpg", "assets/og/partage-prenom.jpg"]) {
    assert.ok(existsSync(at(file)), file);
  }
  assert.ok(statSync(at("assets/accueil/temple-nuit-780.webp")).size < 70 * 1024, "the phone picture of the temple stays light");
  // L’aperçu d’un lien partagé parle du tableau de prénom.
  assert.match(index, /<meta property="og:title" content="Quel tableau porte votre prénom \?">/);
  assert.match(index, /<meta property="og:image" content="https:\/\/gbostudio\.fr\/the-unreal-museum\/assets\/og\/partage-prenom\.jpg\?v=[0-9a-z]+">/);
});

test("the light page sends nothing, stores nothing, and builds no HTML from the visitor’s text", () => {
  const page = read("accueil-prenom.js");
  assert.doesNotMatch(page, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\bXMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie/);
  // Un seul `fetch` serait de trop : la page ne parle à aucun serveur.
  assert.doesNotMatch(page, /\bfetch\(/);
  for (const name of ["rotonde-cimaise.mjs", "rotonde-tableau.mjs"]) {
    assert.doesNotMatch(read(name), /\bdocument\.|\bwindow\.|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\./, name);
  }
  // Le mot passe par le filtre commun avant d’être peint, à l’écriture comme à la lecture d’un lien.
  assert.match(page, /const name = paintableName\(input\.value\);/);
  assert.match(page, /const fromLink = \(\) => parseNameLink\(location\.search, location\.hash\);/);
  // Ce que le visiteur partage suit le tableau : adresse de la page, titre, lien de la visite.
  assert.match(page, /history\.replaceState\(history\.state, "", hash \|\| location\.pathname \+ location\.search\);/);
  assert.match(page, /document\.title = TEXT\.pageTitle\(name\);/);
  // Celui qui vient de peindre son prénom suit un lien qui dit « c’est le mien » ; l’ami qui a reçu le lien, non.
  assert.match(page, /visit\.setAttribute\("href", nameVisitLink\(name, location\.href, !guest\)\);/);
  // Moins de mouvement si l’appareil le demande : le tableau paraît d’un coup.
  assert.match(page, /if \(!\(seconds > 0\) \|\| reducedMotion\) \{\s*painting\.step\(\);/);
  // Aucune adresse d’un autre site dans ces modules.
  for (const name of ["accueil-prenom.js", "rotonde-cimaise.mjs", "rotonde-tableau.mjs"]) assert.doesNotMatch(read(name), /https?:\/\//, name);
});

test("no price is shown on the landing page without the word « démonstration »", () => {
  const home = read("index.html");
  // Chaque endroit où un montant s’affiche : la légende de la grille, sa note, la fiche du sol, les fiches de l’ancienne visite.
  const near = (anchor, span = 900) => {
    const at = home.indexOf(anchor);
    assert.ok(at >= 0, "missing: " + anchor);
    return home.slice(Math.max(0, at - span), at + span);
  };
  assert.match(near('id="offer-title"'), /prix de démonstration/);
  for (const table of ["wall-price-table", "aisle-price-table"]) {
    const block = home.slice(home.indexOf(`id="${table}"`));
    assert.match(block.slice(0, block.indexOf("</caption>")), /démonstration/, table + " caption");
    assert.match(block.slice(block.indexOf("</table>"), block.indexOf("</table>") + 400), /Tarifs de démonstration/, table + " footnote");
  }
  assert.match(near('id="floorQuotedPrice"', 300), /Tarif de démonstration/);
  assert.match(near('id="durationLabel"', 120), /TARIF DE DÉMONSTRATION/);
  assert.match(near('class="reserve-pay"', 120), /TARIF DE DÉMONSTRATION/);
  // Plus aucun « tarif indicatif » seul : le mot « démonstration » l’accompagne partout.
  assert.doesNotMatch(home, /TARIF INDICATIF/);
  for (const match of home.matchAll(/[^.<>]*\b(?:tarifs?|prix) indicatifs?\b[^.<>]*/gi)) assert.match(match[0], /démonstration/i, match[0].trim());
  // Les montants eux-mêmes ne sont pas écrits dans la page : ils viennent du modèle commercial, inchangé.
  assert.doesNotMatch(home.replace(/<script[\s\S]*?<\/script>/g, ""), /\d\s?€/);
});

test("the light page stays light: its own modules weigh less than 48 KB compressed", () => {
  const page = read("accueil-prenom.js");
  const imports = [...page.matchAll(/from "\.\/([a-z-]+\.mjs)\?v=/g)].map(match => match[1]).sort();
  // Elle ne charge que le peintre, les adresses de tableau et la cimaise — pas le moteur, pas la visite.
  // (Depuis la passe « réel 9 », le module des mots est aussi importé directement : il porte « d’Inès ».)
  assert.deepEqual(imports, ["rotonde-cimaise.mjs", "rotonde-mots.mjs", "rotonde-peintre.mjs", "rotonde-tableau.mjs"]);
  const second = [...read("rotonde-tableau.mjs").matchAll(/from "\.\/([a-z-]+\.mjs)\?v=/g)].map(match => match[1]).sort();
  assert.deepEqual(second, ["rotonde-mots.mjs", "rotonde-peintre.mjs"]);
  for (const name of ["rotonde-cimaise.mjs", "rotonde-peintre.mjs", "rotonde-mots.mjs"]) assert.doesNotMatch(read(name), /^import /m, name + " imports nothing");
  const files = ["accueil-prenom.js", "accueil-prenom.css", "rotonde-cimaise.mjs", "rotonde-peintre.mjs", "rotonde-tableau.mjs", "rotonde-mots.mjs"];
  const weight = files.reduce((sum, name) => sum + gzipSync(readFileSync(at(name))).length, 0);
  // 30 Ko jusqu’à la passe « réel 4 » ; 33 Ko depuis que le peintre sait six sujets, la toile qui naît sous les
  // yeux et le tableau à deux prénoms (+3 Ko) ; 40 Ko depuis la passe « réel 9 » : trois sujets sans astre (une
  // marine, un sous-bois, une ville la nuit), deux mains de plus (aplats cernés, lavis) et la fiche du tableau
  // (+6 Ko, presque tout dans le peintre). La critique n° 5 jugeait qu’« au troisième tableau on a tout vu » :
  // la variété est le produit, elle vaut ces 6 Ko (la page entière passe d’environ 58 à 64 Ko à l’ouverture).
  // 44 Ko avec le mot écrit dans les étoiles (les lettres en constellations et leur placement à côté des
  // astres, +3,5 Ko) : c’est ce qui rend chaque tableau unique, même à sujet et à palette égaux.
  // 48 Ko depuis la passe « réel 13 » (+3,3 Ko, tout dans le peintre) : la critique n° 7 demandait de reprendre
  // le trait « pendant que c’est encore peu coûteux » — un cerne tracé d’un geste, des fenêtres, des lampes et des
  // éclats sans marque de machine, le mot écrit en haut à pleine taille, avec ses accents, dans l’ordre écrit, à
  // la même place sur la page, l’affiche et le film. C’est l’objet qu’on partage : il vaut ces 3 Ko.
  // Toute hausse se décide ici, en connaissance de cause. Piste notée au registre : les commentaires du peintre
  // pèsent environ 9 Ko compressés ; les retirer à la mise en ligne demanderait une étape de fabrication.
  // (Passe « réel 18 » : 50 Ko — le peintre porte deux gabarits de plus pour la marine et pour la ville,
  // décision du propriétaire après la critique n° 8.)
  // (29 décembre 2026 : 51 Ko — « de la part de », le tableau qu’on offre ; trois sous-bois.)
  assert.ok(weight < 51 * 1024, `${Math.round(weight / 1024)} KB compressed`);
  // Le peintre reste de loin le plus gros module : c’est lui qu’il faut regarder si la page grossit encore.
  // (29 décembre 2026 : 30 Ko — trois gabarits pour le sous-bois, cerne réservé aux astres.)
  assert.ok(gzipSync(readFileSync(at("rotonde-peintre.mjs"))).length < 30 * 1024, "the painter stays under 30 KB compressed");
});

test("on a small screen the painting and its two buttons hold together, and the app visitor is told where the film is made", () => {
  // Critique n° 7 (passe « réel 12 »). Défaut n° 2 : à 650 points de haut, les deux boutons du tableau étaient
  // sous le bord de l’écran (la fiche, nouvelle, avait pris leur place). Défaut n° 1 : dans le navigateur interne
  // de TikTok ou d’Instagram, aucun mot ne disait que le film existe à un geste de là, dans Safari ou Chrome.
  const page = read("accueil-prenom.js");
  const css = read("accueil-prenom.css");
  for (const file of ["index.html", "tableau/index.html"]) {
    const html = read(file);
    const order = ["data-prenom-canvas", "data-prenom-actions", "data-prenom-ailleurs ", "data-prenom-fiche", "data-prenom-film-sheet", "data-prenom-affiche ", "data-prenom-visit", "data-prenom-duo"].map(mark => html.indexOf(mark));
    // Les boutons juste sous le tableau ; la fiche après eux ; « À deux ? » tout en bas.
    assert.ok(order.every(at => at > 0), file);
    assert.deepEqual(order, [...order].sort((a, b) => a - b), file + " : l’ordre des blocs");
    // Dans une application : où se fait le film, et le lien à y coller. Caché tant que la page ne le sait pas.
    assert.match(html, /<p class="um-tableau-ailleurs" data-prenom-ailleurs hidden><span data-prenom-ailleurs-mot><\/span> <button type="button" data-prenom-ailleurs-copy>Copier le lien<\/button><\/p>/, file);
    // Le geste pour garder l’affiche est écrit sous l’affiche, pas en haut de la page.
    assert.match(html, /<img alt="Votre affiche[^>]*>\s*<p class="um-tableau-geste">Sur téléphone&nbsp;: appuyez longuement sur l’image pour l’enregistrer\.<\/p>/, file);
    assert.match(html, /<button type="button" data-prenom-copy>Copier le lien<\/button>/, file);
    assert.match(html, /<p class="um-tableau-duo" data-prenom-duo hidden>À deux&nbsp;\? Écrivez «&nbsp;Léa &amp; Tom&nbsp;»&nbsp;: un seul tableau, deux astres\.<\/p>/, file);
  }
  // Une fois le tableau peint, une ligne d’état, pas trois : chacune tient sur un téléphone de 360 points.
  for (const key of ["mine", "guest", "duo", "duoGuest"]) {
    const line = page.match(new RegExp(`\\n  ${key}: "([^"]+)",`))[1].replace(/\\u00a0/g, " ");
    assert.ok(line.length <= 48, `${key} : ${line.length} caractères`);
  }
  assert.match(css, /\[data-prenom-etat="peint"\] \.um-tableau-status\{min-height:1\.45em\}/);
  assert.match(page, /posterReady: "Votre affiche est prête\.",/);
  // Le tableau ne prend pas plus de 57 % de la hauteur visible (0,46 × 1,24) : ses boutons restent à l’écran.
  assert.match(css, /@supports \(width:1svh\)\{body\.um \.um-tableau-toile\{width:min\(88vw,400px,max\(200px,46svh\)\)\}\}/);
  assert.ok(css.indexOf("@supports (width:1svh)") < css.indexOf("@media (min-width:900px)"), "the wide-screen rule still wins");
  // L’aperçu de l’affiche laisse voir ses boutons.
  assert.match(css, /\.um-tableau-affiche img\{display:block;width:min\(70vw,300px,30vh\);/);
  // La note de l’application : montrée à l’auteur du tableau, jamais à l’invité, jamais hors d’une application.
  assert.match(page, /const hostApp = inAppBrowser\(navigator\.userAgent\);/);
  assert.match(page, /if \(elsewhere\) elsewhere\.hidden = guest \|\| !hostApp;/);
  assert.match(page, /if \(duoHint\) duoHint\.hidden = guest \|\| isDuo\(name\);/);
  assert.match(page, /if \(word\) word\.textContent = TEXT\.elsewhere\(ownBrowser\(navigator\.userAgent\)\);/);
  assert.match(page, /elsewhere: browser => `Pour le film de votre tableau, ouvrez cette page dans \$\{browser \|\| "votre navigateur"\}\.`,/);
  // Le bouton touché confirme la copie lui-même : la ligne d’état peut être hors de l’écran.
  assert.match(page, /for \(const button of \[\$\("copy"\), \$\("ailleurs-copy"\)\]\) \{\s*button\?\.addEventListener\("click", \(\) => \{\s*if \(shown\) copyLink\(linkOf\(shown\), button\);/);
  assert.match(page, /button\.textContent = TEXT\.copiedShort;/);
  // Le navigateur à nommer : Safari sur iPhone, Chrome sur Android.
  const tiktokIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_33.5.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/fr Region/FR";
  const instagramAndroid = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0 Mobile Safari/537.36 Instagram 320.0.0.0";
  assert.equal(inAppBrowser(tiktokIphone), "TikTok");
  assert.equal(ownBrowser(tiktokIphone), "Safari");
  assert.equal(inAppBrowser(instagramAndroid), "Instagram");
  assert.equal(ownBrowser(instagramAndroid), "Chrome");
  assert.equal(ownBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), "");
  assert.equal(ownBrowser(undefined), "");
  // Les règles propres à l’accueil ne pèsent plus sur la page du tableau.
  assert.doesNotMatch(css, /um-hero-temple|um-tableau-kicker|um-figures/);
  assert.match(read("entree-premium.css"), /body\.um \.um-hero-temple h2\.um-hero-title\{/);
  assert.match(read("entree-premium.css"), /body\.um \.um-tableau-kicker\{/);
});
