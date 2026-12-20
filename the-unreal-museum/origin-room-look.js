/**
 * Pièce d'origine — essai visuel (marbre, or, sol réfléchissant, ciel).
 * Pour retrouver l'ancien rendu calcaire : mettre `enabled` à false.
 * Le reste du musée (parcours, cadres, allée, joysticks, secours 2D) ne change pas.
 *
 * Marbre : Marble005 d'ambientCG (CC0), albédo + normale + rugosité, 2K bureau / 1K mobile.
 * Kit : pilastre, plinthe, corniche, panneau et banquette (glTF meshopt), mêmes positions.
 * Or : MeshStandardMaterial metalness 1, environnement RoomEnvironment.
 * Sol : miroir planaire sur ordinateur. Sur téléphone, la salle est dupliquée sous un sol semi-transparent, sans second rendu.
 * Ciel : Sunflowers Pure Sky (CC0) sur ordinateur et sur téléphone.
 */
import * as THREE from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {
  FRAME,
  ENFILADE,
  enfiladeFrameLayout,
  originPilasters,
  frameAnchorX,
  frameRotationY,
  commercialFrameZ,
  wallInnerFaceX
} from "./origin-room-geometry.mjs?v=20261220fin3d1";
import { HALL_END_Z, canDecorateSlot } from "./origin-hall-layout.mjs?v=20261220fin3d1";
import {buildStoneShell, compactWallFrames, mountArchitectureKit, mountOrnateFrames, placeWarmHalos, placePictureLights, placeFrameReflections, framePoolTexture, sculptedFrameGeometry, frameOpening} from "./origin-room-build.js?v=20261220fin3d1";
import {galleryPlaster} from "./pbr-scanned.js?v=20261218murs";

export const enabled = true;

export {
  FRAME,
  frameAnchorX,
  frameRotationY,
  commercialFrameZ,
  LEGACY_FRAME_SIZE_M
} from "./origin-room-geometry.mjs?v=20261220fin3d1";
export {frameOpening} from "./origin-room-build.js?v=20261220fin3d1";

const geometryCache = new Map();

export function mouldedFrameGeometry(w, h) {
  const key = w.toFixed(4) + "x" + h.toFixed(4);
  let template = geometryCache.get(key);
  if (!template) {
    template = sculptedFrameGeometry(THREE, w, h);
    geometryCache.set(key, template);
  }
  // Inventory redraw disposes mesh geometries. Hand out a clone.
  return template.clone();
}

const plasterState = {nor: null, rough: null, on: 0, roughOn: 0, shaders: []};
function applyPlasterShader(shader) {
  if (!shader?.uniforms?.uPlasterNor) return;
  if (plasterState.nor) shader.uniforms.uPlasterNor.value = plasterState.nor;
  if (plasterState.rough) shader.uniforms.uPlasterRough.value = plasterState.rough;
  shader.uniforms.uPlaster.value = plasterState.on;
  shader.uniforms.uPlasterRoughOn.value = plasterState.roughOn;
}
function notePlasterShader(shader) {
  plasterState.shaders.push(shader);
  applyPlasterShader(shader);
}

function canvasPixel(r, g, b) {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 2, 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function loadMarbleMap(url, color) {
  const loader = new THREE.TextureLoader();
  return new Promise(resolve => {
    loader.load(url, tex => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, () => resolve(null));
  });
}

const MARBLE_GLSL = `
float mHash(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float mNoise(vec3 p){
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = mHash(i);
  float n100 = mHash(i + vec3(1.0, 0.0, 0.0));
  float n010 = mHash(i + vec3(0.0, 1.0, 0.0));
  float n110 = mHash(i + vec3(1.0, 1.0, 0.0));
  float n001 = mHash(i + vec3(0.0, 0.0, 1.0));
  float n101 = mHash(i + vec3(1.0, 0.0, 1.0));
  float n011 = mHash(i + vec3(0.0, 1.0, 1.0));
  float n111 = mHash(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
             mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
`;

const PLASTER_GLSL = `
vec3 plasterDetail(vec3 p, vec3 n){
  vec3 b = pow(abs(normalize(n)), vec3(4.0));
  b /= max(b.x + b.y + b.z, 0.0001);
  vec3 tx = texture2D(uPlasterNor, p.zy * 0.42).xyz * 2.0 - 1.0;
  vec3 ty = texture2D(uPlasterNor, p.xz * 0.42).xyz * 2.0 - 1.0;
  vec3 tz = texture2D(uPlasterNor, p.xy * 0.42).xyz * 2.0 - 1.0;
  return tx * b.x + ty * b.y + tz * b.z;
}
float plasterRough(vec3 p, vec3 n){
  vec3 b = pow(abs(normalize(n)), vec3(4.0));
  b /= max(b.x + b.y + b.z, 0.0001);
  return texture2D(uPlasterRough, p.zy * 0.42).r * b.x
       + texture2D(uPlasterRough, p.xz * 0.42).r * b.y
       + texture2D(uPlasterRough, p.xy * 0.42).r * b.z;
}
float cellFeather(vec2 uv){
  float y0 = uv.y < 0.50 ? 0.02 : 0.52;
  float y1 = uv.y < 0.50 ? 0.48 : 0.98;
  float x0 = uv.y < 0.50 ? (uv.x < 0.50 ? 0.02 : 0.52) : 0.15;
  float x1 = uv.y < 0.50 ? x0 + 0.46 : 0.85;
  float m = 0.045;
  return smoothstep(x0, x0 + m, uv.x) * (1.0 - smoothstep(x1 - m, x1, uv.x))
       * smoothstep(y0, y0 + m, uv.y) * (1.0 - smoothstep(y1 - m, y1, uv.y));
}
`;

const MARBLE_SAMPLE_GLSL = `
vec2 marbleRot(vec2 uv, float a){
  float c = cos(a), s = sin(a);
  return vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
}
vec3 marbleTri(sampler2D tex, vec3 p, vec3 n){
  vec3 b = pow(abs(normalize(n)), vec3(4.0));
  b /= max(b.x + b.y + b.z, 0.0001);
  float ang = 0.52;
  vec2 stretch = vec2(0.42, 1.15);
  vec2 uX = marbleRot(vec2(p.z, p.y) * uMarbleScale * stretch, ang);
  vec2 uY = marbleRot(vec2(p.x, p.z) * uMarbleScale * stretch, ang);
  vec2 uZ = marbleRot(vec2(p.x, p.y) * uMarbleScale * stretch.yx, ang);
  return texture2D(tex, uX).rgb * b.x + texture2D(tex, uY).rgb * b.y + texture2D(tex, uZ).rgb * b.z;
}
vec3 marbleStone(vec3 p, vec3 n){
  vec3 b = pow(abs(normalize(n)), vec3(4.0));
  b /= max(b.x + b.y + b.z, 0.0001);
  float ang = 0.52;
  vec2 stretch = vec2(0.42, 1.15);
  vec2 uX = marbleRot(vec2(p.z, p.y) * uMarbleScale * stretch, ang);
  vec2 uY = marbleRot(vec2(p.x, p.z) * uMarbleScale * stretch, ang);
  vec2 uZ = marbleRot(vec2(p.x, p.y) * uMarbleScale * stretch.yx, ang);
  vec3 tx = texture2D(uMarbleNor, uX).xyz * 2.0 - 1.0;
  vec3 ty = texture2D(uMarbleNor, uY).xyz * 2.0 - 1.0;
  vec3 tz = texture2D(uMarbleNor, uZ).xyz * 2.0 - 1.0;
  return tx * b.x + ty * b.y + tz * b.z;
}
float marbleGrit(vec3 p, vec3 n){
  vec3 b = pow(abs(normalize(n)), vec3(4.0));
  b /= max(b.x + b.y + b.z, 0.0001);
  float ang = 0.52;
  vec2 stretch = vec2(0.42, 1.15);
  vec2 uX = marbleRot(vec2(p.z, p.y) * uMarbleScale * stretch, ang);
  vec2 uY = marbleRot(vec2(p.x, p.z) * uMarbleScale * stretch, ang);
  vec2 uZ = marbleRot(vec2(p.x, p.y) * uMarbleScale * stretch.yx, ang);
  return texture2D(uMarbleRough, uX).r * b.x
       + texture2D(uMarbleRough, uY).r * b.y
       + texture2D(uMarbleRough, uZ).r * b.z;
}
`;

function marbleShader(shader, maps, lift, roughMix, floorEdge, mobileWarm, desktopLook, veinScale) {
  shader.uniforms.uMarbleLift = {value: lift};
  shader.uniforms.uMobileWarm = {value: mobileWarm};
  shader.uniforms.uDesktopLook = {value: desktopLook};
  shader.uniforms.uMarbleScale = {value: veinScale};
  shader.uniforms.uMarbleMap = {value: maps.color};
  shader.uniforms.uMarbleNor = {value: maps.normal};
  shader.uniforms.uMarbleRough = {value: maps.rough};
  shader.uniforms.uRoughMix = {value: roughMix};
  shader.uniforms.uFloorEdge = {value: floorEdge};
  shader.uniforms.uWallLight = {value: maps.wallLight};
  shader.uniforms.uWallNeutral = {value: maps.wallNeutral};
  shader.uniforms.uPlasterNor = {value: maps.plasterNor};
  shader.uniforms.uPlasterRough = {value: maps.plasterRough};
  shader.uniforms.uPlaster = {value: maps.plasterOn || 0};
  shader.uniforms.uPlasterRoughOn = {value: maps.plasterRoughOn || 0};
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vMarbleWp;\nvarying vec3 vMarbleN;\nvarying vec3 vRelief;")
    .replace("#include <begin_vertex>", `#include <begin_vertex>
	vec4 marbleWp = vec4(transformed, 1.0);
	mat3 marbleN = mat3(1.0);
	#ifdef USE_INSTANCING
		marbleWp = instanceMatrix * marbleWp;
		marbleN = mat3(instanceMatrix);
	#endif
	vMarbleWp = (modelMatrix * marbleWp).xyz;
	vMarbleN = normalize(mat3(modelMatrix) * marbleN * objectNormal);
	vRelief = vec3(1.0);
	#ifdef USE_COLOR
		vRelief = color.rgb;
	#endif`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>
varying vec3 vMarbleWp;
varying vec3 vMarbleN;
varying vec3 vRelief;
uniform float uMarbleLift;
uniform float uMarbleScale;
uniform float uRoughMix;
uniform float uFloorEdge;
uniform float uMobileWarm;
uniform float uDesktopLook;
uniform sampler2D uMarbleMap;
uniform sampler2D uMarbleNor;
uniform sampler2D uMarbleRough;
uniform sampler2D uWallLight;
uniform float uWallNeutral;
uniform sampler2D uPlasterNor;
uniform sampler2D uPlasterRough;
uniform float uPlaster;
uniform float uPlasterRoughOn;
${MARBLE_GLSL}
${PLASTER_GLSL}
${MARBLE_SAMPLE_GLSL}
float pictureNear(vec3 p){
  float dz = abs(p.z - 6.05);
  dz = min(dz, abs(p.z - 9.22));
  dz = min(dz, abs(p.z - 10.78));
  dz = min(dz, abs(p.z - 13.15));
  dz = min(dz, abs(p.z - 14.05));
  dz = min(dz, abs(p.z - 14.95));
  if (p.z > 17.2) {
    float m = mod(p.z - 24.6 + 1.75, 3.5);
    dz = abs(m - 1.75);
  }
  // Only the cone footprint stays at the old luminance. The marble between
  // frames, and the wall above that footprint, steps down.
  float nearZ = 1.0 - smoothstep(0.45, 2.7, dz);
  float yBand = 1.0 - smoothstep(0.40, 2.5, abs(p.y - 2.35));
  return nearZ * yBand;
}
vec2 wallLightUv(vec3 p, vec3 n){
  float ax = abs(n.x), az = abs(n.z);
  if (az >= ax && p.z > 16.15 && abs(p.x) < 4.55) {
    float u = clamp((p.x + 4.6) / 9.2, 0.0, 1.0);
    float v = clamp(p.y / 6.4, 0.0, 1.0);
    return vec2(0.15 + u * 0.70, 0.52 + v * 0.46);
  }
  float u = clamp(p.z / 18.0, 0.0, 1.0);
  float v = clamp(p.y / 6.4, 0.0, 1.0);
  float base = p.x < 0.0 ? 0.02 : 0.52;
  return vec2(base + u * 0.46, 0.02 + v * 0.46);
}`)
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
	vec3 alb = marbleTri(uMarbleMap, vMarbleWp, vMarbleN);
	float lum = dot(alb, vec3(0.2126, 0.7152, 0.0722));
	alb = mix(alb, vec3(0.955, 0.962, 0.972), 0.10);
	float vein = smoothstep(0.78, 0.42, lum);
	alb = mix(alb, alb * vec3(0.70, 0.73, 0.76), vein * 0.5);
	alb.r = min(1.0, alb.r + uMobileWarm * 0.030);
	alb.b = max(0.0, alb.b - uMobileWarm * 0.020);
	if (uFloorEdge > 0.5) {
		float jx = abs(fract(vMarbleWp.x / 2.6) - 0.5);
		float jz = abs(fract(vMarbleWp.z / 2.6) - 0.5);
		float joint = 1.0 - smoothstep(0.004, 0.02, min(jx, jz));
		alb = mix(alb, alb * vec3(0.90, 0.91, 0.92), joint * 0.55);
	}
	diffuseColor.rgb = alb * uMarbleLift * vRelief;
	#ifdef USE_LIGHTMAP
		float baked = dot(texture2D(lightMap, vLightMapUv).rgb, vec3(0.333));
		diffuseColor.rgb *= mix(0.94, 1.0, clamp(baked, 0.0, 1.0));
	#endif
	float wallUp = abs(vMarbleN.y);
	float hallWall = step(wallUp, 0.65) * step(0.18, vMarbleWp.y) * step(vMarbleWp.y, 6.15)
		* max(step(3.35, abs(vMarbleWp.x)), step(16.15, vMarbleWp.z) * step(abs(vMarbleWp.x), 4.55));
	if (hallWall > 0.5 && vMarbleWp.z > -0.2 && vMarbleWp.z < 18.2) {
		vec2 lightUv = wallLightUv(vMarbleWp, vMarbleN);
		vec3 cone = texture2D(uWallLight, lightUv).rgb;
		float coneLum = dot(cone, vec3(0.333));
		cone = mix(vec3(coneLum), cone, 0.42);
		float coverage = smoothstep(0.02, 0.40, coneLum) * cellFeather(lightUv);
		float along = step(abs(vMarbleN.x), abs(vMarbleN.z)) * step(16.15, vMarbleWp.z);
		along = max(along, 1.0 - smoothstep(15.4, 17.6, vMarbleWp.z));
		vec3 rel = clamp(cone / max(uWallNeutral, 0.05), vec3(0.76), vec3(1.62));
		if (uMobileWarm < 3.5) {
			float spill = smoothstep(2.02, 2.42, vMarbleWp.y);
			rel = mix(rel, min(rel, vec3(1.0)), spill);
		}
		diffuseColor.rgb *= mix(vec3(1.0), rel, coverage * along);
	}
	// Desktop walls away from the frames step down 11–15 %, a little more toward
	// the ceiling, so the warm cones read. The same amount leaves R and B.
	// Phone walls stay on the previous lift (uMobileWarm is below this test).
	if (uMobileWarm > 3.5 && wallUp < 0.65 && vMarbleWp.y > 0.18 && vMarbleWp.y < 6.05) {
		float nearFrame = pictureNear(vMarbleWp);
		float far = 1.0 - nearFrame;
		float up = smoothstep(2.3, 5.4, vMarbleWp.y);
		float crown = smoothstep(4.15, 5.5, vMarbleWp.y);
		float drop = far * mix(0.22, 0.30, up) + nearFrame * crown * 0.12;
		vec3 shaded = diffuseColor.rgb * (1.0 - drop);
		float gap = drop * 0.024;
		shaded.r += gap;
		shaded.b = max(0.0, shaded.b - gap * 0.2);
		diffuseColor.rgb = shaded;
	}
	if (vMarbleN.y < -0.4) {
		diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.97, 0.95), 0.72);
	}
	float vertical = step(abs(vMarbleN.y), 0.72);
	float toe = (1.0 - smoothstep(0.02, 0.22, vMarbleWp.y)) * vertical;
	diffuseColor.rgb *= mix(1.0, 0.88, toe);
	float pocket = smoothstep(0.28, 0.82, -vMarbleN.y) * smoothstep(4.5, 5.2, vMarbleWp.y);
	diffuseColor.rgb *= mix(1.0, 0.91, pocket);
	float rise = smoothstep(0.5, 5.7, vMarbleWp.y);
	diffuseColor.rgb *= mix(vec3(1.0, 0.985, 0.955), vec3(0.97, 0.988, 1.0), rise);`
    )
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
	if (vMarbleN.y < -0.45 && vMarbleWp.y > 5.4) {
		float opening = uDesktopLook > 0.5
			? 1.0 - smoothstep(3.05, 4.4, abs(vMarbleWp.x))
			: 1.0 - smoothstep(2.05, 4.5, abs(vMarbleWp.x));
		vec3 bounce = vec3(0.92, 0.96, 1.0);
		float gain = uDesktopLook > 0.5 ? (0.16 + 0.12 * opening) : (0.42 + 0.7 * opening);
		totalEmissiveRadiance += bounce * gain * 1.8;
	}
	if (vMarbleWp.y > 4.2 && abs(vMarbleN.y) < 0.55) {
		float wash = 0.2;
		if (uMobileWarm > 3.5) {
			float far = 1.0 - pictureNear(vMarbleWp);
			float crown = smoothstep(4.2, 5.6, vMarbleWp.y);
			wash *= mix(1.0, 0.34, max(far, crown * 0.85));
		}
		float skyRise = smoothstep(3.2, 5.8, vMarbleWp.y);
		vec3 skyTint = mix(vec3(1.0, 0.97, 0.93), vec3(0.90, 0.95, 1.0), skyRise);
		totalEmissiveRadiance += skyTint * wash;
	}`
    )
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
	float stone = uFloorEdge > 0.5 ? 0.62 : 0.48;
	normal = normalize(normal + marbleStone(vMarbleWp, vMarbleN) * stone);
	if (uPlaster > 0.5 && abs(vMarbleN.y) < 0.72) {
		normal = normalize(normal + plasterDetail(vMarbleWp, vMarbleN) * 0.16);
	}`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
	float grit = marbleGrit(vMarbleWp, vMarbleN);
	if (uFloorEdge > 0.5) {
		roughnessFactor = clamp(mix(roughnessFactor, grit, 0.32), 0.14, 0.4);
	} else {
		roughnessFactor = clamp(mix(roughnessFactor, grit, 0.5), 0.34, 0.8);
	}`);
  return shader;
}

function marbleMaterial(maps, {roughness, metalness, lift, roughMix, envMapIntensity, floorEdge, mobileWarm = 0, desktopLook = 0, veinScale = 0.28}) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness,
    metalness,
    envMapIntensity
  });
  material.onBeforeCompile = shader => {
    material.userData.shader = marbleShader(shader, maps, lift, roughMix, floorEdge ? 1 : 0, mobileWarm, desktopLook, veinScale);
  };
  material.customProgramCacheKey = () => "origin-marble-murs-" + lift + "-" + roughMix + "-" + (floorEdge ? 1 : 0) + "-" + mobileWarm + "-" + desktopLook;
  return material;
}

function pushMarble(materials, maps) {
  const names = {color: "uMarbleMap", normal: "uMarbleNor", rough: "uMarbleRough", wallLight: "uWallLight"};
  for (const mat of materials) {
    const shader = mat.userData.shader;
    if (!shader) continue;
    for (const key of Object.keys(names)) {
      if (maps[key]) shader.uniforms[names[key]].value = maps[key];
    }
    if (maps.wallNeutral) shader.uniforms.uWallNeutral.value = maps.wallNeutral;
    if (shader.uniforms.uPlasterNor && maps.plasterNor) shader.uniforms.uPlasterNor.value = maps.plasterNor;
    if (shader.uniforms.uPlasterRough && maps.plasterRough) shader.uniforms.uPlasterRough.value = maps.plasterRough;
    if (shader.uniforms.uPlaster) shader.uniforms.uPlaster.value = maps.plasterOn || 0;
    if (shader.uniforms.uPlasterRoughOn) shader.uniforms.uPlasterRoughOn.value = maps.plasterRoughOn || 0;
  }
}

function wallLightPlaceholder() {
  const data = new Uint8Array([130, 130, 130, 255]);
  const tex = new THREE.DataTexture(data, 1, 1);
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createOriginMaterials({mobile}) {
  const maps = {
    color: canvasPixel(214, 210, 204),
    normal: canvasPixel(128, 128, 255),
    rough: canvasPixel(40, 40, 40),
    wallLight: wallLightPlaceholder(),
    wallNeutral: 122 / 255,
    plasterNor: canvasPixel(128, 128, 255),
    plasterRough: canvasPixel(180, 180, 180),
    plasterOn: 0,
    plasterRoughOn: 0
  };
  const gold = new THREE.MeshStandardMaterial({
    color: 0xc9983f,
    metalness: 0.92,
    roughness: 0.38,
    envMapIntensity: mobile ? 0.62 : 0.78
  });
  // The arris used to clip to pure white. Cap the linear highlight so the
  // gold reflection stays, and no channel reaches 255 after tone mapping.
  gold.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      "gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.62));\n#include <tonemapping_fragment>"
    );
  };
  const wall = marbleMaterial(maps, {
    roughness: 0.46,
    metalness: 0,
    lift: mobile ? 1.06 : 1.12,
    roughMix: 0.12,
    envMapIntensity: 0.22,
    mobileWarm: mobile ? 2.45 : 4.15,
    desktopLook: 1,
    // One large slab on the desktop walls. Mobile keeps the previous scale.
    veinScale: mobile ? 0.28 : 0.09
  });
  const floor = marbleMaterial(maps, {
    roughness: mobile ? 0.16 : 0.18,
    metalness: 0,
    lift: mobile ? 1.04 : 0.78,
    roughMix: 0.08,
    envMapIntensity: mobile ? 0.9 : 0.08,
    floorEdge: true,
    mobileWarm: mobile ? 0.15 : 0,
    desktopLook: 1
  });
  floor.polygonOffset = true;
  floor.polygonOffsetFactor = 1;
  floor.polygonOffsetUnits = 1;
  const tracked = [wall, floor];
  const size = mobile ? "1k" : "2k";
  const stem = "./assets/marble/marble005-";
  const wallFile = mobile ? "hall-walls-1k.webp" : "hall-walls.webp";
  Promise.all([
    loadMarbleMap(stem + "color-" + size + ".jpg", true),
    loadMarbleMap(stem + "normal-" + size + ".jpg", false),
    loadMarbleMap(stem + "rough-" + size + ".jpg", false),
    loadMarbleMap("./assets/hall/" + wallFile + "?v=20261204j37c", false)
  ]).then(([color, normal, rough, wallLight]) => {
    if (color) maps.color = color;
    if (normal) maps.normal = normal;
    if (rough) maps.rough = rough;
    if (wallLight) {
      wallLight.colorSpace = THREE.LinearSRGBColorSpace;
      wallLight.wrapS = wallLight.wrapT = THREE.ClampToEdgeWrapping;
      wallLight.flipY = true;
      wallLight.generateMipmaps = false;
      wallLight.minFilter = THREE.LinearFilter;
      wallLight.magFilter = THREE.LinearFilter;
      maps.wallLight = wallLight;
    }
    pushMarble(tracked, maps);
    const overlay = document.getElementById("walkOverlay");
    if (overlay) overlay.dataset.originMarble = color && normal && rough ? "ready" : "fallback";
  });
  galleryPlaster(mobile).then(({normal, rough}) => {
    if (normal) {
      maps.plasterNor = normal;
      maps.plasterOn = 1;
      plasterState.nor = normal;
      plasterState.on = 1;
    }
    if (rough) {
      maps.plasterRough = rough;
      maps.plasterRoughOn = 1;
      plasterState.rough = rough;
      plasterState.roughOn = 1;
    }
    pushMarble(tracked, maps);
    for (const shader of plasterState.shaders) applyPlasterShader(shader);
    const plasterOverlay = document.getElementById("walkOverlay");
    if (plasterOverlay) plasterOverlay.dataset.originPlaster = normal ? "ready" : "fallback";
  });
  return {
    gold,
    frame: carvedFrameMaterial(mobile),
    wall,
    floor,
    track(material) {
      tracked.push(material);
      if (material.userData.shader) pushMarble([material], maps);
    }
  };
}

function cloudVolume({THREE, mobile}) {
  // Phone: the j16 cumulus cards, in front of Kloofendal. Desktop: the photo
  // carries the cumulus, and these cards discard so they cannot leave a blotch.
  const puffs = mobile
    ? [[-0.15, 5.7, 5.2, 3.2], [0.55, 5.45, 7.4, 2.6], [-0.45, 5.85, 9.6, 2.8],
      [0.2, 5.55, 12.2, 3.0], [-0.25, 5.75, 15.0, 2.5]]
    : [[-1.3, 8.6, 7.4, 8.2], [1.5, 8.3, 13.2, 7.4], [-0.2, 9.1, 21.0, 6.8]];
  const cloudMain = `
        discard;
  `;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: true,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorld;
      void main() {
        vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float size = length((instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 world = center + right * position.x * size + up * position.y * size;
        vUv = uv;
        vWorld = world;
        vSeed = center.z * 0.37 + center.x * 1.7;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorld;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      void main() {
        ${cloudMain}
      }
    `
  }), puffs.length);
  const dummy = new THREE.Object3D();
  puffs.forEach(([x, y, z, size], index) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(size, size, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  mesh.name = "origin-cloud-volume";
  return mesh;
}

function adoptMarble(mat, source, trackMarble) {
  mat.onBeforeCompile = shader => {
    const previous = source.userData.shader;
    source.onBeforeCompile(shader);
    mat.userData.shader = source.userData.shader;
    source.userData.shader = previous;
    if (trackMarble) trackMarble(mat);
  };
}

function mountModelledPartitions({THREE, scene, wallMaterial, trackMarble, mobile, length}) {
  const overlay = document.getElementById("walkOverlay");
  const loader = new GLTFLoader();
  loader.load("./assets/kit/origin-partitions.glb?v=20261128j25", gltf => {
    const named = {};
    gltf.scene.traverse(obj => {
      if (obj.isMesh) named[obj.name] = obj;
    });
    // Own solid stone. The shared marble shader, with vertex colours, drew the
    // doorway jamb as a pale veil in front of the frames. The wall itself stays
    // on the marble shader. This slab stays, opaque, and writes depth.
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe6e1d8,
      roughness: 0.8,
      metalness: 0,
      envMapIntensity: 0.2,
      side: THREE.DoubleSide,
      transparent: false,
      opacity: 1,
      depthWrite: true,
      depthTest: true
    });
    // Plaster grain in world space. The modelled slab has no usable tile of UVs.
    mat.onBeforeCompile = shader => {
      shader.uniforms.uPlasterNor = {value: plasterState.nor || canvasPixel(128, 128, 255)};
      shader.uniforms.uPlasterRough = {value: plasterState.rough || canvasPixel(180, 180, 180)};
      shader.uniforms.uPlaster = {value: plasterState.on};
      shader.uniforms.uPlasterRoughOn = {value: plasterState.roughOn};
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vPlasterWp;\nvarying vec3 vPlasterN;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
	vec4 plasterWp = vec4(transformed, 1.0);
	mat3 plasterN = mat3(1.0);
	#ifdef USE_INSTANCING
		plasterWp = instanceMatrix * plasterWp;
		plasterN = mat3(instanceMatrix);
	#endif
	vPlasterWp = (modelMatrix * plasterWp).xyz;
	vPlasterN = normalize(mat3(modelMatrix) * plasterN * objectNormal);`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vPlasterWp;
varying vec3 vPlasterN;
uniform sampler2D uPlasterNor;
uniform sampler2D uPlasterRough;
uniform float uPlaster;
uniform float uPlasterRoughOn;
${PLASTER_GLSL}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
	if (uPlaster > 0.5) {
		normal = normalize(normal + plasterDetail(vPlasterWp, vPlasterN) * 0.72);
	}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
	if (uPlasterRoughOn > 0.5) {
		roughnessFactor = clamp(mix(roughnessFactor, plasterRough(vPlasterWp, vPlasterN), 0.55), 0.55, 0.94);
	}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
	float toe = 1.0 - smoothstep(0.02, 0.22, vPlasterWp.y);
	diffuseColor.rgb *= mix(1.0, 0.86, toe);
	float pocket = smoothstep(0.28, 0.82, -vPlasterN.y) * smoothstep(2.4, 3.15, vPlasterWp.y);
	diffuseColor.rgb *= mix(1.0, 0.90, pocket);`);
      notePlasterShader(shader);
    };
    mat.customProgramCacheKey = () => "origin-partition-plaster";
    const dummy = new THREE.Object3D();
    const place = (mesh, spots) => {
      if (!mesh || !spots.length) return;
      const inst = new THREE.InstancedMesh(mesh.geometry, mat, spots.length);
      spots.forEach((spot, index) => {
        dummy.position.set(spot[0], spot[1], spot[2]);
        dummy.rotation.set(0, 0, 0);
        // The modelled slab is ±0.45 m. The plan wall is ±0.25 m.
        dummy.scale.set(1, 1, ENFILADE.thickness / 0.9);
        dummy.updateMatrix();
        inst.setMatrixAt(index, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = false;
      inst.name = mesh.name;
      scene.add(inst);
    };
    const zs = (mobile ? ENFILADE.zs.slice(0, 1) : ENFILADE.zs).filter(z => z > HALL_END_Z + 0.2);
    if (named["partition-side"] && zs[0] != null && mobile) place(named["partition-side"], [[0, 0, zs[0]]]);
    if (!mobile && named["partition-center"]) {
      place(named["partition-center"], zs.map(z => [0, 0, z]));
    }
    if (Number.isFinite(zs[0])) {
      const graze = new THREE.SpotLight(0xfff0d4, mobile ? 5 : 6.5, 10, 0.7, 0.7, 1.2);
      graze.position.set(-3.1, 3.4, zs[0] - 1.4);
      graze.target.position.set(-0.6, 1.4, zs[0]);
      graze.castShadow = false;
      graze.name = "origin-partition-graze";
      scene.add(graze);
      scene.add(graze.target);
    }
    if (overlay) overlay.dataset.originPartitions = "ready";
  }, undefined, () => {
    if (overlay) overlay.dataset.originPartitions = "fallback";
  });
}

const pendingPaintings = [];
const PAINTING_APPROACH = 12;
let paintingAnisotropy = 8;

function brushedGold(mobile) {
  const gold = new THREE.MeshStandardMaterial({
    color: 0xc9a45a,
    metalness: 0.9,
    roughness: 0.42,
    envMapIntensity: mobile ? 0.4 : 0.55
  });
  gold.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      "gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.62));\n#include <tonemapping_fragment>"
    );
  };
  gold.customProgramCacheKey = () => "origin-enfilade-brass";
  return gold;
}

function carvedFrameMaterial(mobile) {
  const loader = new THREE.TextureLoader();
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.72,
    roughness: 0.46,
    envMapIntensity: mobile ? 0.42 : 0.58
  });
  const apply = (url, key, color) => {
    loader.load(url, tex => {
      tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 4;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      material[key] = tex;
      material.needsUpdate = true;
    });
  };
  apply("./assets/models/frame-carved-color.webp?v=20261219stele", "map", true);
  apply("./assets/models/frame-carved-normal.webp?v=20261219stele", "normalMap", false);
  apply("./assets/models/frame-carved-rough.webp?v=20261219stele", "roughnessMap", false);
  material.normalScale = new THREE.Vector2(0.85, 0.85);
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      "gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.62));\n#include <tonemapping_fragment>"
    );
  };
  material.customProgramCacheKey = () => "origin-carved-frame";
  return material;
}

function canvasMaterial(mobile) {
  // Phone lighting is lower. A standard material made the enfilade canvases
  // about 30 % darker than the unlit planes on main. The phone keeps that plane.
  if (mobile) {
    return new THREE.MeshBasicMaterial({color: 0xf4f0ea, toneMapped: true});
  }
  const blank = canvasPixel(244, 240, 234);
  blank.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: blank,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0,
    envMapIntensity: 0.14
  });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
	float weave = sin(vMapUv.x * 680.0) * sin(vMapUv.y * 680.0);
	normal = normalize(normal + vec3(weave * 0.04, weave * 0.025, 0.0));`)
      .replace("#include <tonemapping_fragment>",
        "gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.93));\n#include <tonemapping_fragment>");
  };
  mat.customProgramCacheKey = () => "origin-canvas-weave";
  return mat;
}

function placeEnfilade({THREE, scene, half, height, wallMaterial, mobile, trackMarble, length}) {
  mountModelledPartitions({THREE, scene, wallMaterial, trackMarble, mobile, length});
  const dummy = new THREE.Object3D();
  const frames = (mobile ? enfiladeFrameLayout().slice(0, 1) : enfiladeFrameLayout()).filter(frame => frame.z >= HALL_END_Z);
  if (!frames.length) return;
  const sample = frames[0];
  const lips = new THREE.InstancedMesh(mouldedFrameGeometry(sample.w, sample.h), carvedFrameMaterial(mobile), frames.length);
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), hangShadowMaterialLocal(THREE), frames.length);
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), enfiladeLightMaterial(), frames.length);
  const paintings = [
    "pd-01.jpg", "pd-02.jpg", "pd-03.jpg", "pd-04.jpg", "pd-05.jpg", "pd-06.jpg",
    "pd-07.jpg", "pd-08.jpg", "pd-09.jpg", "pd-10.jpg", "pd-01.jpg", "pd-01.jpg"
  ];
  const paintingLoader = new THREE.TextureLoader();
  frames.forEach((frame, frameIndex) => {
    dummy.position.set(frame.x, frame.y, frame.z);
    dummy.rotation.set(0, Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lips.setMatrixAt(frameIndex, dummy.matrix);
    dummy.position.set(frame.x, frame.y - 0.02, frame.z + 0.03);
    dummy.scale.set(frame.w + 0.36, frame.h + 0.44, 1);
    dummy.updateMatrix();
    shadows.setMatrixAt(frameIndex, dummy.matrix);
    dummy.position.set(frame.x, frame.y + frame.h * 0.22, frame.z - 0.02);
    dummy.scale.set(frame.w * 1.15, frame.h * 0.72, 1);
    dummy.updateMatrix();
    lights.setMatrixAt(frameIndex, dummy.matrix);
    const mat = canvasMaterial(mobile);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(frame.w, frame.h), mat);
    art.position.set(frame.x, frame.y, frame.z + 0.012);
    art.rotation.y = Math.PI;
    art.name = "origin-enfilade-art";
    scene.add(art);
    pendingPaintings.push({
      x: frame.x, z: frame.z, mat, mobile,
      url: paintingUrl(paintings[frameIndex], mobile),
      loaded: false, loader: paintingLoader
    });
  });
  lips.instanceMatrix.needsUpdate = true;
  shadows.instanceMatrix.needsUpdate = true;
  lights.instanceMatrix.needsUpdate = true;
  lips.name = "origin-enfilade-frame";
  shadows.name = "origin-enfilade-shadow";
  lights.name = "origin-enfilade-light";
  for (const mesh of [lips, shadows, lights]) {
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    scene.add(mesh);
  }
  framePoolTexture(THREE).then(tex => {
    if (!tex) return;
    lights.material.map = tex;
    lights.material.needsUpdate = true;
  });
}

function hangShadowMaterialLocal(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const u = Math.abs(x / 63 - 0.5) * 2;
      const v = Math.abs(y / 63 - 0.5) * 2;
      const alpha = Math.round(Math.pow(Math.max(0, 1 - Math.max(u, v)), 1.6) * 64);
      const i = (y * 64 + x) * 4;
      img.data[i] = 42;
      img.data[i + 1] = 36;
      img.data[i + 2] = 30;
      img.data[i + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, toneMapped: true,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
  });
}

function enfiladeLightMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xd8c4a4,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
    toneMapped: true
  });
}

function placeDepthPiers({THREE, scene, wallMaterial, trackMarble, half, height, length}) {
  const posts = originPilasters({half, length}).filter(post => post.z >= HALL_END_Z && post.z < 24);
  if (!posts.length) return;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const colors = [];
  const position = geo.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const shade = position.getZ(i) < -0.49 ? 0.94 : 1.0;
    colors.push(shade, shade, shade);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mat = wallMaterial.clone();
  mat.vertexColors = true;
  mat.customProgramCacheKey = () => wallMaterial.customProgramCacheKey() + "-pier";
  adoptMarble(mat, wallMaterial, trackMarble);
  const mesh = new THREE.InstancedMesh(geo, mat, posts.length);
  const dummy = new THREE.Object3D();
  posts.forEach((post, index) => {
    const face = wallInnerFaceX(post.side, half);
    const into = 0.92;
    dummy.position.set(face - post.side * (into / 2), height * 0.48, post.z);
    dummy.scale.set(into, height * 0.96, 0.64);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.name = "origin-depth-piers";
  scene.add(mesh);
}

function mirrorable(obj) {
  if (!obj.visible || obj.userData?.mirrorCopy) return false;
  const name = obj.name || "";
  // Entrance pieces only. The full shell and the kit run the whole 140 m
  // gallery; copying them stalled the guided tour under SwiftShader.
  if (name === "origin-depth-piers") return true;
  if (name === "origin-enfilade-art" || name === "origin-enfilade-frame") return true;
  if (name === "origin-hall-display") return true;
  return false;
}

function placeMobileRoomMirror({
  THREE, scene, floorMesh, floorMaterial, wallMaterial, trackMarble, half, height, length
}) {
  // First hall only, flipped under a short slab. The mirrored meshes are not
  // colliders and do not raycast. No delayed copies: those recompiled shaders
  // while the guided tour was trying to move.
  const root = new THREE.Group();
  root.name = "origin-room-mirror";
  root.position.y = 0.16;
  root.scale.y = -1;
  scene.add(root);
  const mirrorMat = wallMaterial.clone();
  adoptMarble(mirrorMat, wallMaterial, trackMarble);
  mirrorMat.side = THREE.DoubleSide;
  const hall = 22;
  const yMid = height * 0.5;
  const nearSpan = hall - HALL_END_Z;
  const nearMid = HALL_END_Z + nearSpan / 2;
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mirrorMat, 3);
  const dummy = new THREE.Object3D();
  [
    [-(half + 0.03), yMid, nearMid, 0.22, height, nearSpan],
    [half + 0.03, yMid, nearMid, 0.22, height, nearSpan],
    [0, yMid, HALL_END_Z, half * 2, height, 0.5]
  ].forEach((spot, index) => {
    dummy.position.set(spot[0], spot[1], spot[2]);
    dummy.scale.set(spot[3], spot[4], spot[5]);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    walls.setMatrixAt(index, dummy.matrix);
  });
  walls.instanceMatrix.needsUpdate = true;
  walls.castShadow = false;
  walls.receiveShadow = false;
  walls.raycast = () => {};
  walls.frustumCulled = true;
  walls.name = "origin-room-mirror-walls";
  root.add(walls);
  const seen = new Set();
  const refresh = () => {
    scene.updateMatrixWorld(true);
    const found = [];
    scene.traverse(obj => {
      if ((!obj.isMesh && !obj.isInstancedMesh) || !mirrorable(obj) || seen.has(obj)) return;
      found.push(obj);
    });
    for (const source of found) {
      seen.add(source);
      const copy = source.clone();
      copy.userData.mirrorCopy = true;
      copy.raycast = () => {};
      copy.castShadow = false;
      copy.receiveShadow = false;
      copy.frustumCulled = true;
      copy.matrix.copy(source.matrixWorld);
      copy.matrixAutoUpdate = false;
      copy.name = "origin-room-mirror-piece";
      const mats = Array.isArray(copy.material) ? copy.material : [copy.material];
      for (const mat of mats) if (mat) mat.side = THREE.DoubleSide;
      root.add(copy);
    }
  };
  const shellFloor = scene.getObjectByName("origin-shell-floor");
  if (shellFloor) shellFloor.visible = false;
  if (floorMesh) floorMesh.visible = false;
  const nearMat = floorMaterial.clone();
  adoptMarble(nearMat, floorMaterial, trackMarble);
  nearMat.transparent = true;
  nearMat.opacity = 0.38;
  nearMat.depthWrite = false;
  const near = new THREE.Mesh(new THREE.BoxGeometry(half * 2 - 0.2, 0.08, nearSpan), nearMat);
  near.position.set(0, 0.04, nearMid);
  near.name = "origin-shell-floor-near";
  near.renderOrder = 2;
  near.receiveShadow = true;
  scene.add(near);
  const farLen = Math.max(1, length - hall - 0.2);
  const far = new THREE.Mesh(new THREE.BoxGeometry(half * 2 - 0.2, 0.08, farLen), floorMaterial);
  far.position.set(0, 0.04, hall + farLen / 2);
  far.name = "origin-shell-floor-far";
  far.receiveShadow = true;
  scene.add(far);
  return {refresh};
}

function skyMaterial(mobile) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
    uniforms: {uMap: {value: null}, uOffset: {value: new THREE.Vector2(0.10, 0)}},
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: mobile ? `
      uniform sampler2D uMap;
      uniform vec2 uOffset;
      varying vec2 vUv;
      void main() {
        vec3 src = texture2D(uMap, vUv + uOffset).rgb;
        float l = dot(src, vec3(0.2126, 0.7152, 0.0722));
        vec3 col = mix(src, vec3(0.96, 0.97, 0.98), 0.48);
        col = mix(col, vec3(max(l, 0.82)), 0.04);
        col = min(col, vec3(0.86));
        gl_FragColor = vec4(col, 1.0);
      }
    ` : `
      uniform sampler2D uMap;
      uniform vec2 uOffset;
      varying vec2 vUv;
      void main() {
        vec3 src = texture2D(uMap, vUv + uOffset).rgb;
        float l = dot(src, vec3(0.2126, 0.7152, 0.0722));
        vec3 col = mix(src, vec3(0.99, 0.995, 1.0), 0.94);
        col = mix(col, vec3(max(l, 0.93)), 0.40);
        col = min(col, vec3(0.94));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const size = "2k";
  const loader = new THREE.TextureLoader();
  loader.load("./assets/sky/sunflowers-" + size + ".jpg?v=20261128j25", tex => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 8;
    tex.offset.x = 0.10;
    tex.needsUpdate = true;
    material.uniforms.uMap.value = tex;
    const overlay = document.getElementById("walkOverlay");
    if (overlay) overlay.dataset.originSky = "ready";
  }, undefined, () => {
    const overlay = document.getElementById("walkOverlay");
    if (overlay) overlay.dataset.originSky = "fallback";
  });
  return material;
}

const reflectorShader = {
  name: "OriginMarbleReflector",
  uniforms: {
    color: {value: null},
    tDiffuse: {value: null},
    textureMatrix: {value: null}
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying float vDist;
    varying vec3 vWorld;
    varying vec3 vNormal;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      vNormal = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDist = length(mv.xyz);
      gl_Position = projectionMatrix * mv;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    varying float vDist;
    varying vec3 vWorld;
    varying vec3 vNormal;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      float reach = smoothstep(2.0, 16.0, vDist);
      float rad = mix(0.0018, 0.016, reach);
      vec4 center = texture2DProj(tDiffuse, vUv);
      vec4 blur = (
        center * 2.0
        + texture2DProj(tDiffuse, vUv + vec4(rad, 0.0, 0.0, 0.0))
        + texture2DProj(tDiffuse, vUv + vec4(-rad, 0.0, 0.0, 0.0))
        + texture2DProj(tDiffuse, vUv + vec4(0.0, rad, 0.0, 0.0))
        + texture2DProj(tDiffuse, vUv + vec4(0.0, -rad, 0.0, 0.0))
        + texture2DProj(tDiffuse, vUv + vec4(rad, rad, 0.0, 0.0))
        + texture2DProj(tDiffuse, vUv + vec4(-rad, -rad, 0.0, 0.0))
      ) / 8.0;
      vec3 n = normalize(vNormal);
      vec3 viewDir = normalize(cameraPosition - vWorld);
      float facing = abs(dot(n, viewDir));
      float fresnel = pow(1.0 - facing, 4.0);
      float mirror = mix(0.10, 0.62, fresnel);
      mirror *= mix(1.0, 0.72, reach);
      vec3 refl = blur.rgb * vec3(0.72, 0.735, 0.75);
      gl_FragColor = vec4(refl, mirror);
    }`
};

function isFlutedBay(mesh) {
  const p = mesh.geometry?.parameters;
  if (!p || p.depth === undefined || p.width === undefined) return false;
  const key = [p.width, p.height, p.depth].map(n => Math.round(n * 1000)).join(",");
  return key === "52,3280,3160" || key === "16,3270,14" || key === "45,45,3060";
}

function paintingUrl(name, mobile) {
  const file = mobile ? name.replace(/\.jpg$/, "-m.jpg") : name.replace(/\.jpg$/, ".webp");
  return "./assets/paintings/" + file + "?v=20261217webp";
}

export function approachPaintings(x, z) {
  for (const item of pendingPaintings) {
    if (item.loaded) continue;
    const dx = x - item.x;
    const dz = z - item.z;
    if (dx * dx + dz * dz > PAINTING_APPROACH * PAINTING_APPROACH) continue;
    item.loaded = true;
    item.loader.load(item.url, tex => {
      preparePainting(tex);
      item.mat.map = tex;
      item.mat.needsUpdate = true;
    });
  }
}

function preparePainting(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, paintingAnisotropy);
  tex.needsUpdate = true;
}

function placeHallDisplays({THREE, interactive, mobile}) {
  const hosts = [];
  interactive.traverse(obj => {
    if (obj.userData?.wallFrame !== "commercial") return;
    const slot = obj.userData.slot;
    if (!canDecorateSlot(slot) || obj.position.z > HALL_END_Z) return;
    hosts.push(obj);
  });
  if (!hosts.length) return;
  const cols = 4;
  const rows = 3;
  const atlas = document.createElement("canvas");
  const atlasSize = mobile ? 2048 : 4096;
  atlas.width = atlasSize;
  atlas.height = atlasSize;
  const ctx = atlas.getContext("2d");
  ctx.fillStyle = "#1c1916";
  ctx.fillRect(0, 0, atlas.width, atlas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // The plate is what the visitor reads. A painting here hid « À exposer ».
  // One atlas, one draw, same mesh. Ivory, dark ink, no light of its own.
  const cellPxW = atlas.width / cols;
  const cellPxH = atlas.height / rows;
  hosts.forEach((_, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    paintFreePlate(ctx, col * cellPxW, row * cellPxH, cellPxW, cellPxH);
  });
  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = mobile ? 8 : 16;
  map.needsUpdate = true;
  const cellW = 1 / cols;
  const cellH = 1 / rows;
  const geo = new THREE.PlaneGeometry(1, 1);
  const offsets = new Float32Array(hosts.length * 2);
  hosts.forEach((_, index) => {
    offsets[index * 2] = (index % cols) * cellW;
    offsets[index * 2 + 1] = (rows - 1 - Math.floor(index / cols)) * cellH;
  });
  geo.setAttribute("uvOffset", new THREE.InstancedBufferAttribute(offsets, 2));
  const material = new THREE.MeshBasicMaterial({map, color: 0xffffff, toneMapped: true});
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <uv_pars_vertex>", "#include <uv_pars_vertex>\nattribute vec2 uvOffset;\nvarying vec2 vOilUv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvOilUv = uv * vec2(" + cellW + ", " + cellH + ") + uvOffset;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <uv_pars_fragment>", "#include <uv_pars_fragment>\nvarying vec2 vOilUv;")
      .replace(
        "#include <map_fragment>",
        "vec4 sampledDiffuseColor = texture2D(map, vOilUv);\ndiffuseColor *= sampledDiffuseColor;"
      );
  };
  const art = new THREE.InstancedMesh(geo, material, hosts.length);
  art.name = "origin-hall-display";
  art.raycast = () => {};
  art.frustumCulled = false;
  const local = new THREE.Object3D();
  const scratch = new THREE.Matrix4();
  hosts.forEach((host, index) => {
    host.updateWorldMatrix(true, false);
    local.position.set(0, 0, 0.034);
    local.scale.set(Math.max(0.08, host.userData.w - 0.06), Math.max(0.08, host.userData.h - 0.06), 1);
    local.rotation.set(0, 0, 0);
    local.updateMatrix();
    scratch.multiplyMatrices(host.matrixWorld, local.matrix);
    art.setMatrixAt(index, scratch);
  });
  art.instanceMatrix.needsUpdate = true;
  interactive.add(art);
}

function paintFreePlate(ctx, x, y, w, h) {
  ctx.fillStyle = "#f3eee4";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#5c554c";
  ctx.lineWidth = Math.max(3, Math.round(Math.min(w, h) * 0.014));
  const inset = Math.round(Math.min(w, h) * 0.07);
  ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  // The accent of « À » counts. Ink stays 8% in from each side, and inside the rule.
  const padX = Math.max(w * 0.08, inset + ctx.lineWidth);
  const padY = Math.max(h * 0.08, inset + ctx.lineWidth);
  const label = "À exposer";
  const sub = "ESPACE LIBRE";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const measure = (text) => {
    const m = ctx.measureText(text);
    const left = Number.isFinite(m.actualBoundingBoxLeft) ? m.actualBoundingBoxLeft : 0;
    const right = Number.isFinite(m.actualBoundingBoxRight) ? m.actualBoundingBoxRight : m.width;
    const ascent = Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : 0;
    const descent = Number.isFinite(m.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : 0;
    return {
      width: Math.max(m.width, left + right),
      ascent: ascent || m.width * 0.08,
      descent: descent || m.width * 0.02
    };
  };
  let size = Math.round(h * 0.16);
  while (size > 28) {
    ctx.font = "500 " + size + "px Georgia";
    if (measure(label).width <= w - padX * 2) break;
    size -= 2;
  }
  let small = Math.max(18, Math.round(size * 0.42));
  while (small > 14) {
    ctx.font = "600 " + small + "px Arial";
    if (measure(sub).width <= w - padX * 2) break;
    small -= 1;
  }
  ctx.font = "500 " + size + "px Georgia";
  let title = measure(label);
  ctx.font = "600 " + small + "px Arial";
  let note = measure(sub);
  const gap = Math.round(size * 0.34);
  let block = title.ascent + title.descent + gap + note.ascent + note.descent;
  const room = h - padY * 2;
  if (block > room && size > 28) {
    const scale = room / block;
    size = Math.max(28, Math.floor(size * scale));
    small = Math.max(14, Math.round(size * 0.42));
    ctx.font = "500 " + size + "px Georgia";
    title = measure(label);
    ctx.font = "600 " + small + "px Arial";
    note = measure(sub);
    block = title.ascent + title.descent + gap + note.ascent + note.descent;
  }
  const top = y + Math.max(padY, (h - block) / 2);
  ctx.fillStyle = "#241e16";
  ctx.font = "500 " + size + "px Georgia";
  ctx.fillText(label, x + w / 2, top + title.ascent);
  ctx.fillStyle = "#3a342c";
  ctx.font = "600 " + small + "px Arial";
  ctx.fillText(sub, x + w / 2, top + title.ascent + title.descent + gap + note.ascent);
}

function placeDesktopWell(THREE, scene, length) {
  // A milky column either stayed invisible or burned to 255. It is not drawn.
  // Thin cornices at the wall tops. The well between them is most of the ceiling.
  const soffitMat = new THREE.MeshStandardMaterial({color: 0xf3f0ea, roughness: 0.7, metalness: 0});
  const soffits = [];
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, Math.max(8, length - 1)), soffitMat);
    slab.position.set(side * 4.22, 6.34, length / 2);
    slab.castShadow = false;
    slab.receiveShadow = false;
    slab.name = "origin-sky-soffit";
    scene.add(slab);
    soffits.push(slab);
  }
  return {soffits};
}

function placeDesktopRocks(THREE, scene) {
  const group = new THREE.Group();
  group.name = "origin-float-rocks";
  scene.add(group);
  // Two scanned stones, instanced. [x, z, meters, spin, bottom]. Bottoms stay above head height.
  const sets = [
    {url: "./assets/rocks/ph-a/model.gltf?v=20261204j37c", spots: [
      [-2.15, 7.8, 2.0, 0.4, 4.5],
      [2.2, 8.6, 1.9, 1.3, 4.2],
      [-2.3, 10.6, 1.4, 1.6, 3.3],
      [1.1, 10.0, 1.15, 0.6, 3.7],
      [-1.3, 15.5, 1.3, 2.0, 3.6],
      [0.2, 20.0, 1.2, 1.1, 4.0],
      [-0.5, 14.5, 1.05, 0.3, 5.0],
      [0.15, 24.5, 1.1, 1.8, 3.4],
      [-1.45, 9.4, 1.05, 0.9, 3.85],
      [0.3, 8.0, 0.9, 1.5, 5.35],
      [1.65, 16.8, 1.05, 0.4, 3.45]
    ]},
    {url: "./assets/rocks/ph-b/model.gltf?v=20261204j37c", spots: [
      [0.9, 9.0, 0.95, 1.1, 5.1],
      [-0.8, 9.6, 1.1, 0.5, 3.4],
      [2.2, 11.2, 1.15, 1.8, 3.1],
      [-1.85, 8.4, 1.0, 0.7, 2.45],
      [1.55, 8.7, 0.95, 2.1, 2.45],
      [-0.2, 12.0, 1.05, 1.4, 2.45],
      [1.25, 13.8, 1.0, 0.4, 2.5],
      [1.5, 18.0, 1.0, 1.5, 3.1],
      [-1.6, 22.0, 0.95, 0.9, 3.4],
      [0.6, 26.0, 0.9, 2.2, 2.8],
      [2.45, 13.5, 0.95, 0.2, 3.9],
      [-2.4, 12.8, 0.95, 1.7, 4.2],
      [-1.95, 11.4, 0.9, 1.2, 2.5],
      [0.35, 17.2, 0.85, 0.8, 2.5],
      [-0.85, 13.4, 0.85, 1.9, 4.55],
      [1.95, 9.6, 0.85, 0.3, 3.55],
      [-1.05, 19.2, 0.8, 2.0, 3.15],
      [-0.55, 8.3, 0.85, 0.5, 2.38],
      [0.7, 9.2, 0.8, 1.3, 2.38],
      [-1.15, 10.8, 0.75, 1.9, 2.42]
    ]}
  ];
  const loader = new GLTFLoader();
  for (const set of sets) {
    loader.load(set.url, gltf => {
      const source = gltf.scene.getObjectByProperty("isMesh", true) || gltf.scene.children[0];
      const geometry = source?.geometry;
      if (!geometry) return;
      geometry.computeBoundingBox();
      const size = new THREE.Vector3();
      geometry.boundingBox.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const material = source.material;
      if (material) {
        material.metalness = 0.02;
        material.roughness = 0.68;
        material.envMapIntensity = 0.28;
        material.color.set(0xd2cdc6);
        if (material.normalScale) material.normalScale.set(1.05, 1.05);
      }
      // Rocks nearer than z = 28 still read in the arrival view, over the closing wall.
      const kept = set.spots.filter(spot => spot[1] >= 28);
      if (!kept.length) return;
      const mesh = new THREE.InstancedMesh(geometry, material, kept.length);
      mesh.name = "origin-float-rocks-mesh";
      mesh.raycast = () => {};
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      const dummy = new THREE.Object3D();
      kept.forEach((spot, index) => {
        const meters = spot[2];
        const scale = meters / maxDim;
        const height = size.y * scale;
        dummy.position.set(spot[0], spot[4] + height / 2, spot[1]);
        dummy.scale.setScalar(scale);
        dummy.rotation.set(spot[3] * 0.35, spot[3], spot[3] * 0.15);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      group.add(mesh);
    });
  }
  return group;
}

export function installOriginRoomLook({
  scene, architecture, floorMesh, physicalGallery, mobile,
  half, height, length, museumArtDirection, wallMaterial, floorMaterial,
  interactive, gold, bare, trackMarble, renderer
}) {
  const maxAnisotropy = renderer?.capabilities?.getMaxAnisotropy?.() || 8;
  paintingAnisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  if (physicalGallery?.tiles) physicalGallery.tiles.visible = false;
  if (physicalGallery?.mortar) physicalGallery.mortar.visible = false;
  if (physicalGallery?.bayShade) physicalGallery.bayShade.visible = false;

  const kept = [];
  architecture.traverse(obj => {
    if (!obj.isMesh && !obj.isInstancedMesh) return;
    const material = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const sign = material?.isMeshBasicMaterial && material.map;
    // Portal and welcome titles are double-sided. From above, or in the floor
    // mirror, they read backwards. The HTML title stays.
    if (obj.userData?.originHideInscription || (mobile && obj.userData?.originHideOnMobile)) {
      obj.visible = false;
      return;
    }
    if (sign) kept.push(obj);
    else obj.visible = false;
  });
  for (const sign of kept) sign.visible = true;

  buildStoneShell({THREE, architecture, wallMaterial, length, half, height, mobile, startZ: HALL_END_Z});
  // First-hall frames take their light from the baked cones. The gray cards stay
  // only past the entrance partition, where that bake does not reach.
  // Desktop adds one instanced warm pool per frame. A second mesh on the phone
  // would be an extra draw call, so the phone keeps the cards it already has.
  if (mobile) placeWarmHalos({THREE, interactive, minZ: 16.7});
  else placePictureLights({THREE, interactive});
  const overlay = document.getElementById("walkOverlay");
  if (overlay) overlay.dataset.originKit = "loading";
  const roomMirror = mobile ? {refresh() {}} : null;
  mountArchitectureKit({
    THREE, architecture, wallMaterial, length, half, height, mobile,
    trackMarble, renderer, startZ: HALL_END_Z
  }).then(info => {
    if (overlay) overlay.dataset.originKit = info.ready ? "ready" : "fallback";
  }).catch(error => {
    console.warn("[TEM] Architecture kit failed; box stand-ins remain", error);
    if (overlay) overlay.dataset.originKit = "fallback";
  });
  if (floorMesh) {
    const span = Math.max(1, length - HALL_END_Z);
    floorMesh.visible = true;
    floorMesh.material = floorMaterial;
    floorMesh.position.y = -0.02;
    floorMesh.position.z = HALL_END_Z + span / 2;
    floorMesh.scale.z = span / length;
    floorMesh.receiveShadow = true;
  }
  if (mobile) {
    const mirror = placeMobileRoomMirror({
      THREE, scene, floorMesh, floorMaterial, wallMaterial, trackMarble, half, height, length
    });
    roomMirror.refresh = mirror.refresh;
    mirror.refresh();
  }

  scene.background = new THREE.Color(0xe4edf2);
  if (scene.fog) {
    scene.fog.color.set(mobile ? 0xf3f0ea : 0xf6f4f0);
    scene.fog.density = mobile ? 0.0007 : 0.016;
  }
  scene.environmentIntensity = mobile ? 0.28 : 0.55;

  scene.traverse(obj => {
    if (obj.isHemisphereLight) {
      obj.color.set(0xe7eef3);
      obj.groundColor.set(0xe8d7c4);
      obj.intensity = mobile ? 0.38 : 0.74;
    } else if (obj.isDirectionalLight) {
      obj.color.set(0xf4f7fa);
      obj.intensity = mobile ? 0.2 : 0.4;
      if (mobile) obj.castShadow = false;
    } else if (obj.isAmbientLight) {
      obj.intensity = 0.06;
    }
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(86, mobile ? 32 : 48, mobile ? 16 : 24), skyMaterial(mobile));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  sky.position.y = 2.2;
  sky.name = "origin-cumulus";
  scene.add(sky);
  placeDepthPiers({THREE, scene, wallMaterial, trackMarble, half, height, length});
  placeEnfilade({THREE, scene, half, height, wallMaterial, mobile, trackMarble, length});
  const clouds = cloudVolume({THREE, mobile});
  scene.add(clouds);
  // Wide overlapping cards. Alpha falls off to the edge, so the shaft has no hard rim.
  const shaft = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        float halfW = mix(0.55, 0.32, vUv.y);
        float across = 1.0 - smoothstep(0.0, halfW, abs(vUv.x - 0.5));
        if (abs(vWorld.x) > mix(1.15, 0.62, vUv.y)) discard;
        float alpha = across * across * mix(0.042, 0.060, smoothstep(0.12, 0.72, vUv.y));
        gl_FragColor = vec4(0.88, 0.90, 0.92, alpha);
      }
    `
  }), 11);
  const card = new THREE.Object3D();
  [28].forEach((z, index) => {
    card.position.set(0, 3.7, z);
    card.rotation.set(0, 0, 0);
    card.scale.set(1.7, 7.3, 1);
    card.updateMatrix();
    shaft.setMatrixAt(index, card.matrix);
  });
  for (let index = 1; index < 11; index++) {
    card.position.set(0, -10, 0);
    card.scale.set(0.001, 0.001, 1);
    card.updateMatrix();
    shaft.setMatrixAt(index, card.matrix);
  }
  shaft.instanceMatrix.needsUpdate = true;
  shaft.frustumCulled = false;
  shaft.renderOrder = 1;
  shaft.name = "origin-light-shaft";
  scene.add(shaft);
  // After the first frames. Compiling these with the opening render pushed
  // the desktop staging check past its 25 s budget. Mobile never builds them.
  let well = null;
  let rocks = null;
  if (!mobile) {
    // The narrow shared shaft would read as a hard beam inside the wide well.
    shaft.visible = false;
    // The light well is cheap. The scanned rocks are not: decoding them during
    // the opening frames makes the desktop staging check miss its 25 s budget.
    setTimeout(() => {
      well = placeDesktopWell(THREE, scene, length);
    }, 1500);
    setTimeout(() => {
      rocks = placeDesktopRocks(THREE, scene);
    }, 28000);
  }
  placeHallDisplays({THREE, interactive, mobile});
  roomMirror?.refresh();

  let reflector = null;
  const addMirror = () => {
  if (!mobile && floorMesh) {
    const mirror = new Reflector(new THREE.PlaneGeometry(half * 2 + 0.3, length - 0.2), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 256,
      color: 0xf3eee6,
      multisample: 0,
      shader: reflectorShader
    });
    mirror.rotateX(-Math.PI / 2);
    // The visible floor slab tops out near y=0.12. The mirror has to sit on that surface.
    mirror.position.set(0, 0.135, length / 2);
    mirror.renderOrder = 2;
    mirror.material.transparent = true;
    mirror.material.depthWrite = false;
    mirror.name = "origin-floor-mirror";
    const reflect = mirror.onBeforeRender;
    mirror.onBeforeRender = function(renderer, scene, camera) {
      const skyWas = sky.visible;
      const shaftWas = shaft.visible;
      const cloudsWere = clouds.visible;
      const rocksWere = rocks ? rocks.visible : false;
      sky.visible = false;
      shaft.visible = false;
      clouds.visible = false;
      if (rocks) rocks.visible = false;
      // The column is not drawn. Sky, shaft and rocks stay out of the mirror.
      reflect.call(this, renderer, scene, camera);
      sky.visible = skyWas;
      shaft.visible = shaftWas;
      clouds.visible = cloudsWere;
      if (rocks) rocks.visible = rocksWere;
    };
    scene.add(mirror);
    reflector = mirror;
  }
  };
  if (!mobile) setTimeout(addMirror, 800);

  const spots = [];
  scene.traverse(obj => { if (obj.isSpotLight) spots.push(obj); });
  if (museumArtDirection?.updateSpotlights && spots.length) {
    const base = museumArtDirection.updateSpotlights.bind(museumArtDirection);
    museumArtDirection.updateSpotlights = (z, slots) => {
      const before = spots.map(s => s.visible + ":" + s.intensity.toFixed(2) + ":" + s.position.z.toFixed(2)).join("|");
      base(z, slots);
      const after = spots.map(s => s.visible + ":" + s.intensity.toFixed(2) + ":" + s.position.z.toFixed(2)).join("|");
      if (before === after) return;
      for (const light of spots) {
        if (!light.visible) continue;
        const occupied = light.intensity >= 14;
        light.color.set(0xffc98a);
        light.intensity = occupied ? (mobile ? 8 : 11) : (mobile ? 2.8 : 3.4);
        light.angle = 0.6;
        light.penumbra = 0.94;
        light.decay = 1.35;
        light.distance = 11;
      }
    };
  }

  function compactFrames() {
    if (!interactive || !gold || !bare) return null;
    return compactWallFrames({THREE, interactive, gold, bare});
  }

  return {
    reflector,
    compactFrames,
    sync(x, z) { sky.position.x = x; sky.position.z = z; }
  };
}

export function frameFacesRoom(side, anchorX) {
  const front = anchorX + Math.sin(frameRotationY(side)) * FRAME.artLocalZ;
  const back = anchorX + Math.sin(frameRotationY(side)) * FRAME.backLocalZ;
  return Math.abs(front) < Math.abs(back);
}

export {wallInnerFaceX};
