import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {planLimestoneSlabs,wallIrradianceProfile,stoneSlabStats} from "./gallery-layout-v3.js?v=20261106a";

export function instancingSupported(){
  try{
    const canvas=document.createElement("canvas");
    const gl2=canvas.getContext("webgl2");
    if(gl2)return typeof gl2.drawElementsInstanced==="function";
    const gl=canvas.getContext("webgl");
    return Boolean(gl&&gl.getExtension("ANGLE_instanced_arrays"));
  }catch{
    return false;
  }
}

function paintVertices(geometry,color){
  const count=geometry.getAttribute("position").count;
  const colors=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    colors[i*3]=color.r;
    colors[i*3+1]=color.g;
    colors[i*3+2]=color.b;
  }
  geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
  return geometry;
}

export function mergedFrom(geometry,material,placements){
  const parts=placements.map(place=>{
    const piece=geometry.clone();
    const dummy=new THREE.Object3D();
    dummy.position.copy(place.position);
    dummy.rotation.copy(place.rotation);
    dummy.updateMatrix();
    piece.applyMatrix4(dummy.matrix);
    if(place.color)paintVertices(piece,place.color);
    return piece;
  });
  const merged=mergeGeometries(parts,false);
  parts.forEach(part=>part.dispose());
  if(placements.some(place=>place.color))material.vertexColors=true;
  const mesh=new THREE.Mesh(merged,material);
  mesh.userData.galleryMerged=true;
  return mesh;
}

// One tiny offscreen draw. SwiftShader rejects some instanced programs at draw
// time (GL_INVALID_OPERATION) without throwing while the mesh is built.
export function instancedDrawAccepted(renderer,mesh){
  const gl=renderer.getContext?.();
  if(!gl)return true;
  const target=new THREE.WebGLRenderTarget(4,4);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(45,1,.05,80);
  camera.position.set(0,3,6);
  camera.lookAt(0,0,2);
  scene.add(mesh);
  const previousTarget=renderer.getRenderTarget();
  const shadows=renderer.shadowMap.enabled;
  renderer.shadowMap.enabled=false;
  while(gl.getError()!==gl.NO_ERROR){}
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene,camera);
  const error=gl.getError();
  renderer.setRenderTarget(previousTarget);
  renderer.shadowMap.enabled=shadows;
  scene.remove(mesh);
  target.dispose();
  return error===gl.NO_ERROR;
}

/**
 * Architectural realism upgrade for the existing museum. All lighting
 * gradients are precomputed ONCE in tiny CPU canvases, not per frame.
 * Preserve inventory geometry, mobile navigation and the fallback renderer.
 *
 * This is an approximation of baked indirect lighting; it is NOT a Cycles
 * lightmap and should never be described as a path-traced render.
 */
export function addPhysicalGalleryV3({architecture,half,height,length,mobile,floorMaterial,renderer}){
  if(!architecture||!floorMaterial)throw Error("Physical gallery requires architecture and stone floor material");

  const slabs=planLimestoneSlabs({
    half,length,columns:4,targetLength:mobile?2.55:2.35,gap:.013
  });
  const stats=stoneSlabStats(slabs);
  if(!slabs.length)return {stats,refreshFloor(){},dispose(){}};

  const rows=stats.rows;
  const cellWidth=2*half/4;
  const cellDepth=length/rows;
  const mortar=new THREE.Mesh(
    new THREE.BoxGeometry(2*half,.002,length),
    new THREE.MeshStandardMaterial({color:0xc5c1b8,roughness:.97,metalness:0})
  );
  mortar.position.set(0,-.017,length/2);
  mortar.receiveShadow=true;
  architecture.add(mortar);

  function correctedTexture(source){
    if(!source)return null;
    // Long-room texture repeats cannot be applied to individual 2.3m slabs.
    // Copy the map so changes do not mutate the full-room material.
    const t=source.clone();
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(1,1);
    t.anisotropy=mobile?2:4;
    t.needsUpdate=true;
    return t;
  }
  const stone=floorMaterial.clone();
  stone.map=correctedTexture(floorMaterial.map);
  stone.bumpMap=correctedTexture(floorMaterial.bumpMap);
  stone.normalMap=correctedTexture(floorMaterial.normalMap);
  stone.roughnessMap=correctedTexture(floorMaterial.roughnessMap);
  // Honed limestone: broad soft highlights, never a glossy showroom floor.
  stone.roughness=.83;
  stone.clearcoat=.025;
  stone.clearcoatRoughness=.85;
  stone.needsUpdate=true;

  const geometry=new RoundedBoxGeometry(cellWidth-.013,.024,cellDepth-.013,2,.0035);
  const dummy=new THREE.Object3D();
  const tint=new THREE.Color();
  const tilePlaces=slabs.map(slab=>{
    tint.setRGB(slab.tint,slab.tint*.996,slab.tint*.989);
    return {
      position:new THREE.Vector3(slab.x,-.016,slab.z),
      rotation:new THREE.Euler(0,slab.rotation,0),
      color:tint.clone()
    };
  });
  let galleryMode="instanced";
  let tiles;
  const canInstance=instancingSupported();
  if(canInstance){
    try{
      tiles=new THREE.InstancedMesh(geometry,stone,slabs.length);
      tilePlaces.forEach((place,i)=>{
        dummy.position.copy(place.position);
        dummy.rotation.copy(place.rotation);
        dummy.scale.set(1,1,1);
        dummy.updateMatrix();
        tiles.setMatrixAt(i,dummy.matrix);
        // Very restrained per-slab chromatic differences:
        // a tiled photograph with identical colors does not resemble natural stone.
        tiles.setColorAt(i,place.color);
      });
      tiles.instanceMatrix.needsUpdate=true;
      if(tiles.instanceColor)tiles.instanceColor.needsUpdate=true;
      if(!mobile&&renderer&&!instancedDrawAccepted(renderer,tiles)){
        tiles=null;
        galleryMode="merged";
        console.warn("[TEM] Instanced floor slabs were rejected by the GPU; using one merged mesh");
      }
    }catch(error){
      tiles=null;
      galleryMode="merged";
      console.warn("[TEM] Instanced floor slabs could not be built; using one merged mesh",error);
    }
  }else galleryMode="merged";
  if(!tiles)tiles=mergedFrom(geometry,stone,tilePlaces);
  tiles.receiveShadow=true;
  tiles.castShadow=false;
  tiles.frustumCulled=false; // The long gallery spans multiple rooms; one bounds estimate would cull visible slabs.
  architecture.add(tiles);

  // The bay wall's low-frequency occlusion is static: a cheap alternative to
  // real-time screen-space ambient occlusion on iPhone.
  const c=document.createElement("canvas");c.width=256;c.height=512;
  const g=c.getContext("2d",{willReadFrequently:false});
  const pixels=g.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const u=x/(c.width-1),v=1-y/(c.height-1);
    const alpha=wallIrradianceProfile(u,v);
    const index=(y*c.width+x)*4;
    pixels.data[index]=40;
    pixels.data[index+1]=35;
    pixels.data[index+2]=29;
    pixels.data[index+3]=Math.round(alpha*255);
  }
  g.putImageData(pixels,0,0);
  const atlas=new THREE.CanvasTexture(c);
  atlas.colorSpace=THREE.SRGBColorSpace;
  atlas.generateMipmaps=true;
  atlas.minFilter=THREE.LinearMipmapLinearFilter;
  const wallOcclusionMat=new THREE.MeshBasicMaterial({
    map:atlas,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1
  });
  const bays=Math.min(38,Math.floor((length-5.7)/3.5)+1);
  const wallGeom=new THREE.PlaneGeometry(3.12,3.265);
  const shadePlaces=[];
  for(let i=0;i<bays;i++){
    const side=i%2===0?-1:1;
    shadePlaces.push({
      position:new THREE.Vector3(side*(half-.085),2.4,5.7+i*3.5),
      rotation:new THREE.Euler(0,side<0?Math.PI/2:-Math.PI/2,0)
    });
  }
  let bayShade=null;
  if(galleryMode==="instanced"&&bays>0){
    try{
      bayShade=new THREE.InstancedMesh(wallGeom,wallOcclusionMat,bays);
      shadePlaces.forEach((place,i)=>{
        dummy.position.copy(place.position);
        dummy.rotation.copy(place.rotation);
        dummy.scale.set(1,1,1);
        dummy.updateMatrix();
        bayShade.setMatrixAt(i,dummy.matrix);
      });
      bayShade.instanceMatrix.needsUpdate=true;
      if(!mobile&&renderer&&!instancedDrawAccepted(renderer,bayShade)){
        bayShade=null;
        galleryMode="merged";
        console.warn("[TEM] Instanced wall shade was rejected by the GPU; using one merged mesh");
      }
    }catch(error){
      bayShade=null;
      galleryMode="merged";
      console.warn("[TEM] Instanced wall shade could not be built; using one merged mesh",error);
    }
  }
  if(!bayShade&&bays>0)bayShade=mergedFrom(wallGeom,wallOcclusionMat,shadePlaces);
  if(bayShade){
    bayShade.name="origin-bay-shade";
    bayShade.frustumCulled=false;
    bayShade.renderOrder=1;
    architecture.add(bayShade);
  }

  // Indirect light at the cornice. The ceiling needs a believable
  // shadow transition before the eye reads its 6.4m height correctly.
  const top=document.createElement("canvas");top.width=32;top.height=256;
  const q=top.getContext("2d");
  const gradient=q.createLinearGradient(0,0,0,256);
  gradient.addColorStop(0,"rgba(39,34,28,.17)");
  gradient.addColorStop(.28,"rgba(46,41,35,.095)");
  gradient.addColorStop(.72,"rgba(46,41,35,.020)");
  gradient.addColorStop(1,"rgba(46,41,35,0)");
  q.fillStyle=gradient;q.fillRect(0,0,32,256);
  const corniceTex=new THREE.CanvasTexture(top);corniceTex.colorSpace=THREE.SRGBColorSpace;
  const corniceMat=new THREE.MeshBasicMaterial({
    map:corniceTex,transparent:true,depthWrite:false,side:THREE.DoubleSide
  });
  const cove=[];
  for(const side of [-1,1]){
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(length,.78),corniceMat);
    plane.rotation.y=side<0?Math.PI/2:-Math.PI/2;
    plane.position.set(side*(half-.093),height-.40,length/2);
    plane.renderOrder=1;
    architecture.add(plane);cove.push(plane);
  }

  function refreshFloor(scannedMaterial){
    if(!scannedMaterial?.map)return;
    for(const name of ["map","bumpMap","normalMap","roughnessMap"]){
      const previous=stone[name];
      stone[name]=correctedTexture(scannedMaterial[name]);
      if(previous && previous!==floorMaterial[name])previous.dispose?.();
    }
    stone.roughness=.83;
    stone.clearcoat=.025;
    stone.clearcoatRoughness=.85;
    stone.needsUpdate=true;
  }
  function dispose(){
    architecture.remove(tiles,mortar,...cove);
    if(bayShade)architecture.remove(bayShade);
    tiles.geometry.dispose();
    bayShade?.geometry.dispose();
    mortar.geometry.dispose();mortar.material.dispose();
    wallGeom.dispose();
    atlas.dispose();wallOcclusionMat.dispose();
    corniceTex.dispose();corniceMat.dispose();
    for(const name of ["map","bumpMap","normalMap","roughnessMap"])stone[name]?.dispose?.();
    stone.dispose();
    cove.forEach(mesh=>mesh.geometry.dispose());
  }
  stats.mode=galleryMode;
  return {stats,refreshFloor,dispose,tiles,bayShade,mortar};
}
