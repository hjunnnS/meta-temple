import type{Scene}from'@babylonjs/core/scene';
import{Mesh}from'@babylonjs/core/Meshes/mesh';
import{MeshBuilder as B}from'@babylonjs/core/Meshes/meshBuilder';
import{VertexData}from'@babylonjs/core/Meshes/mesh.vertexData';
import{Vector3}from'@babylonjs/core/Maths/math.vector';
import{StandardMaterial}from'@babylonjs/core/Materials/standardMaterial';
import{DynamicTexture}from'@babylonjs/core/Materials/Textures/dynamicTexture';
import{Color3}from'@babylonjs/core/Maths/math.color';
/** Photo-inspired seven stone roofs and ringed finial; initial height is about one fifth. */
export function createDonationPagoda(scene:Scene,x:number,z:number){
 const stages:Mesh[][]=Array.from({length:5},()=>[]),work:Mesh[]=[];
 const texture=new DynamicTexture('donation-pagoda-granite',{width:256,height:256},scene,false),pen=texture.getContext()as CanvasRenderingContext2D;pen.fillStyle='#b8bcb2';pen.fillRect(0,0,256,256);
 let seed=407;for(let i=0;i<9000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const px=seed%256,py=(seed>>>8)%256,v=105+(seed>>>16)%125;pen.fillStyle=`rgba(${v},${v},${v-8},.32)`;pen.fillRect(px,py,1+seed%2,1);}texture.update();
 function mat(name:string,hex:string,grain=false){const m=new StandardMaterial('donation-pagoda-'+name,scene);m.diffuseColor=Color3.FromHexString(hex);m.specularColor=new Color3(.09,.09,.08);m.emissiveColor=m.diffuseColor.scale(.045);if(grain)m.diffuseTexture=texture;return m;}
 const stone=mat('stone','#b8bcb4',true),edge=mat('edge','#d0d1c5',true),shade=mat('recess','#747c72',true),steel=mat('steel','#687a75'),timber=mat('timber','#a18b64'),sheet=mat('site-sheet','#69796f');
 const add=(m:Mesh,dx:number,y:number,dz:number,material:StandardMaterial,phase:number|null)=>{m.position.set(x+dx,y,z+dz);m.material=material;m.isPickable=true;m.receiveShadows=true;(phase===null?work:stages[phase]).push(m);return m;};
 const box=(name:string,w:number,h:number,d:number,dx:number,y:number,dz:number,material:StandardMaterial,phase:number|null)=>add(B.CreateBox('pagoda-'+name,{width:w,height:h,depth:d},scene),dx,y,dz,material,phase);
 const lathe=(name:string,r:number,h:number,dx:number,y:number,dz:number,material:StandardMaterial,phase:number|null)=>add(B.CreateCylinder('pagoda-'+name,{diameter:r*2,height:h,tessellation:16},scene),dx,y,dz,material,phase);
 function oval(name:string,dx:number,y:number,dz:number,w:number,h:number,d:number,phase:number){const m=add(B.CreateSphere('pagoda-'+name,{diameter:1,segments:10},scene),dx,y,dz,stone,phase);m.scaling.set(w,h,d);return m;}
 // Broad coursed granite pedestal. The first completed storey has a small stone relief.
 box('lowest-step',5.4,.24,4.7,0,.12,0,stone,0);box('second-step',4.95,.25,4.25,0,.365,0,edge,0);box('pedestal',4.5,.45,3.8,0,.715,0,stone,0);box('plinth-lip',4.75,.13,4.05,0,1.005,0,edge,0);
 for(const side of[-1,1])box('pedestal-joint',.018,.43,3.81,side*.75,.715,0,shade,0);
 box('first-shaft',1.72,1.04,1.50,0,1.59,0,stone,0);box('niche-recess',.72,.85,.028,0,1.57,-.765,shade,0);
 for(const side of[-1,1])box('niche-jamb',.075,.91,.08,side*.40,1.57,-.80,edge,0);
 box('niche-lintel',.86,.07,.09,0,2.055,-.80,edge,0);
 oval('relief-seat',0,1.205,-.80,.61,.13,.20,0);oval('relief-crossed-legs',0,1.31,-.85,.49,.19,.18,0);oval('relief-robe',0,1.52,-.83,.30,.41,.18,0);oval('relief-head',0,1.82,-.85,.19,.23,.16,0);oval('relief-topknot',0,1.95,-.84,.08,.07,.09,0);oval('relief-hands',0,1.48,-.94,.16,.075,.07,0);
 for(const side of[-1,1]){box('corner-guardian-plinth',.58,.25,.58,side*1.94,1.15,-1.42,edge,0);oval('corner-guardian-body',side*1.94,1.43,-1.42,.31,.35,.38,0);oval('corner-guardian-head',side*1.94,1.66,-1.52,.23,.23,.24,0);}
 const heights=[2.18,3.42,4.50,5.48,6.38,7.20,7.96],widths=[3.72,3.40,3.08,2.78,2.48,2.18,1.90];
 for(let tier=0;tier<7;tier++){
  const phase=tier===0?0:tier<=2?1:tier<=4?2:3,y=heights[tier],w=widths[tier];
  if(tier){const bottom=heights[tier-1]+.33,top=y-.22;box('storey-'+tier,w*.45,top-bottom,w*.43,0,(bottom+top)/2,0,stone,phase);for(const side of[-1,1])box('storey-edge',.045,top-bottom,.04,side*w*.20,(bottom+top)/2,-w*.22,edge,phase);}
  for(let band=0;band<5;band++)box('roof-corbels',w*(.77+band*.045),.045,w*(.77+band*.045),0,y-.22+band*.045,0,band%2?stone:shade,phase);
  const positions:number[]=[],indices:number[]=[],normals:number[]=[],uvs:number[]=[];
  for(let j=0;j<=10;j++)for(let i=0;i<=10;i++){const px=(i/10-.5)*w,pz=(j/10-.5)*w,r=Math.max(Math.abs(px),Math.abs(pz))/(w/2),corner=Math.pow(Math.abs(px)/(w/2),6)*Math.pow(Math.abs(pz)/(w/2),6);positions.push(px,.10+.28*Math.pow(1-r,.62)+.095*corner,pz);uvs.push(i/10,j/10);}
  for(let j=0;j<10;j++)for(let i=0;i<10;i++){const a=j*11+i;indices.push(a,a+1,a+11,a+1,a+12,a+11);}VertexData.ComputeNormals(positions,indices,normals);const m=new Mesh('pagoda-upturned-stone-roof',scene),vd=new VertexData();vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(m);add(m,0,y,0,edge,phase);
 }
 // Ringed stone finial, lower portion at 80%, crown and spear only at completion.
 box('finial-square-base',1.15,.21,1.15,0,8.54,0,stone,3);box('finial-cap',1.28,.12,1.28,0,8.70,0,edge,3);
 lathe('finial-lower-spindle',.13,1.34,0,9.43,0,stone,3);
 for(let i=0;i<6;i++){const phase=i<3?3:4,y=8.97+i*.45,r=.40-i*.026;lathe('finial-stem',.15,.42,0,y+.12,0,stone,phase);lathe('finial-ring',r,.12,0,y,0,edge,phase);lathe('finial-under-ring',r*.78,.10,0,y-.09,0,shade,phase);}
 lathe('finial-upper-spindle',.13,1.18,0,10.98,0,stone,4);lathe('finial-crown',.47,.16,0,11.66,0,edge,4);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;oval('crown-petal',Math.sin(a)*.28,11.88,Math.cos(a)*.28,.16,.34,.16,4);}
 lathe('finial-neck',.11,.45,0,12.09,0,stone,4);oval('finial-jewel',0,12.38,0,.21,.38,.21,4);lathe('finial-pin',.025,.64,0,12.86,0,shade,4);oval('finial-bead',0,13.20,0,.09,.10,.09,4);
 // Scaffold remains empty above the finished first storey; no completed ghost tower.
 function tube(name:string,a:number[],b:number[],radius:number,material=steel){const m=B.CreateTube('pagoda-'+name,{path:[new Vector3(x+a[0],a[1],z+a[2]),new Vector3(x+b[0],b[1],z+b[2])],radius,tessellation:6},scene);m.material=material;work.push(m);return m;}
 for(const dx of[-3.25,3.25])for(const dz of[-2.85,2.85]){tube('scaffold-upright',[dx,0,dz],[dx,12.5,dz],.045);box('scaffold-foot',.38,.12,.38,dx,.06,dz,stone,null);}
 for(const y of[1.3,3.2,5.3,7.4,9.5,11.6]){
  for(const side of[-1,1]){tube('scaffold-horizontal',[-3.25,y,side*2.85],[3.25,y,side*2.85],.035);tube('scaffold-side',[side*3.25,y,-2.85],[side*3.25,y,2.85],.035);}
  for(const side of[-1,1])box('work-platform',.54,.065,5.75,side*2.98,y-.14,0,timber,null);
 }
 for(const side of[-1,1])for(let floor=0;floor<5;floor++){const y=.3+floor*2.25;tube('cross-brace',[side*3.25,y,-2.85],[side*3.25,y+2.2,2.85],.03);}
 for(const side of[-1,1])box('site-fence-side',.06,.65,7,side*4.35,.48,0,sheet,null);
 box('site-fence-back',8.7,.65,.06,0,.48,3.45,sheet,null);
 for(const side of[-1,1])box('site-fence-front',2.7,.65,.06,side*2.95,.48,-3.45,sheet,null);
 for(let i=0;i<5;i++){box('ready-stone',1.0,.21,.63,-3.5,.23+(i%2)*.23,.4+Math.floor(i/2)*.83,stone,null);}
 for(let i=0;i<7;i++)box('ladder-rung',.56,.035,.07,2.95,.45+i*.35,-2.8,steel,null);
 for(const side of[-1,1])tube('ladder-stile',[2.95+side*.29,.1,-2.8],[2.95+side*.29,2.7,-2.8],.025);
 function merge(parts:Mesh[],stage:number|null){const buckets=new Map<StandardMaterial,Mesh[]>();for(const m of parts){const mat=m.material as StandardMaterial;if(!buckets.has(mat))buckets.set(mat,[]);buckets.get(mat)!.push(m);}return[...buckets].map(([material,items],i)=>{const m=Mesh.MergeMeshes(items,true,true)!;m.name='donation-pagoda-'+(stage===null?'construction':'phase-'+stage)+'-'+i;m.material=material;m.metadata={communityProject:true,donationPagoda:true,phase:stage,construction:stage===null};m.receiveShadows=true;return m;});}
 const groups=stages.map((parts,i)=>merge(parts,i)),construction=merge(work,null);
 let activePhase=-1;
 function setPhase(phase:number){if(phase===activePhase)return;activePhase=phase;for(let i=0;i<groups.length;i++)for(const m of groups[i])m.setEnabled(i<=phase);for(const m of construction)m.setEnabled(phase<4);scene.metadata={...scene.metadata,donationPagoda:{phase,percent:(phase+1)*20,tiers:[1,3,5,7,7][phase],initialHeight:2.56,fullHeight:13.25,construction:phase<4}};}
 setPhase(0);
 return{setPhase,groups,shadowCasters:groups.flat(),obstacles:[{x,z,radius:3.6}]};
}
