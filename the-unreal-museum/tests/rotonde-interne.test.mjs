// Lot « interne » : moteur 3D servi par le site, un seul bouton en haut de l’accueil, bouton Retour, secours de partage.
import test from "node:test";
import assert from "node:assert/strict";
import {existsSync, readFileSync, readdirSync} from "node:fs";
import {inAppBrowser} from "../rotonde-viral.mjs";
import {STRINGS} from "../rotonde-i18n.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const here = name => new URL("../" + name, import.meta.url);

test("three.js is served by the site: local import map, every imported add-on is published", () => {
  const index = read("index.html");
  const map = JSON.parse(index.match(/<script type="importmap">([^<]+)<\/script>/)[1]).imports;
  assert.deepEqual(map, {three: "./lib/three-0.186.1/build/three.module.js", "three/addons/": "./lib/three-0.186.1/examples/jsm/"});
  assert.doesNotMatch(index, /jsdelivr|unpkg|cdnjs/, "no third-party CDN on the page");
  for (const file of ["build/three.module.js", "build/three.core.js", "LICENSE", "LISEZMOI.md"]) assert.ok(existsSync(here("lib/three-0.186.1/" + file)), file);
  // Chaque module annexe importé par l’une des deux visites existe dans la copie locale.
  const wanted = new Set();
  for (const name of readdirSync(here("."))) {
    if (!/\.(js|mjs)$/.test(name)) continue;
    for (const match of read(name).matchAll(/["']three\/addons\/([^"']+)["']/g)) wanted.add(match[1]);
  }
  assert.ok(wanted.size >= 10, "the scan found the add-ons");
  for (const path of wanted) assert.ok(existsSync(here("lib/three-0.186.1/examples/jsm/" + path)), path + " is published");
  // Les fichiers gardent leur licence et ne vont rien chercher ailleurs.
  const core = read("lib/three-0.186.1/build/three.module.js");
  assert.match(core, /SPDX-License-Identifier: MIT/);
  assert.match(core, /from"\.\/three\.core\.js"/);
  assert.match(read("lib/three-0.186.1/LICENSE"), /MIT License/);
});

test("the top of the landing page has one button; the other paths are quiet links", () => {
  const index = read("index.html");
  const actions = index.match(/<div class="um-hero-actions">([\s\S]*?)<\/div>/)[1];
  assert.equal((actions.match(/class="um-btn\b/g) || []).length, 1);
  assert.match(actions, /editorial-primary" href="\.\/\?visit=immersive&amp;scene=rotonde">Entrer dans le musée/);
  const more = index.match(/<p class="um-hero-more">([\s\S]*?)<\/p>/)[1];
  assert.doesNotMatch(more, /um-btn/);
  // Les trois chemins discrets mènent aux gestes de la Rotonde : accrocher son image devant un mur de la galerie,
  // demander un mur sur mesure devant un mur d’exemple, pré-réserver. Plus de lien vers l’ancien musée ici.
  assert.match(more, /<a class="editorial-secondary" href="\.\/\?visit=immersive&amp;scene=rotonde&amp;oeuvre=mur-07">Accrocher mon image<\/a>/);
  assert.match(more, /<a href="\.\/\?visit=immersive&amp;scene=rotonde&amp;oeuvre=mur-01">Demande sur mesure<\/a>/);
  assert.match(more, /<a href="#prereservation">Pré-réserver une place<\/a>/);
  assert.doesNotMatch(more, /neon=1|data-open/);
  assert.match(read("entree-premium.css"), /body\.um \.um-hero-more a,body\.um \.um-hero-more button\{[^}]*min-height:44px/);
});

test("the browser Back button brings the landing page back", () => {
  const index = read("index.html");
  assert.match(index, /window\.addEventListener\('popstate',function\(\)\{\s*if\(started&&!visitWanted\(\)\)\{location\.reload\(\);return;\}\s*if\(!started&&visitWanted\(\)\) startVisit\(\);\s*\}\);/);
  assert.match(index, /function visitWanted\(\)\{[\s\S]*?anchorWanted\(\)\|\|params\.get\('visit'\)==='immersive'\|\|params\.get\('scene'\)==='rotonde'/);
});

test("inside an app’s own browser, sharing never fails silently", () => {
  const ios = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
  const android = "Mozilla/5.0 (Linux; Android 14; SM-A546B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.134 Mobile Safari/537.36";
  assert.equal(inAppBrowser(ios + " musical_ly_35.2.0 JsSdk/2.0 NetType/WIFI BytedanceWebview/d8a21c6"), "TikTok");
  assert.equal(inAppBrowser(android + " trill_350003 JsSdk/1.0 AppName/trill BytedanceWebview/d8a21c6"), "TikTok");
  assert.equal(inAppBrowser(ios + " Instagram 340.0.0.24.111 (iPhone15,2; iOS 17_5; fr_FR; fr; scale=3.00)"), "Instagram");
  assert.equal(inAppBrowser(ios + " [FBAN/FBIOS;FBAV/470.0.0.39.105;FBDV/iPhone15,2]"), "Facebook");
  assert.equal(inAppBrowser(ios + " Snapchat/12.90.0.46 (iPhone15,2; iOS 17.5; gzip)"), "Snapchat");
  assert.equal(inAppBrowser(android), "appli", "an unnamed Android web view");
  // Les vrais navigateurs ne déclenchent rien.
  assert.equal(inAppBrowser(ios.replace("Mobile/15E148", "Version/17.5 Mobile/15E148 Safari/604.1")), "");
  assert.equal(inAppBrowser("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"), "");
  assert.equal(inAppBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"), "");
  for (const empty of ["", null, undefined]) assert.equal(inAppBrowser(empty), "");
  // Le volet de partage : si le partage natif n’est pas possible, « Télécharger » laisse la place à la consigne et au lien.
  const engine = read("rotonde-pilote.js");
  assert.match(engine, /const host = canNative \? "" : inAppBrowser\(navigator\.userAgent\);/);
  assert.match(engine, /shareDownload\.hidden = Boolean\(host\);\s*shareCopy\.hidden = !host;/);
  assert.match(engine, /shareCopy\.addEventListener\("click", \(\) => \{\s*if \(shareItem\) shareLink\(shareItem\.url, shareItem\.title, t\("link\.copied"\)\);/);
  for (const lang of ["fr", "en"]) {
    for (const key of ["share.inAppPhoto", "share.inAppVideo"]) assert.match(STRINGS[lang][key], /\{app\}/);
    assert.ok(STRINGS[lang]["share.copyLink"].length > 5 && STRINGS[lang]["share.thisApp"].length > 3);
  }
});
