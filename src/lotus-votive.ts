import type{Scene}from'@babylonjs/core/scene';
import{Mesh}from'@babylonjs/core/Meshes/mesh';
import{MeshBuilder}from'@babylonjs/core/Meshes/meshBuilder';
import{VertexData}from'@babylonjs/core/Meshes/mesh.vertexData';
import{TransformNode}from'@babylonjs/core/Meshes/transformNode';
import{Vector3,Vector4}from'@babylonjs/core/Maths/math.vector';
import{Color3}from'@babylonjs/core/Maths/math.color';
import{StandardMaterial}from'@babylonjs/core/Materials/standardMaterial';
import{RawCubeTexture}from'@babylonjs/core/Materials/Textures/rawCubeTexture';
import{DynamicTexture}from'@babylonjs/core/Materials/Textures/dynamicTexture';
import{t}from'./locales';
export interface LotusState{lit:boolean;name?:string;text?:string;reserved?:boolean;hideUnnamed?:boolean}
interface Cache{templates:Mesh[];ceramic:StandardMaterial;ivory:StandardMaterial;lit:StandardMaterial;dim:StandardMaterial;heart:StandardMaterial;atlas:DynamicTexture;paper:StandardMaterial;free:number[];dirty:boolean;halo:StandardMaterial}
const caches=new WeakMap<Scene,Cache>();
function cacheFor(scene:Scene){
 const previous=caches.get(scene);if(previous)return previous;
 const mat=(name:string,hex:string)=>{const m=new StandardMaterial('lotus-votive-'+name,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.25,.29,.26);m.specularPower=72;m.emissiveColor=m.diffuseColor.scale(name==='ivory'?.12:name==='celadon'?.08:0);return m;};
 const celadon=mat('celadon','#a7a17c'),ivory=mat('ivory','#fff0cf'),lit=mat('amber-lit','#ffc02b'),dim=mat('amber-unlit','#ad9565');
 celadon.specularColor=new Color3(.72,.65,.43);celadon.specularPower=96;
 ivory.specularColor=new Color3(.62,.53,.37);ivory.specularPower=80;
 lit.emissiveColor=Color3.FromHexString('#ff750b').scale(.53);dim.specularColor.set(.25,.20,.10);
 // A tiny shared baked studio reflection gives glazed ceramic highlights without
 // reflection cameras, extra lights or additional render passes (32 px per face).
 const faces=Array.from({length:6},(_,face)=>{const bytes=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const u=x/31*2-1,v=y/31*2-1,dirs=[[1,-v,-u],[-1,-v,u],[u,1,v],[u,-1,-v],[u,-v,1],[-u,-v,-1]],d=dirs[face],len=Math.hypot(...d),dot=(-.48*d[0]+.73*d[1]-.48*d[2])/len,light=12+205*Math.exp(-Math.pow((1-dot)/.035,2))+35*Math.max(0,d[1]/len),i=(y*32+x)*4;bytes[i]=Math.min(255,light);bytes[i+1]=Math.min(255,light*.92);bytes[i+2]=Math.min(255,light*.76);bytes[i+3]=255;}return bytes;});
 const reflection=new RawCubeTexture(scene,faces,32);reflection.name='lotus-votive-glaze-reflection';reflection.level=.45;celadon.reflectionTexture=reflection;ivory.reflectionTexture=reflection;
 const haloTexture=new DynamicTexture('lotus-votive-warm-halo',{width:64,height:64},scene,false),hc=haloTexture.getContext()as CanvasRenderingContext2D,gradient=hc.createRadialGradient(32,32,1,32,32,32);gradient.addColorStop(0,'rgba(255,154,22,.38)');gradient.addColorStop(.35,'rgba(255,139,14,.15)');gradient.addColorStop(1,'rgba(255,119,0,0)');hc.fillStyle=gradient;hc.fillRect(0,0,64,64);haloTexture.hasAlpha=true;haloTexture.update();const halo=mat('warm-halo','#ffad32');halo.diffuseTexture=haloTexture;halo.useAlphaFromDiffuseTexture=true;halo.emissiveColor=Color3.FromHexString('#ff9c20');halo.disableLighting=true;halo.backFaceCulling=false;halo.disableDepthWrite=true;
 const heart=mat('warm-heart','#ffe1a0');heart.emissiveColor=Color3.FromHexString('#ffcc6a').scale(.85);
 const greens:Mesh[]=[],whites:Mesh[]=[],gold:Mesh[]=[];
 // A glazed, rounded bowl with a rolled lip and shallow petal scallops.
 const basin=MeshBuilder.CreateLathe('lotus-basin',{shape:[[0,.012],[.10,.012],[.16,.025],[.205,.065],[.233,.115],[.238,.139],[.232,.151],[.220,.154],[.210,.143],[.193,.108],[.15,.077],[0,.067]].map(([r,y])=>new Vector3(r,y,0)),tessellation:48,sideOrientation:Mesh.DOUBLESIDE},scene);
 const bp=basin.getVerticesData('position')!;for(let i=0;i<bp.length;i+=3){const y=bp[i+1],a=Math.atan2(bp[i+2],bp[i]),r=Math.hypot(bp[i],bp[i+2]);if(r>.12){const f=1+.014*Math.cos(a*10)*Math.max(0,(y-.025)/.13);bp[i]*=f;bp[i+2]*=f;}}
 basin.setVerticesData('position',bp);const bn:number[]=[];VertexData.ComputeNormals(bp,basin.getIndices()!,bn);basin.setVerticesData('normal',bn);greens.push(basin);
 // Thick concave circular ceramic backplate, including a softly rounded rim.
 const back=MeshBuilder.CreateLathe('lotus-leaf-back',{shape:[[0,.184],[.07,.179],[.14,.16],[.20,.133],[.235,.115],[.245,.118],[.249,.126],[.245,.139],[.23,.148],[.16,.18],[.07,.203],[0,.207]].map(([r,z])=>new Vector3(r,z,0)),tessellation:48,sideOrientation:Mesh.DOUBLESIDE},scene);back.rotation.x=Math.PI/2;back.position.y=.275;greens.push(back);
 // Raised fan ribs follow the concavity; short rounded ends stay inside the rim.
 for(let k=-4;k<=4;k++){const a=k*.30,path:Vector3[]=[];for(let j=0;j<=16;j++){const v=.34+j/16*.62,x=Math.sin(a)*.237*v,y=.275+Math.cos(a)*.237*v;path.push(new Vector3(x,y,.183-.071*v*v-.003));}greens.push(MeshBuilder.CreateTube('lotus-leaf-vein',{path,radius:.0032,tessellation:6},scene));}
 // Closed cupped petals: broad rounded shoulders taper into a soft pointed tip.
 // Each petal has thickness and an inner hollow rather than an ellipsoid bead.
 function petal(angle:number,ring:number,bud=false){
  const positions:number[]=[],indices:number[]=[],normals:number[]=[],uvs:number[]=[];
  const rows=14,cols=16,outer=ring===0;
  const width=bud?.035:outer?.074:.061,thickness=bud?.009:.012;
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
   const v=j/rows,theta=k/cols*Math.PI*2,s=Math.pow(Math.max(0,Math.sin(Math.PI*v)),.72),u=Math.cos(theta);
   const tangent=width*s*u;
   const radial=(bud?.008:outer?.033:.018)+(bud?.049:outer?.125:.087)*Math.sin(v*Math.PI*.64)+.019*s*u*u+thickness*s*Math.sin(theta);
   const y=(bud?.205:outer?.098:.143)+v*(bud?.145:outer?.145:.145)+.010*s*u*u;
   positions.push(Math.sin(angle)*radial+Math.cos(angle)*tangent,y,Math.cos(angle)*radial-Math.sin(angle)*tangent);uvs.push(k/cols,v);
  }
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){const i=j*(cols+1)+k;indices.push(i,i+cols+1,i+1,i+1,i+cols+1,i+cols+2);}
  VertexData.ComputeNormals(positions,indices,normals);
  // Keep outward winding on the radial face, so the glaze catches scene lights.
  const sample=(7*(cols+1)+4)*3;if(normals[sample]*Math.sin(angle)+normals[sample+2]*Math.cos(angle)<0){for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];VertexData.ComputeNormals(positions,indices,normals);}
  const vd=new VertexData();vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;
  const m=new Mesh(bud?'lotus-amber-petal':'lotus-cupped-ivory-petal',scene);vd.applyToMesh(m);return m;
 }
 for(let ring=0;ring<2;ring++)for(let k=0;k<8;k++)whites.push(petal(k*Math.PI/4+ring*Math.PI/8,ring));
 for(let ring=0;ring<2;ring++)for(let k=0;k<7;k++){const m=petal(k*Math.PI*2/7+ring*Math.PI/7,1,true);if(ring){m.scaling.set(.67,1.05,.67);m.position.y=.013;}gold.push(m);}
 const core=MeshBuilder.CreateSphere('lotus-amber-core',{diameter:1,segments:16},scene);core.position.set(0,.278,-.057);core.scaling.set(.034,.055,.028);
 const templates=[greens,whites,gold,[core]].map((parts,i)=>{for(const p of parts)p.material=[celadon,ivory,lit,heart][i];const m=Mesh.MergeMeshes(parts,true,true)!;m.name='lotus-votive-template-'+i;m.isVisible=false;m.isPickable=false;return m;});
 const atlas=new DynamicTexture('lotus-votive-label-atlas',{width:2048,height:1024},scene,false),paper=mat('nameplates','#ffffff');paper.diffuseTexture=atlas;paper.emissiveTexture=atlas;paper.emissiveColor=new Color3(.12,.12,.10);paper.specularColor=Color3.Black();const c=atlas.getContext()as CanvasRenderingContext2D;c.clearRect(0,0,2048,1024);atlas.update();
 const cache:Cache={templates,ceramic:celadon,ivory,lit,dim,heart,atlas,paper,free:Array.from({length:64},(_,i)=>63-i),dirty:false,halo};caches.set(scene,cache);return cache;
}
/** Shared geometry/materials and one label atlas per Scene; no lights, particles or per-frame work. */
export function createLotusVotive(scene:Scene,id:string,position:readonly number[],yaw=0,labelDepth=.435,display?:{scale:number;labelScale:number;labelY?:number}){
 const c=cacheFor(scene),cell=c.free.pop();if(cell===undefined)throw Error('Lotus nameplate capacity exceeded');
 const root=new TransformNode('lotus-votive-'+id,scene);root.position.set(position[0],position[1],position[2]);root.rotation.y=yaw;root.metadata={lotusVotive:true,slotId:id};
 const bodyScale=display?.scale??.75,labelScale=display?.labelScale??.88,bodyLift=.012*(1-bodyScale);
 const parts=c.templates.map((m,i)=>{const part=m.clone(id+'-lotus-'+i,null,false)!;part.parent=root;part.scaling.setAll(bodyScale);part.position.y=bodyLift;part.isVisible=true;part.isPickable=true;part.setEnabled(true);part.metadata={lotusVotive:true,slotId:id,component:['ceramic','petals','light','heart'][i]};return part;});
 const col=cell%8,row=Math.floor(cell/8),uv=new Vector4(col/8,1-(row+1)/8,(col+1)/8,1-row/8);
 const plate=MeshBuilder.CreatePlane(id+'-lotus-nameplate',{width:.355*labelScale,height:.135*labelScale},scene);const coords=plate.getVerticesData('uv')!;plate.setVerticesData('uv',coords.map((v,i)=>i%2?uv.y+v*(uv.w-uv.y):uv.x+v*(uv.z-uv.x)));plate.position.set(0,display?.labelY??-.025,-labelDepth);plate.parent=root;plate.material=c.paper;plate.metadata={lotusVotive:true,slotId:id,component:'nameplate'};parts.push(plate);
 const aura=MeshBuilder.CreatePlane(id+'-lotus-warm-aura',{width:.32*bodyScale,height:.32*bodyScale},scene);aura.parent=root;aura.position.set(0,.275*bodyScale+bodyLift,-.079*bodyScale);aura.material=c.halo;aura.isPickable=false;
 let signature='',disposed=false;
 function setState(state:LotusState){
  parts[2].material=state.lit?c.lit:c.dim;parts[3].material=state.lit?c.heart:c.dim;aura.setEnabled(state.lit);root.metadata={...root.metadata,lit:state.lit};
  // Names/text come exclusively from the existing authorized slot response (or the owner's private display).
  plate.setEnabled(!state.hideUnnamed||!!state.name?.trim());
  const name=state.name?.trim()||t('인등'),text=state.text?.trim()||(state.lit?'':t(state.reserved?'예약 중':'빈자리')),key=JSON.stringify([name,text]);if(key===signature)return;signature=key;
  plate.metadata={...plate.metadata,visibleName:name,visibleText:text};const ctx=c.atlas.getContext()as CanvasRenderingContext2D,x=col*256,y=row*128;ctx.fillStyle='#26362d';ctx.fillRect(x,y,256,128);ctx.fillStyle='#f3edda';ctx.fillRect(x+5,y+5,246,118);ctx.fillStyle='#24372b';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 32px serif';ctx.fillText(name,x+128,y+43,224);ctx.font='26px serif';ctx.fillText(text,x+128,y+88,224);
  if(!c.dirty){c.dirty=true;queueMicrotask(()=>{if(!scene.isDisposed)c.atlas.update();c.dirty=false;});}
 }
 setState({lit:false});
 return{root,parts,plate,setState,dispose(){if(disposed)return;disposed=true;root.dispose();c.free.push(cell);}};
}
export function lotusVotiveTime(scene:Scene,night:boolean){const c=caches.get(scene);if(c){c.lit.emissiveColor=Color3.FromHexString('#ff750b').scale(night?.63:.53);c.ceramic.emissiveColor=c.ceramic.diffuseColor.scale(night?.38:.18);c.ivory.emissiveColor=c.ivory.diffuseColor.scale(night?.48:.20);c.paper.emissiveColor.setAll(night?.65:.12);}}

/** Shared glazed materials for the inexpensive communal wall instances. */
export function lotusWallMaterials(scene:Scene){const c=cacheFor(scene);return{ceramic:c.ceramic,ivory:c.ivory,lit:c.lit,dim:c.dim};}
