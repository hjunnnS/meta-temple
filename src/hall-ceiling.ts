import type{Scene}from'@babylonjs/core/scene';
import{Mesh}from'@babylonjs/core/Meshes/mesh';
import{MeshBuilder as B}from'@babylonjs/core/Meshes/meshBuilder';
import{VertexData}from'@babylonjs/core/Meshes/mesh.vertexData';
import{Vector3,Matrix}from'@babylonjs/core/Maths/math.vector';
import{Color3}from'@babylonjs/core/Maths/math.color';
import{StandardMaterial}from'@babylonjs/core/Materials/standardMaterial';
import{DynamicTexture}from'@babylonjs/core/Materials/Textures/dynamicTexture';
import{hallCeiling,hallCeilingLanterns}from'./hall-ceiling-layout';
import {ceilingOfferingSlots} from './hall-offering-slots';
/** Fixed grouped geometry; no per-lamp nodes, shadows, lights or frame callbacks. */
export function createHallCeiling(scene:Scene){
 const slots=hallCeilingLanterns(),batches:Mesh[]=[];
 const paper=new DynamicTexture('hall-ceiling-paper',{width:128,height:128},scene,false),pen=paper.getContext()as CanvasRenderingContext2D;
 pen.fillStyle='#fff8ed';pen.fillRect(0,0,128,128);
 for(let i=0;i<900;i++){const x=(i*73)%128,y=(i*29)%128;pen.strokeStyle=i%3?'rgba(165,142,120,.12)':'rgba(255,255,255,.5)';pen.beginPath();pen.moveTo(x,y);pen.lineTo(x+1,y+3+i%6);pen.stroke();}
 for(let x=0;x<128;x+=16){pen.fillStyle='rgba(115,86,67,.12)';pen.fillRect(x,0,1,128);}paper.update();
 const colours=['#e487a9','#83bb85','#efd29a'];
 const petals=colours.map((hex,i)=>{const m=new StandardMaterial('hall-ceiling-paper-'+i,scene);m.diffuseColor=Color3.FromHexString(hex);m.diffuseTexture=paper;m.emissiveColor=m.diffuseColor.scale(.23);m.specularColor=new Color3(.07,.06,.04);m.backFaceCulling=false;return m;});
 const cores=colours.map((hex,i)=>{const m=new StandardMaterial('hall-ceiling-core-'+i,scene);m.diffuseTexture=paper;m.backFaceCulling=false;m.specularColor=new Color3(.07,.06,.04);m.diffuseColor=Color3.Lerp(Color3.FromHexString(hex),Color3.FromHexString('#ffe9b5'),.35);m.emissiveColor=m.diffuseColor.scale(.48);return m;});
 const green=new StandardMaterial('hall-ceiling-calyx',scene);green.diffuseColor=Color3.FromHexString('#416c50');green.emissiveColor=green.diffuseColor.scale(.16);green.specularColor=Color3.Black();green.backFaceCulling=false;
 const cord=new StandardMaterial('hall-ceiling-cord',scene);cord.diffuseColor=Color3.FromHexString('#796645');cord.emissiveColor=cord.diffuseColor.scale(.12);cord.specularColor=Color3.Black();
 const ring=new StandardMaterial('hall-ceiling-hoop',scene);ring.diffuseColor=Color3.FromHexString('#b49c67');ring.emissiveColor=ring.diffuseColor.scale(.12);ring.specularColor=Color3.Black();
 const core=B.CreateSphere('hall-ceiling-core-source',{diameter:.56,segments:10},scene);core.scaling.y=1.08;core.bakeCurrentTransformIntoVertices();
 function petal(angle:number){const p:number[]=[],ix:number[]=[],n:number[]=[],uv:number[]=[];for(let j=0;j<=7;j++)for(let k=0;k<=6;k++){const v=j/7,u=(k/6-.5)*2,width=.19*Math.sin(Math.PI*v),radius=.10+.29*Math.sin(v*Math.PI*.68)-.035*u*u*Math.sin(Math.PI*v);p.push(Math.sin(angle)*radius+Math.cos(angle)*u*width,-.26+v*.56,Math.cos(angle)*radius-Math.sin(angle)*u*width);uv.push(k/6,v);}for(let j=0;j<7;j++)for(let k=0;k<6;k++){const i=j*7+k;ix.push(i,i+7,i+1,i+1,i+7,i+8);}VertexData.ComputeNormals(p,ix,n);const m=new Mesh('hall-ceiling-petal-source',scene),vd=new VertexData();vd.positions=p;vd.indices=ix;vd.normals=n;vd.uvs=uv;vd.applyToMesh(m);return m;}
 const flower=Mesh.MergeMeshes(Array.from({length:8},(_,i)=>petal(i*Math.PI/4)),true,true)!;
 // The small underside leaves need only a fixed six-vertex form each.
 const cp:number[]=[],ci:number[]=[],cn:number[]=[],cu:number[]=[];
 for(let i=0;i<8;i++){const angle=i*Math.PI/4,base=i*6;for(const[x,y,z]of[[-.10,-.26,.13],[0,-.20,.39],[.10,-.26,.13],[0,-.31,.05],[0,-.23,.20],[0,-.29,.20]]){cp.push(x*Math.cos(angle)+z*Math.sin(angle),y,-x*Math.sin(angle)+z*Math.cos(angle));cu.push(0,0);}for(const j of[0,1,4,1,2,4,2,3,4,3,0,4,1,0,5,2,1,5,3,2,5,0,3,5])ci.push(base+j);}
 VertexData.ComputeNormals(cp,ci,cn);const calyx=new Mesh('hall-ceiling-calyx-source',scene),cv=new VertexData();cv.positions=cp;cv.indices=ci;cv.normals=cn;cv.uvs=cu;cv.applyToMesh(calyx);
 const top=B.CreateCylinder('hall-ceiling-top-source',{diameter:.16,height:.035,tessellation:10},scene);top.position.y=.31;
 const bottom=B.CreateCylinder('hall-ceiling-bottom-source',{diameter:.16,height:.035,tessellation:10},scene);bottom.position.y=-.29;const hoops=Mesh.MergeMeshes([top,bottom],true,true)!;
 const upper=B.CreateCylinder('hall-ceiling-upper-thread',{diameter:.009,height:.35,tessellation:4},scene);upper.position.y=.485;
 const lower=B.CreateCylinder('hall-ceiling-lower-thread',{diameter:.008,height:.11,tessellation:4},scene);lower.position.y=-.345;const threads=Mesh.MergeMeshes([upper,lower],true,true)!;
 const templates=[core,flower,calyx,hoops,threads];templates.forEach(m=>{m.isVisible=false;m.isPickable=false;});
 function batch(source:Mesh,name:string,items:typeof slots,material:StandardMaterial){const mesh=source.clone('hall-ceiling-'+name,null,false)!;mesh.makeGeometryUnique();mesh.material=material;mesh.isVisible=true;mesh.isPickable=false;mesh.metadata={hallCeiling:true,component:name,count:items.length};mesh.thinInstanceSetBuffer('matrix',Float32Array.from(items.flatMap(s=>Array.from(Matrix.Translation(...s.position).m))),16,true);mesh.thinInstanceRefreshBoundingInfo(true);mesh.freezeWorldMatrix();batches.push(mesh);return mesh;}
 for(let i=0;i<3;i++){const items=slots.filter(s=>s.colour===i);batch(core,'core-'+i,items,cores[i]);batch(flower,'petals-'+i,items,petals[i]);}
 batch(calyx,'calyx',slots,green);batch(hoops,'hoops',slots,ring);batch(threads,'threads',slots,cord);
 const sellable=new Set(ceilingOfferingSlots().map(slot=>slot.id));
 for(const mesh of batches.filter(m=>m.name.startsWith('hall-ceiling-core-'))){
  const colour=Number(mesh.name.at(-1));
  mesh.metadata.applicationIds=slots.filter(slot=>slot.colour===colour).map(slot=>{
   const id=slot.id.replace('common:daeung-ceiling:', 'sample:Z09:lantern:');
   return sellable.has(id)?id:undefined;
  });
  mesh.thinInstanceEnablePicking=true;mesh.isPickable=true;
 }
 const marks=new Map<string,{highlight:Mesh;tag?:Mesh;name?:string}>();
 const amber=new StandardMaterial('hall-offering-lit',scene);
 amber.diffuseColor=Color3.FromHexString('#f0b75a');amber.emissiveColor=Color3.FromHexString('#c17427');
 function setOfferings(items:readonly {id:string;installationId?:string|null;name?:string|null}[]){
  const active=new Map(items.filter(s=>sellable.has(s.id)&&s.installationId).map(s=>[s.id,s]));
  for(const [id,value] of marks)if(!active.has(id)){
   value.highlight.dispose();value.tag?.dispose(false,true);marks.delete(id);
  }
  for(const slot of ceilingOfferingSlots()){
   const item=active.get(slot.id);if(!item)continue;
   let marker=marks.get(slot.id);
   if(!marker){
    const highlight=B.CreateSphere('hall-offering-lit-'+slot.id,{diameter:.20,segments:8},scene);
    highlight.position.set(slot.position[0],slot.position[1]-.30,slot.position[2]);
    highlight.material=amber;highlight.isPickable=false;
    marker={highlight};marks.set(slot.id,marker);
   }
   const name=item.name??'';
   if(marker.name===name)continue;
   marker.tag?.dispose(false,true);marker.tag=undefined;marker.name=name;
   if(!name)continue;
   const tag=B.CreatePlane('hall-offering-name-'+slot.id,{width:.38,height:.24,sideOrientation:Mesh.DOUBLESIDE},scene);
   tag.position.set(slot.position[0],slot.position[1]-.54,slot.position[2]);
   tag.metadata={applicationId:slot.id};
   const texture=new DynamicTexture('hall-owner-name',{width:256,height:128},scene,false),ctx=texture.getContext() as CanvasRenderingContext2D;
   ctx.fillStyle='#f4edd9';ctx.fillRect(0,0,256,128);
   ctx.fillStyle='#34463b';ctx.font='32px serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(name,128,64,228);texture.update();
   const mat=new StandardMaterial('hall-owner-tag',scene);
   mat.diffuseTexture=texture;mat.emissiveTexture=texture;mat.emissiveColor.setAll(.3);tag.material=mat;
   marker.tag=tag;
  }
 }
 // Fine horizontal wires are anchored just below the existing main-hall beams.
 const wires=B.CreateLineSystem('hall-ceiling-support-wires',{lines:Array.from({length:hallCeiling.rows},(_,row)=>{const z=hallCeiling.front+row*hallCeiling.rowPitch;return[new Vector3(-13.08,hallCeiling.wireY,z),new Vector3(13.08,hallCeiling.wireY,z)];})},scene);wires.color=Color3.FromHexString('#8e8063');wires.isPickable=false;
 scene.metadata={...scene.metadata,hallCeiling:{count:slots.length,batches:batches.length,centralHalfWidth:1.8,bodyY:hallCeiling.bodyY,lowestY:hallCeiling.bodyY-.40,backZ:Math.max(...slots.map(s=>s.position[2]))}};
 return{batches,setOfferings,time(night:boolean){for(const m of petals)m.emissiveColor=m.diffuseColor.scale(night?.60:.23);for(const m of cores)m.emissiveColor=m.diffuseColor.scale(night?.95:.48);green.emissiveColor=green.diffuseColor.scale(night?.34:.16);ring.emissiveColor=ring.diffuseColor.scale(night?.7:.12);}};
}
