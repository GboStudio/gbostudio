// Source-of-truth smoke guard: verifies critical coherence without altering site code.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {auditStaticReferences} from './museum-coherence-lib.mjs';
import {WALL_FORMATS,AISLE_DURATIONS,DISTANCE_LEVELS,DEFAULT_COMMERCE_CONFIG} from '../../the-unreal-museum/commerce-model.mjs';
const read=path=>readFileSync(path,'utf8');
const config=JSON.parse(read('the-unreal-museum/project-contract.json'));
const entry=read('the-unreal-museum/index.html');
const loader=read('the-unreal-museum/engine-loader.js');
const e2e=read('.github/scripts/tem-commerce-e2e.mjs');
const tests=[
  ['Single canonical museum project',()=>assert.equal(config.project,'THE UNREAL MUSEUM')],
  ['Single main branch',()=>assert.equal(config.branch,'main')],
  ['Canonical immersive route',()=>assert.equal(config.visitQuery,'visit=immersive')],
  ['Public identity on main entry',()=>assert.match(entry,/THE UNREAL MUSEUM/i)],
  ['Entry leads to immersive museum',()=>assert.ok(entry.includes('?visit=immersive'))],
  ['3D engine served by the site itself',()=>{
    assert.ok(entry.includes('"three":"./lib/three-0.186.1/build/three.module.js"'),'the import map points to the local copy of three.js');
    assert.ok(entry.includes('"three/addons/":"./lib/three-0.186.1/examples/jsm/"'),'the add-ons come from the local copy too');
    assert.ok(!entry.includes('cdn.jsdelivr.net'),'no third-party CDN on the entry page');
    for(const file of ['build/three.module.js','build/three.core.js','LICENSE']) assert.ok(existsSync('the-unreal-museum/lib/three-0.186.1/'+file),file+' must be published');
  }],
  ['Landing entry opens the Rotonde',()=>{
    const links=[...entry.matchAll(/<a\b[^>]*href="([^"]*visit=immersive[^"]*)"/g)].map(match=>match[1]);
    assert.equal(config.landingEntryScene,'rotonde');
    // Every visit link opens the Rotonde: at least four go to its entrance, the others straight to a gallery wall.
    const entrance='./?visit=immersive&amp;scene='+config.landingEntryScene;
    assert.ok(links.filter(href=>href===entrance).length>=4,'the landing keeps its four visit links');
    for(const href of links) assert.match(href.startsWith(entrance)?href.slice(entrance.length):'bad',/^(&amp;oeuvre=mur-\d{2})?$/,'every visit link opens the Rotonde: '+href);
    assert.ok(loader.includes('visitParams.get("scene")==="rotonde"'),'the loader picks the Rotonde from the scene parameter');
  }],
  ['Museum explicitly labelled as demonstration',()=>assert.ok(entry.includes('VERSION DÉMONSTRATION'))],
  ['Active WebGL renderer loaded',()=>assert.ok(loader.includes('engine3d.js?'))],
  ['Fallback renderer preserved',()=>assert.ok(loader.includes('walk.js?'))],
  ['3m wall modules',()=>assert.equal(DEFAULT_COMMERCE_CONFIG.wall.moduleLengthM,config.wallModuleLengthM)],
  ['1/2/4/8/16 wall subdivision',()=>assert.deepEqual(WALL_FORMATS.map(f=>f.count),config.wallSizes)],
  ['Daily/weekly/monthly aisle placements',()=>assert.deepEqual(AISLE_DURATIONS.map(x=>x.days),config.aisleDurationsDays)],
  ['Visibility distance levels',()=>assert.deepEqual(DISTANCE_LEVELS.map(x=>x.meters),config.aisleDistanceMetres)],
  ['Both monthly and annual wall prices',()=>assert.ok(config.wallBilling.every(term=>WALL_FORMATS.every(f=>Number.isFinite(DEFAULT_COMMERCE_CONFIG.wall.pricing[f.id][term]))))],
  ['Unique configurator duration selector',()=>assert.ok(e2e.includes('button[data-days="1"]')&&!e2e.includes("locator('[data-days=\"1\"]')"))],
  ['Decision register available',()=>assert.ok(existsSync('the-unreal-museum/PROJECT_STATE.md'))],
  ['Agent instructions available',()=>assert.ok(existsSync('AGENTS.md'))],
  ['Active visitor imports, runtime styles and entry assets resolve',()=>{
    const sources=['the-unreal-museum/index.html','the-unreal-museum/engine-loader.js','the-unreal-museum/floor.js','the-unreal-museum/engine3d.js','the-unreal-museum/museum-v5.js','the-unreal-museum/baked-architecture-v4.js','the-unreal-museum/rotonde-pilote.js','the-unreal-museum/rotonde-entree.js','the-unreal-museum/rotonde-decor.js','the-unreal-museum/rotonde-viral.mjs','the-unreal-museum/rotonde-layout.mjs','the-unreal-museum/rotonde-ciel.js','the-unreal-museum/rotonde-astres.mjs','the-unreal-museum/rotonde-luciole.js','the-unreal-museum/rotonde-sons.js','the-unreal-museum/rotonde-socle.js','the-unreal-museum/rotonde-reserve.js','the-unreal-museum/rotonde-demande.mjs','the-unreal-museum/rotonde-reel.js','the-unreal-museum/rotonde-lumiere.mjs','the-unreal-museum/rotonde-anneau.js','the-unreal-museum/rotonde-murs.js','the-unreal-museum/rotonde-polices.mjs','the-unreal-museum/rotonde-mots.mjs','the-unreal-museum/rotonde-claveaux.mjs','the-unreal-museum/rotonde-galerie.mjs','the-unreal-museum/rotonde-galerie.js','the-unreal-museum/rotonde-passage.js','the-unreal-museum/rotonde-prenom.js','the-unreal-museum/rotonde-peintre.mjs','the-unreal-museum/rotonde-tableau.mjs','the-unreal-museum/rotonde-cimaise.mjs','the-unreal-museum/accueil-prenom.js','the-unreal-museum/accueil-film.mjs','the-unreal-museum/accueil-oeuvre.mjs','the-unreal-museum/rotonde-qr.mjs','the-unreal-museum/accueil-famille.mjs'];
    const missing=sources.flatMap(path=>auditStaticReferences(path,read(path),existsSync));
    assert.deepEqual(missing,[],'Broken local assets or imports: '+missing.join('; '));
  }],
  ['Two distinct mobile sticks and zoom are covered by actual browser tests',()=>{
    const nav=read('the-unreal-museum/museum-v5.js');
    const browser=read('.github/scripts/tem-e2e.mjs');
    assert.match(nav,/museum-v5-lookstick/);
    assert.match(nav,/museum-v5-joystick/);
    assert.match(nav,/museumZoomIn/);
    assert.match(nav,/museumZoomOut/);
    assert.match(browser,/PASS MOBILE SIMULTANEOUS LEFT LOOK \+ RIGHT MOVE/);
    assert.match(browser,/PASS MOBILE JOYSTICK LIVE DIRECTION CHANGE/);
    assert.match(browser,/PASS MOBILE ZOOM IN/);
  }],
  ['Guided tour nearest-stop and manual override stay wired',()=>{
    const engine=read('the-unreal-museum/engine3d.js');
    assert.match(engine,/routeResumeIndex/);
    assert.match(engine,/v5\.takeControl\(\)/);
    assert.match(engine,/v5\.releaseInputs\(\)/);
  }],
  ['Security tests remain enforced in CI and public health checks',()=>{
    const ci=read('.github/workflows/museum-3d-checks.yml');
    const smoke=read('.github/workflows/tem-smoke.yml');
    const marker='node --test the-unreal-museum/tests/security-hardening.test.mjs';
    assert.ok(ci.includes(marker)&&smoke.includes(marker));
  }]
];
let fail=0;
for(const [label,fn] of tests){try{fn();console.log('PASS '+label)}catch(error){fail++;console.error('::error::FAIL '+label+': '+error.message)}}
console.log('Museum coherence: '+tests.length+' checks, '+fail+' errors. Known design and cross-PR differences are tracked in PROJECT_STATE.md.');
if(fail)process.exitCode=1;
