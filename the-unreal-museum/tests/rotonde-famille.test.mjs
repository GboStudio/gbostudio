import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {gzipSync} from "node:zlib";
import {FAMILY, FAMILY_TEXT, drawFamilyBoard, familyLink, familyNames, familyRows, parseFamilyHash} from "../accueil-famille.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("a family board takes two to six names, filtered like any name, without duplicates", () => {
  assert.deepEqual(FAMILY, {min: 2, max: 6});
  assert.deepEqual(familyNames("Léa, Tom ; Jade\nNoé"), ["Léa", "Tom", "Jade", "Noé"]);
  // Un doublon (même sans la casse), un texte refusé, un vide : omis ; au-delà de six : coupé.
  assert.deepEqual(familyNames("Léa, léa, , www.exemple.com, Tom"), ["Léa", "Tom"]);
  assert.equal(familyNames("A,B,C,D,E,F,G,H").length, 6);
  assert.deepEqual(familyNames(""), []);
  assert.deepEqual(familyNames(null), []);
  // Deux prénoms réunis comptent pour un tableau.
  assert.deepEqual(familyNames("Léa & Tom, Jade"), ["Léa & Tom", "Jade"]);
});

test("the link of a board repaints the same board: names after the hash, nothing else", () => {
  const home = "https://gbostudio.fr/the-unreal-museum/?visit=immersive#tableau=Jade";
  const url = new URL(familyLink(["Léa", "Tom", "Jade & Noé"], home));
  assert.equal(url.origin + url.pathname, "https://gbostudio.fr/the-unreal-museum/tableau/");
  assert.equal(url.search, "");
  assert.equal(url.hash, "#famille=L%C3%A9a,Tom,Jade%20%26%20No%C3%A9");
  assert.deepEqual(parseFamilyHash(url.hash), ["Léa", "Tom", "Jade & Noé"]);
  // Depuis la page du tableau, le lien est le même.
  assert.equal(familyLink(["Léa", "Tom"], "https://gbostudio.fr/the-unreal-museum/tableau/#tableau=Jade"), "https://gbostudio.fr/the-unreal-museum/tableau/#famille=L%C3%A9a,Tom");
  // Un seul prénom, un lien d’une autre sorte, un lien abîmé ou refusé : pas de planche.
  assert.equal(new URL(familyLink(["Léa"], home)).hash, "");
  assert.deepEqual(parseFamilyHash("#famille=L%C3%A9a"), []);
  assert.deepEqual(parseFamilyHash("#tableau=L%C3%A9a"), []);
  assert.deepEqual(parseFamilyHash("#famille=%E0%A4%A,Tom"), []);
  assert.deepEqual(parseFamilyHash("#famille=www.exemple.com,Tom"), []);
  assert.deepEqual(parseFamilyHash("#famille=" + "A,B,C,D,E,F,G,H"), ["A", "B", "C", "D", "E", "F"]);
});

test("the board hangs every painting on one wall, in two rows at most, with its texts and its code", () => {
  assert.deepEqual([2, 3, 4, 5, 6].map(familyRows), [[2], [2, 1], [2, 2], [3, 2], [3, 3]]);
  const calls = [];
  const fake = () => {
    const gradient = {addColorStop() {}};
    const ctx = new Proxy({}, {
      get(target, key) {
        if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
        if (key === "measureText") return () => ({width: 10});
        if (key === "translate") return (x, y) => calls.push(["translate", Math.round(x), Math.round(y)]);
        if (key === "drawImage") return (...args) => calls.push(["drawImage", ...args.slice(1).map(Math.round)]);
        if (key === "fillText") return text => calls.push(["text", text]);
        if (key in target) return target[key];
        return () => {};
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      }
    });
    return ctx;
  };
  const makeCanvas = (width, height) => ({width, height, getContext: fake});
  const painted = [];
  const paint = (ctx, name, options) => {
    painted.push([name, options.width, options.height, options.signature]);
    return {step() {}};
  };
  drawFamilyBoard(fake(), 1080, 1920, ["Léa", "Tom", "Jade", "Noé", "Emma"], {makeCanvas, paint, kicker: "Le musée a peint", title: "Notre famille", address: "gbostudio.fr/the-unreal-museum", foot: "et la vôtre ?", link: "https://gbostudio.fr/the-unreal-museum/tableau/#famille=a,b"});
  // Cinq tableaux, chacun peint à la taille de son cadre, signé de son prénom.
  assert.deepEqual(painted.map(entry => entry[0]), ["Léa", "Tom", "Jade", "Noé", "Emma"]);
  assert.ok(painted.every(entry => entry[1] > 200 && entry[2] > entry[1] && entry[3] === entry[0]));
  // Trois en haut, deux en bas, centrés ; la planche tient entre le titre et le nom du musée.
  const places = calls.filter(call => call[0] === "translate" && (call[2] === 384 || call[2] === 922)).map(call => call.slice(1));
  assert.equal(places.length, 5);
  assert.deepEqual(places.map(place => place[1]), [384, 384, 384, 922, 922]);
  assert.ok(places[0][0] < places[1][0] && places[1][0] < places[2][0] && places[3][0] > places[0][0] && places[4][0] < places[2][0]);
  const texts = calls.filter(call => call[0] === "text").map(call => call[1]);
  for (const text of ["LE MUSÉE A PEINT", "Notre famille", "THE UNREAL MUSEUM", "gbostudio.fr/the-unreal-museum", "et la vôtre ?", "Léa", "Emma"]) assert.ok(texts.includes(text), text);
  // Le titre : les prénoms s’ils sont trois au plus, « Notre famille » au-delà.
  assert.equal(FAMILY_TEXT.title(["Léa", "Tom", "Jade"]), "Léa · Tom · Jade");
  assert.equal(FAMILY_TEXT.title(["A", "B", "C", "D"]), "Notre famille");
});

test("the board loads on demand, sends nothing, stores nothing, and a received board is shown, not shared", () => {
  const module = read("accueil-famille.mjs");
  assert.doesNotMatch(module, /fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML|insertAdjacentHTML/);
  assert.match(module, /if \(!show && navigator\.canShare\?\.\(\{files: \[file\]\}\)\) \{/);
  assert.match(module, /make\(names, \{show: true\}\)\.then\(shown => shown && say\(FAMILY_TEXT\.received\)\)/);
  assert.ok(gzipSync(readFileSync(new URL("../accueil-famille.mjs", import.meta.url))).length < 4.5 * 1024, "under 4.5 KB compressed");
  const page = read("accueil-prenom.js");
  assert.match(page, /const familyOf = async \(\) => \(family \|\|= \(await import\("\.\/accueil-famille\.mjs\?v=[0-9a-z]+"\)\)\.familyStudio\(/);
  assert.match(page, /if \(\/\^#famille=\/i\.test\(location\.hash\)\) familyOf\(\)\.then\(studio => studio\.arrive\(location\.hash\)\)\.catch\(\(\) => \{\}\);/);
  assert.doesNotMatch(page, /from "\.\/accueil-famille/);
  for (const file of ["index.html", "tableau/index.html"]) {
    assert.match(read(file), /<p class="um-tableau-ailleurs" data-prenom-famille><button type="button" data-prenom-famille-open>Une planche pour toute la famille<\/button><\/p>/);
  }
  // Les mots : rien ne dit qu’une planche est exposée.
  for (const text of Object.values(FAMILY_TEXT)) if (typeof text === "string") assert.doesNotMatch(text, /expos/i);
});
