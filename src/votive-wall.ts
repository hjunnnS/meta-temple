import {wallOfferingCells} from './hall-offering-slots';
import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {MeshBuilder as B} from '@babylonjs/core/Meshes/meshBuilder';
import {Vector3,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {lotusWallMaterials} from './lotus-votive';
import {votiveWalls,wallCell,personalVotiveCell} from './votive-wall-layout';
import {t} from './locales';
/** Low-poly communal lamps, shared geometry and thin instances: no per-lamp nodes/lights/textures. */
export function createVotiveWalls(scene:Scene,timber:StandardMaterial){
 const materials=lotusWallMaterials(scene),ceramic:Mesh[]=[],ivory:Mesh[]=[],amber:Mesh[]=[];
 function surface(name:string,positions:number[],indices:number[]){const m=new Mesh(name,scene),v=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);v.positions=positions;v.indices=indices;v.normals=normals;v.uvs=positions.flatMap((_,i)=>i%3===0?[0,0]:[]);v.applyToMesh(m);return m;}
 const bowl=B.CreateLathe('wall-votive-bowl-source',{shape:[[0,.01],[.13,.01],[.23,.10],[.23,.145],[.19,.12],[0,.07]].map(([x,y])=>new Vector3(x,y,0)),tessellation:10},scene);ceramic.push(bowl);
 const bp=[0,.27,.13],bi:number[]=[];for(let i=0;i<16;i++){const a=i*Math.PI/8;bp.push(.24*Math.sin(a),.27+.24*Math.cos(a),.12);}for(let i=0;i<16;i++)bi.push(0,1+(i+1)%16,1+i);ceramic.push(surface('wall-votive-back-source',bp,bi));
 function leaf(name:string,width:number,height:number,depth:number){return surface(name,[-width,0,0,0,height,0,width,0,0,0,-height*.35,0,0,height*.2,-depth,0,height*.2,depth],[0,1,4,1,2,4,2,3,4,3,0,4,1,0,5,2,1,5,3,2,5,0,3,5]);}
 for(let i=0;i<7;i++){const a=i*Math.PI*2/7,p=leaf('wall-votive-petal-source',.065,.09,.032);p.position.set(Math.sin(a)*.092,.17,Math.cos(a)*.092);p.rotation.set(.5*Math.cos(a),a,-.5*Math.sin(a));ivory.push(p);}
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5,p=leaf('wall-votive-bud-source',.022,.075,.022);p.position.set(Math.sin(a)*.026,.28,Math.cos(a)*.026);amber.push(p);}
 const sources=[ceramic,ivory,amber].map((parts,i)=>{const m=Mesh.MergeMeshes(parts,true,true)!;m.name='wall-votive-template-'+i;m.material=[materials.ceramic,materials.ivory,materials.lit][i];m.isVisible=false;m.isPickable=false;return m;});
 const labelTexture=new DynamicTexture('wall-votive-common-label',{width:256,height:128},scene,false),ctx=labelTexture.getContext() as CanvasRenderingContext2D;
 ctx.fillStyle='#343328';ctx.fillRect(0,0,256,128);ctx.fillStyle='#ede5d2';ctx.fillRect(5,5,246,118);ctx.fillStyle='#394234';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='34px serif';ctx.fillText(t('인등'),128,64);labelTexture.update();
 const labelMaterial=new StandardMaterial('wall-votive-common-nameplate',scene);labelMaterial.diffuseTexture=labelTexture;labelMaterial.emissiveTexture=labelTexture;labelMaterial.emissiveColor.set(.25,.25,.25);labelMaterial.specularColor=Color3.Black();
 const label=B.CreatePlane('wall-votive-label-template',{width:.355,height:.135},scene);label.position.set(0,-.08,-.32);label.bakeCurrentTransformIntoVertices();label.material=labelMaterial;label.isVisible=false;label.isPickable=false;sources.push(label);
 const saleCells=new Set(wallOfferingCells().map(({wall,col,row})=>wall.id+':'+col+':'+row));
 const frames:Mesh[]=[],batches:Mesh[]=[];
 function frame(w:typeof votiveWalls[number],name:string,width:number,height:number,depth:number,x:number,y:number,z:number){const mesh=B.CreateBox(w.id+'-'+name,{width,height,depth},scene);mesh.position.set(w.origin[0]+x*Math.cos(w.yaw)+z*Math.sin(w.yaw),w.origin[1]+y,w.origin[2]-x*Math.sin(w.yaw)+z*Math.cos(w.yaw));mesh.rotation.y=w.yaw;mesh.material=timber;mesh.isPickable=false;mesh.metadata={votiveWall:true,panel:w.id};frames.push(mesh);}
 for(const w of votiveWalls){
  frame(w,'backing',w.width,w.height,.07,0,w.height/2,.045);
  for(const side of [-1,1])frame(w,'frame',.08,w.height+.12,.13,side*w.width/2,w.height/2,-.015);
  for(const side of [0,1])frame(w,'cornice',w.width+.12,.07,.17,0,side*w.height,-.025);
  const all:Matrix[]=[],on:Matrix[]=[],off:Matrix[]=[];
  for(let row=0;row<w.rows;row++){
   const y=.13+row*(w.height-.29)/w.rows;
   frame(w,'ledge',w.width-.05,.018,.23,0,y-.008,-.06);
   for(let col=0;col<w.columns;col++){
    if(personalVotiveCell(w,col,row)||saleCells.has(w.id+':'+col+':'+row))continue;
    const cell=wallCell(w,col,row),matrix=Matrix.Compose(new Vector3(w.scale,w.scale,w.scale),Quaternion.RotationAxis(Vector3.Up(),w.yaw),Vector3.FromArray(cell.position));all.push(matrix);
    // Common temple lights are independent of personal installation/ownership records.
    ((col*7+row*11)%5<3?on:off).push(matrix);
   }
  }
  function batch(source:Mesh,matrices:Matrix[],suffix:string,material=source.material){if(!matrices.length)return;const mesh=source.clone(w.id+'-'+suffix,null,false)!;mesh.makeGeometryUnique();mesh.material=material;mesh.isVisible=true;mesh.isPickable=false;mesh.metadata={communalVotiveWall:true,panel:w.id,hall:w.hall,surface:w.surface,count:matrices.length,component:suffix};mesh.thinInstanceSetBuffer('matrix',Float32Array.from(matrices.flatMap(m=>Array.from(m.m))),16,true);mesh.thinInstanceRefreshBoundingInfo(true);mesh.freezeWorldMatrix();batches.push(mesh);}
  batch(sources[0],all,'ceramic');batch(sources[1],all,'petals');batch(sources[2],on,'common-lit');batch(sources[2],off,'common-unlit',materials.dim);if(w.hall==='indeung')batch(sources[3],all,'nameplates');
 }
 scene.metadata={...scene.metadata,votiveWalls:votiveWalls.map(w=>({id:w.id,hall:w.hall,surface:w.surface,columns:w.columns,rows:w.rows,commonCount:w.columns*w.rows-(w.hall==='indeung'?12:6)}))};
 return {frames,batches};
}
