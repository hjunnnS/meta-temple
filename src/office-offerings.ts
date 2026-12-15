import {lanternBody} from './lantern-body';
import {createLotusVotive} from './lotus-votive';
import {MeshBuilder as B} from '@babylonjs/core/Meshes/meshBuilder';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Color3} from '@babylonjs/core/Maths/math.color';
import type {Scene} from '@babylonjs/core/scene';
import {offerings,type Offering} from './reception';
import {templePlaces} from './temple-layout';
import {t} from './locales';

const office=templePlaces.find(p=>p.id==='office')!;
export const officeDisplay={x:office.x-3.15,z:office.z+8.2} as const;
export function createOfficeOfferings(scene:Scene,wood:StandardMaterial){
 const material=(name:string,hex:string)=>{
  const m=new StandardMaterial('office-offering-'+name,scene);
  m.diffuseColor=Color3.FromHexString(hex);m.emissiveColor=m.diffuseColor.scale(.22);return m;
 };
 const rose=material('rose','#c65d83'),gold=material('gold','#e7a849'),ivory=material('ivory','#f2dcc0');
 const bronze=material('bronze','#9b7441'),red=material('red','#925244');
 const flameMaterial=material('flame','#f5a445');flameMaterial.emissiveColor=Color3.FromHexString('#e9a74a');
 const {x,z}=officeDisplay;
 const counter=B.CreateBox('offer-display-reception-counter',{width:4.8,depth:.82,height:.87},scene);
 counter.position.set(x,.435,z);counter.material=wood;counter.isPickable=false;
 const kinds:Offering[]=['lantern','votive','plaque','memorial','candle'];
 for(const [index,kind] of kinds.entries()){
  const px=x+(2-index)*.91;
  const place=(mesh:Mesh,y:number,m:StandardMaterial,dx=0,dz=0)=>{
   mesh.position.set(px+dx,y,z+dz);mesh.material=m;mesh.metadata={receptionProduct:kind};
   return mesh;
  };
  const cylinder=(suffix:string,diameter:number,height:number,y:number,m:StandardMaterial,dx=0,dz=0)=>
   place(B.CreateCylinder('office-display-'+suffix,{diameter,height,tessellation:16},scene),y,m,dx,dz);
  const sphere=(suffix:string,diameter:number,y:number,m:StandardMaterial,dx=0,dz=0)=>
   place(B.CreateSphere('office-display-'+suffix,{diameter,segments:12},scene),y,m,dx,dz);
  const box=(suffix:string,width:number,height:number,depth:number,y:number,m:StandardMaterial,dx=0,dz=0)=>
   place(B.CreateBox('office-display-'+suffix,{width,height,depth},scene),y,m,dx,dz);
  const ring=(suffix:string,diameter:number,y:number,m:StandardMaterial)=>
   place(B.CreateTorus('office-display-'+suffix,{diameter,thickness:.019,tessellation:18},scene),y,m);
  cylinder('pedestal',.66,.082,.918,wood);
  ring('pedestal-inlay',.59,.964,bronze);
  if(kind==='lantern'){
   const lamp=place(lanternBody(scene,'office-display-lantern',2),1.32,rose);
   lamp.name='office-display-lantern';lamp.scaling.setAll(.82);
   box('lantern-stand-post',.036,.74,.04,1.34,wood,0,-.24);
   box('lantern-stand-hook',.036,.042,.31,1.70,wood,0,-.11);
   cylinder('lantern-cord',.012,.15,1.61,bronze);
   cylinder('lantern-top-ring',.14,.03,1.54,bronze);
   cylinder('lantern-bottom-ring',.13,.028,1.08,bronze);
  }
  if(kind==='votive'){
   const votive=createLotusVotive(scene,'office-showcase-votive',[px,.97,z],Math.PI,.11,{scale:1.15,labelScale:.7});
   votive.setState({lit:true,hideUnnamed:true});
   for(const part of votive.parts)part.metadata={...part.metadata,receptionProduct:kind};
  }
  if(kind==='plaque'){
   box('plaque-stand',.48,.063,.27,.992,wood);
   const plaque=box('plaque',.38,.46,.07,1.27,red);
   plaque.rotation.z=-.07;
   const front=box('plaque-inlay',.30,.36,.017,1.27,ivory,0,.041);
   front.rotation.z=plaque.rotation.z;
   for(const [i,width] of [.15,.20,.13].entries()){
    const stroke=box('plaque-line',width,.009,.012,1.32-i*.049,bronze,0,.053);
    stroke.rotation.z=plaque.rotation.z;
   }
   cylinder('plaque-peg',.049,.02,1.465,bronze,-.017,.052).rotation.x=Math.PI/2;
   ring('plaque-loop',.12,1.53,red).rotation.x=Math.PI/2;
  }
  if(kind==='memorial'){
   cylinder('memorial-foot',.41,.055,.997,bronze);
   ring('memorial-trim',.34,1.030,gold);
   const pearl=sphere('memorial-pearl',.29,1.23,ivory);pearl.scaling.y=1.16;
   for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    const leaf=sphere('memorial-petal',1,1.106,rose,.15*Math.sin(angle),.15*Math.cos(angle));
    leaf.scaling.set(.12,.23,.056);leaf.rotation.set(.48,angle,0);
   }
  }
  if(kind==='candle'){
   cylinder('candle-cup',.36,.065,1.002,bronze);
   ring('candle-cup-rim',.32,1.042,gold);
   cylinder('candle-wax',.17,.30,1.178,ivory);
   sphere('candle-melted-top',.168,1.323,ivory).scaling.y=.16;
   cylinder('candle-wick',.018,.042,1.353,wood);
   sphere('flame',.12,1.41,flameMaterial).scaling.set(.76,1.47,.72);
   sphere('flame-core',.049,1.376,ivory,0,.034).scaling.y=1.48;
  }
  const texture=new DynamicTexture('office-display-label-'+kind,{width:256,height:96},scene,false);
  const ctx=texture.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle='#f5ead5';ctx.fillRect(0,0,256,96);
  ctx.font='bold 42px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#274338';ctx.fillText(t(offerings[kind].label),128,48);texture.update();
  const label=material('label-'+kind,'#ffffff');label.diffuseTexture=texture;label.backFaceCulling=false;
  const sign=place(B.CreatePlane('office-display-label-'+kind,{width:.67,height:.23},scene),.77,label,0,.425);
  sign.rotation.y=Math.PI;
 }
 return counter;
}
