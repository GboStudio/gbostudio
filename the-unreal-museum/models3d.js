import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// All uploaded models remain on the visitor's device: no public upload, payment or publication.
const DB_NAME = "tem-exhibitions-models-v1";
const STORE = "modelFiles";
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_VERTICES = 950000;
const PHONE_FILE_BYTES = 8 * 1024 * 1024;
const PHONE_TRIANGLES = 40000;
const PHONE_TEXTURE = 512;
const SUPPORTED = new Set(["glb","gltf","stl"]);
export let lastImportNotice = "";

function onPhone() {
  try {
    return matchMedia("(pointer:coarse)").matches || matchMedia("(max-width:800px)").matches;
  } catch (e) {
    return false;
  }
}

export function modelFormat(name="") {
  const ext=String(name).split(".").pop().toLowerCase();
  return SUPPORTED.has(ext)?ext:null;
}
export function modelKey(){
  return "model-"+(globalThis.crypto?.randomUUID?.() || Date.now()+"-"+Math.random().toString(36).slice(2));
}
function inspectGLTF(json) {
  if(!json?.asset?.version || !String(json.asset.version).startsWith("2.")){
    throw Error("Seuls les fichiers glTF 2.0 sont pris en charge.");
  }
  // External buffer/image URIs could request an arbitrary network resource.
  // The offline demo intentionally accepts embedded data only.
  for(const entry of [...(json.buffers||[]),...(json.images||[])]){
    if(entry.uri && !/^data:(?:application\/octet-stream|application\/gltf-buffer|image\/(?:png|jpeg|webp));base64,/i.test(entry.uri)){
      throw Error("Ce modèle référence des ressources externes : exportez un GLB avec textures intégrées.");
    }
  }
  const unsupported=(json.extensionsRequired||[]).filter(x=>/draco|basisu|ktx2/i.test(x));
  if(unsupported.length)throw Error("Ce modèle utilise une compression non prise en charge (Draco, Basis ou KTX2). Un GLB standard ou compressé en meshopt convient.");
  if((json.nodes||[]).length>10000 || (json.meshes||[]).length>2000 || (json.images||[]).length>200){
    throw Error("Ce modèle comporte trop d’éléments pour être affiché dans le musée.");
  }
}
export async function validateFile(file) {
  if (!file || !(file instanceof Blob)) throw Error("Choisissez un fichier 3D.");
  const format=modelFormat(file.name);
  if(!format)throw Error("Formats acceptés : GLB, glTF autonome et STL.");
  if(!file.size)throw Error("Ce fichier est vide.");
  if(file.size>MAX_BYTES)throw Error("Fichier trop lourd : 25 Mo maximum.");
  if(format==="gltf"){
    let json;
    try{json=JSON.parse(await file.text());}catch(e){throw Error("Le fichier glTF n’est pas un JSON valide.");}
    inspectGLTF(json);
  }
  if(format==="glb"){
    const buffer=await file.arrayBuffer();
    const view=new DataView(buffer);
    if(buffer.byteLength<20 || view.getUint32(0,true)!==0x46546c67 || view.getUint32(4,true)!==2 || view.getUint32(8,true)!==buffer.byteLength){
      throw Error("Le fichier GLB est invalide (en-tête ou version incorrecte).");
    }
    if(view.getUint32(16,true)!==0x4e4f534a || view.getUint32(12,true)>buffer.byteLength-20){
      throw Error("Le fichier GLB ne contient pas une scène glTF valide.");
    }
    const jsonData=new Uint8Array(buffer,20,view.getUint32(12,true));
    let json;
    try{json=JSON.parse(new TextDecoder().decode(jsonData).replace(/\u0000+$/g,"").trim());}
    catch(e){throw Error("Impossible de lire la scène du fichier GLB.");}
    inspectGLTF(json);
  }
  return format;
}
function openDB(){
  return new Promise((resolve,reject)=>{
    if(!("indexedDB" in globalThis))return reject(Error("Stockage local des modèles non disponible sur ce navigateur."));
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:"key"});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||Error("Ouverture du stockage impossible."));
    request.onblocked=()=>reject(Error("Stockage occupé : fermez les autres onglets du musée."));
  });
}
async function withStore(mode, operation){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    let done=false,value;
    const tx=db.transaction(STORE,mode);
    const store=tx.objectStore(STORE);
    let request;
    try{request=operation(store);}catch(error){db.close();reject(error);return;}
    request.onsuccess=()=>{value=request.result;};
    request.onerror=()=>{done=true;reject(request.error||Error("Erreur de stockage."));};
    tx.oncomplete=()=>{db.close();if(!done)resolve(value);};
    tx.onerror=()=>{db.close();if(!done)reject(tx.error||Error("Erreur de stockage."));};
    tx.onabort=()=>{db.close();if(!done)reject(tx.error||Error("Le stockage a été interrompu."));};
  });
}
export async function saveModel(file,key=modelKey()){
  const format=await validateFile(file);
  try{
    await withStore("readwrite",store=>store.put({key,filename:file.name,format,blob:file,createdAt:Date.now()}));
  }catch(error){
    throw Error("Impossible de conserver ce modèle sur votre appareil (stockage plein ou interdit). Réessayez avec un fichier plus léger.");
  }
  return {key,format,name:file.name,bytes:file.size};
}
export async function getModel(key){
  if(typeof key!=="string" || !key.startsWith("model-"))return null;
  try{return await withStore("readonly",store=>store.get(key)) || null;}
  catch(e){return null;}
}
export async function deleteModel(key){
  if(typeof key==="string" && key.startsWith("model-"))return withStore("readwrite",store=>store.delete(key));
}

function triangleCount(geometry) {
  const position=geometry?.attributes?.position;
  if(!position)return 0;
  return geometry.index ? geometry.index.count/3 : position.count/3;
}
function limitTriangles(geometry, maxTri) {
  const source=geometry.index ? geometry.toNonIndexed() : geometry;
  const position=source.getAttribute("position");
  if(!position)return geometry;
  const triangles=position.count/3;
  if(triangles<=maxTri)return geometry;
  const step=Math.ceil(triangles/maxTri);
  const kept=Math.floor(triangles/step);
  const positions=new Float32Array(kept*9);
  const normal=source.getAttribute("normal");
  const normals=normal ? new Float32Array(kept*9) : null;
  const uv=source.getAttribute("uv");
  const uvs=uv ? new Float32Array(kept*6) : null;
  let write=0;
  for(let tri=0; tri<triangles && write<kept; tri+=step){
    for(let corner=0; corner<3; corner++){
      const index=tri*3+corner;
      positions.set([position.getX(index), position.getY(index), position.getZ(index)], write*9+corner*3);
      if(normals)normals.set([normal.getX(index), normal.getY(index), normal.getZ(index)], write*9+corner*3);
      if(uvs)uvs.set([uv.getX(index), uv.getY(index)], write*6+corner*2);
    }
    write++;
  }
  const next=new THREE.BufferGeometry();
  next.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  if(normals)next.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  if(uvs)next.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return next;
}
function downscaleMap(texture, maxSize) {
  const image=texture?.image;
  const width=image?.width || image?.videoWidth;
  const height=image?.height || image?.videoHeight;
  if(!width || !height || (width<=maxSize && height<=maxSize))return false;
  const scale=maxSize/Math.max(width, height);
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1, Math.round(width*scale));
  canvas.height=Math.max(1, Math.round(height*scale));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  texture.image=canvas;
  texture.needsUpdate=true;
  return true;
}
function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const buckets=new Map();
  const keep=[];
  root.traverse(obj=>{
    if(!obj.isMesh || !obj.geometry)return;
    const materials=Array.isArray(obj.material)?obj.material:[obj.material];
    if(materials.length!==1){
      keep.push(obj);
      return;
    }
    const material=materials[0] || new THREE.MeshStandardMaterial({color:0xc5c7c3,roughness:.6});
    const geometry=obj.geometry.clone();
    geometry.applyMatrix4(obj.matrixWorld);
    if(!buckets.has(material.uuid))buckets.set(material.uuid, {material, geometries:[]});
    buckets.get(material.uuid).geometries.push(geometry);
  });
  const group=new THREE.Group();
  for(const bucket of buckets.values()){
    let geometry=bucket.geometries[0];
    if(bucket.geometries.length>1){
      const merged=mergeGeometries(bucket.geometries, false);
      if(merged){
        for(const part of bucket.geometries)part.dispose?.();
        geometry=merged;
      }else{
        for(const part of bucket.geometries)group.add(new THREE.Mesh(part, bucket.material));
        continue;
      }
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    group.add(new THREE.Mesh(geometry, bucket.material));
  }
  for(const mesh of keep){
    const clone=mesh.clone();
    clone.position.set(0,0,0);
    clone.rotation.set(0,0,0);
    clone.scale.set(1,1,1);
    clone.applyMatrix4(mesh.matrixWorld);
    group.add(clone);
  }
  return group;
}
function phonePrepare(model, fileSize) {
  const notes=[];
  const phone=onPhone();
  if(!phone)return "";
  let triangles=0;
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    triangles+=triangleCount(obj.geometry);
  });
  let simplified=false;
  if(triangles>PHONE_TRIANGLES){
    model.traverse(obj=>{
      if(!obj.isMesh)return;
      const count=triangleCount(obj.geometry);
      const share=Math.max(1, Math.floor(count*PHONE_TRIANGLES/triangles));
      const next=limitTriangles(obj.geometry, share);
      if(next!==obj.geometry){
        obj.geometry.dispose?.();
        obj.geometry=next;
        simplified=true;
      }
    });
  }
  if(simplified)notes.push("il dépasse 40 000 triangles au total et est simplifié");
  let resized=false;
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    const materials=Array.isArray(obj.material)?obj.material:[obj.material];
    for(const mat of materials){
      if(!mat)continue;
      for(const key of ["map","normalMap","roughnessMap","metalnessMap","aoMap","emissiveMap"]){
        if(downscaleMap(mat[key], PHONE_TEXTURE))resized=true;
      }
    }
  });
  if(resized){
    notes.push("les textures sont réduites à 512 pixels");
    simplified=true;
  }
  if(fileSize>PHONE_FILE_BYTES && !simplified){
    notes.push("ce fichier dépasse 8 Mo : il est affiché tel quel");
  }else if(fileSize>PHONE_FILE_BYTES){
    notes.push("ce fichier dépasse 8 Mo");
  }
  if(!notes.length)return "";
  return "Sur téléphone, "+notes.join(", ")+".";
}
export async function loadModel(file,knownFormat=null){
  lastImportNotice="";
  try{
  const format=knownFormat || await validateFile(file);
  let model;
  if(format==="stl"){
    const geometry=new STLLoader().parse(await file.arrayBuffer());
    if(!geometry.attributes.normal)geometry.computeVertexNormals();
    const material=new THREE.MeshStandardMaterial({color:0xc7c2b5,roughness:.47,metalness:.2,side:THREE.DoubleSide});
    model=new THREE.Group();
    model.add(new THREE.Mesh(geometry,material));
  }else{
    const loader=new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const data=format==="gltf"?await file.text():await file.arrayBuffer();
    const gltf=await loader.parseAsync(data,"");
    model=gltf.scene;
  }
  let vertices=0;
  model.traverse(o=>{
    if(!o.isMesh)return;
    const positions=o.geometry?.attributes?.position;
    if(positions)vertices+=positions.count;
    if(vertices>MAX_VERTICES)throw Error("Ce modèle est trop complexe pour le musée (limite de 950 000 sommets).");
    if(!o.material)o.material=new THREE.MeshStandardMaterial({color:0xc5c7c3,roughness:.6});
    o.castShadow=true;
    o.receiveShadow=true;
  });
  model=mergeByMaterial(model);
  const notice=phonePrepare(model, file?.size||0);
  lastImportNotice=notice;
  const bounds=new THREE.Box3().setFromObject(model);
  const dimensions=bounds.getSize(new THREE.Vector3());
  if(!Number.isFinite(dimensions.x+dimensions.y+dimensions.z)||dimensions.length()<1e-8){
    throw Error("Le modèle est vide ou ses dimensions ne sont pas valides.");
  }
  const center=bounds.getCenter(new THREE.Vector3());
  const normalized=new THREE.Group();
  // Use a child group so transforms remain independent of the world's pedestal.
  // Scale around the centre: translation is applied after scale, so the shift is centre × factor.
  normalized.add(model);
  const footprint=Math.max(dimensions.x,dimensions.z,1e-6);
  const factor=Math.min(.98/footprint,1.16/Math.max(dimensions.y,1e-6));
  model.scale.multiplyScalar(factor);
  model.position.copy(center).multiplyScalar(-factor);
  normalized.position.y=dimensions.y*factor/2;
  normalized.userData.importedModel=true;
  normalized.userData.visitorImport=true;
  normalized.userData.importNotice=lastImportNotice;
  return normalized;
  }catch(error){
    const message=error?.message || "";
    if(/[àâäéèêëïîôùûüç]/i.test(message))throw error;
    throw Error("Ce fichier 3D est illisible. Le musée reste ouvert : essayez un autre GLB, glTF ou STL.");
  }
}
export function disposeModel(group){
  if(!group)return;
  group.traverse(obj=>{
    if(!obj.isMesh)return;
    obj.geometry?.dispose?.();
    const materials=Array.isArray(obj.material)?obj.material:[obj.material];
    for(const mat of materials){
      if(!mat)continue;
      for(const k of ["map","normalMap","roughnessMap","metalnessMap","emissiveMap","aoMap","alphaMap"]){
        mat[k]?.dispose?.();
      }
      mat.dispose?.();
    }
  });
}

// A real orbitable 3D preview in the floor installation editor.
let previewSession=null;
export function stopModelPreview(){
  if(!previewSession)return;
  const s=previewSession;previewSession=null;
  cancelAnimationFrame(s.raf);
  s.controls?.dispose();
  if(s.model)disposeModel(s.model);
  s.renderer?.dispose();
}
export async function previewModel(file,canvas){
  await validateFile(file);
  stopModelPreview();
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0xf4f3ee);
  scene.add(new THREE.HemisphereLight(0xffffff,0xb6b0a3,2.8));
  const key=new THREE.DirectionalLight(0xfff9f1,3.3);key.position.set(-3,6,5);scene.add(key);
  const ground=new THREE.Mesh(new THREE.CylinderGeometry(.71,.74,.11,64),
    new THREE.MeshStandardMaterial({color:0xe7e3da,roughness:.48,metalness:.04}));
  ground.position.y=.04;scene.add(ground);
  const camera=new THREE.PerspectiveCamera(44,720/500,.05,35);
  camera.position.set(1.95,1.5,2.2);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"default"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.35;
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;
  controls.dampingFactor=.07;
  controls.enablePan=false;
  controls.minDistance=1.25;
  controls.maxDistance=4.8;
  controls.maxPolarAngle=Math.PI*.76;
  controls.target.set(0,.62,0);
  const session={scene,camera,renderer,controls,model:null,raf:0,canvas};
  previewSession=session;
  let model;
  try{model=await loadModel(file);}
  catch(e){if(previewSession===session)stopModelPreview();throw e;}
  if(previewSession!==session){disposeModel(model);return;}
  model.position.y+=.12;
  scene.add(model);session.model=model;
  function render(){
    if(previewSession!==session)return;
    if(!canvas.isConnected){stopModelPreview();return;}
    if(!canvas.hidden && canvas.offsetWidth>0){
      const w=canvas.clientWidth,h=Math.max(1,canvas.clientHeight);
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
      controls.update();renderer.render(scene,camera);
    }
    session.raf=requestAnimationFrame(render);
  }
  render();
}
