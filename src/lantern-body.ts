import {MeshBuilder as B} from '@babylonjs/core/Meshes/meshBuilder';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';

export function lanternBody(scene:Scene,name:string,type:number){
   if(type===0){const a=B.CreateSphere(name,{diameter:.74,segments:24},scene);a.scaling.y=1.12;a.bakeCurrentTransformIntoVertices();return a;}
   if(type===1)return B.CreateLathe(name,{shape:[new Vector3(.18,-.43,0),new Vector3(.39,-.22,0),new Vector3(.39,.22,0),new Vector3(.18,.43,0)],tessellation:8,cap:Mesh.NO_CAP,closed:true},scene);
   const parts:Mesh[]=[];const core=B.CreateSphere(name+'-core',{diameter:.53,segments:16},scene);parts.push(core);
   for(let ring=0;ring<2;ring++)for(let k=0;k<8;k++){
    const angle=k*Math.PI/4+ring*Math.PI/8,positions:number[]=[],indices:number[]=[],uvs:number[]=[];
    for(let j=0;j<=10;j++)for(let i=0;i<=8;i++){const t=j/10,u=(i/8-.5)*2;const w=.21*Math.sin(Math.PI*t);const radius=.10+.35*Math.sin(t*Math.PI*.67)+ring*.04;const y=-.30+t*.63-ring*.08;const radial=radius-.07*u*u*Math.sin(Math.PI*t);positions.push(Math.sin(angle)*radial+Math.cos(angle)*u*w,y,Math.cos(angle)*radial-Math.sin(angle)*u*w);uvs.push(i/8,t);}
    for(let j=0;j<10;j++)for(let i=0;i<8;i++){const a=j*9+i;indices.push(a,a+9,a+1,a+1,a+9,a+10);}
    const petal=new Mesh(name+'-petal',scene),data=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);data.positions=positions;data.normals=normals;data.indices=indices;data.uvs=uvs;data.applyToMesh(petal);parts.push(petal);
   }
   const lotus=Mesh.MergeMeshes(parts,true,true)!;lotus.scaling.set(.78,1,.78);lotus.bakeCurrentTransformIntoVertices();return lotus;
  }
