import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import{createDonationPagoda}from'./donation-pagoda';
import{pagodaProgress}from'./donation-pagoda-progress';
import{Vector3}from'@babylonjs/core/Maths/math.vector';
import type{Scene}from'@babylonjs/core/scene';
import{MeshBuilder}from'@babylonjs/core/Meshes/meshBuilder';
import type{Mesh}from'@babylonjs/core/Meshes/mesh';
import type{StandardMaterial}from'@babylonjs/core/Materials/standardMaterial';
import{DynamicTexture}from'@babylonjs/core/Materials/Textures/dynamicTexture';
import{StandardMaterial as Material}from'@babylonjs/core/Materials/standardMaterial';
import{Color3}from'@babylonjs/core/Maths/math.color';
import{PointerEventTypes}from'@babylonjs/core/Events/pointerEvents';
import{worldTapAllowed}from'./tap-guard';
import{trialColyseusEndpoint}from'./colyseus-config';
import{t}from'./locales';
type State={id:string;title:string;trial:boolean;goal:number;total:number;stage:string;participants:number;donors:string[]};
export const communitySite={x:83,z:95};
export function communityProject(scene:Scene,canvas:HTMLCanvasElement,wood:StandardMaterial,stone:StandardMaterial,roof:StandardMaterial,visitor:()=>readonly number[]|null){
 const x=communitySite.x,z=communitySite.z,pagoda=createDonationPagoda(scene,x,z);let state:State|null=null;
 const boardTexture=new DynamicTexture('community-board-text',{width:768,height:256},scene,true);
 const brush=boardTexture.getContext() as CanvasRenderingContext2D;
 const stages=['기단과 첫 층 완성','2·3층 완성','4·5층 완성','7층과 상륜 하부 완성','칠층석탑 완공'];
 let boardKey='';
 function drawBoard(phase:number,percent=(phase+1)*20){
  const key=phase+':'+percent;if(boardKey===key)return;boardKey=key;
  brush.fillStyle='#263e32';brush.fillRect(0,0,768,256);
  brush.strokeStyle='#bead79';brush.lineWidth=3;brush.strokeRect(12,12,744,232);
  brush.fillStyle='#efe1b9';brush.textAlign='center';brush.font='bold 48px sans-serif';
  brush.fillText(t('칠층석탑 건립')+' '+percent+'%',384,76,710);
  brush.font='34px sans-serif';brush.fillText(t(stages[phase]),384,141,710);
  brush.font='28px sans-serif';brush.fillText(t('시험 모금 · 실제 결제 없음'),384,204,710);
  boardTexture.update();
 }
 drawBoard(0);
 const stand=new TransformNode('community-sign-stand',scene);
 stand.position.set(x-5.8,.012,z-4.2);
 stand.rotation.y=-Math.PI/7;
 const signShadows:Mesh[]=[];
 function timberPart(name:string,width:number,height:number,depth:number,px:number,py:number,pz:number,material:StandardMaterial){
  const part=MeshBuilder.CreateBox(name,{width,height,depth},scene);
  part.parent=stand;part.position.set(px,py,pz);part.material=material;
  part.metadata={communityProject:true};part.receiveShadows=true;signShadows.push(part);return part;
 }
 for(const side of [-1,1]){
  timberPart('community-sign-footing',.43,.16,.45,side*1.42,.08,.04,stone);
  timberPart('community-sign-post',.16,1.53,.18,side*1.42,.87,.04,wood);
 }
 timberPart('community-sign-frame',3.52,1.17,.16,0,1.16,0,wood);
 timberPart('community-sign-top',3.67,.13,.24,0,1.80,0,wood);
 const ink=new Material('community-sign-print',scene);ink.diffuseTexture=boardTexture;
 ink.emissiveColor=new Color3(.14,.13,.11);ink.specularColor=Color3.Black();
 const board=MeshBuilder.CreatePlane('community-project-board',{width:3.30,height:1.00},scene);
 board.parent=stand;board.position.set(0,1.16,-.087);board.material=ink;
 board.metadata={communityProject:true};board.receiveShadows=true;
 const near=document.createElement('button');near.id='community-open';near.textContent=t('공동 모금 살펴보기');near.hidden=true;near.style.cssText='position:fixed;bottom:145px;left:50%;transform:translateX(-50%);z-index:20;padding:12px 20px;border-radius:22px;background:#244b3a;color:#fff7e4;border:1px solid #b8a672';document.body.append(near);
 const dialog=document.createElement('dialog');dialog.id='community-dialog';dialog.style.cssText='width:min(440px,calc(100vw - 28px));max-height:80dvh;overflow:auto;padding:22px;border:1px solid #a99b70;border-radius:16px;background:#f6f1e3;color:#244336';dialog.setAttribute('aria-label',t('공동 모금'));const heading=document.createElement('h2');heading.textContent=t('함께 세우는 칠층석탑');dialog.append(heading);const note=document.createElement('p');note.textContent=t('시험 모금입니다. 실제 결제나 기부금은 발생하지 않습니다.');dialog.append(note);const buildStatus=document.createElement('p');buildStatus.id='community-build-status';buildStatus.textContent=t('건립 20% · 기단과 첫 층 완성');dialog.append(buildStatus);const status=document.createElement('p');status.setAttribute('role','status');const progress=document.createElement('progress');progress.max=100000;progress.setAttribute('aria-label',t('모금 진행'));progress.style.width='100%';dialog.append(status,progress);
 const nextStage=document.createElement('p');nextStage.id='community-next-stage';dialog.append(nextStage);const form=document.createElement('form');const amount=document.createElement('select');amount.setAttribute('aria-label',t('시험 참여 금액'));for(const value of [1000,5000,10000]){const o=document.createElement('option');o.value=String(value);o.textContent=value.toLocaleString()+' '+t('시험 포인트');amount.append(o);}const name=document.createElement('input');name.placeholder=t('표시 이름 (선택)');name.setAttribute('aria-label',name.placeholder);name.maxLength=12;name.style.cssText='display:block;margin:12px 0;padding:10px;max-width:100%';const consent=document.createElement('input');consent.type='checkbox';const label=document.createElement('label');label.append(consent,document.createTextNode(t('참여자 명단에 이름 공개')));const submit=document.createElement('button');submit.textContent=t('시험 참여');submit.disabled=true;submit.style.cssText='display:block;padding:10px 20px;margin:12px 0';form.append(amount,name,label,submit);dialog.append(form);const donorsTitle=document.createElement('h3');donorsTitle.textContent=t('함께한 분들');const donors=document.createElement('ul');const error=document.createElement('p');error.setAttribute('role','alert');const close=document.createElement('button');close.textContent=t('닫기');close.onclick=()=>dialog.close();dialog.append(error,donorsTitle,donors,close);document.body.append(dialog);
 const origin=/\.trycloudflare\.com$/.test(location.hostname)?location.origin:trialColyseusEndpoint;let pending=false,requestId:string|null=null,disposed=false;
 let visitorId:string;try{visitorId=localStorage.getItem('sasa:community-visitor')||crypto.randomUUID();localStorage.setItem('sasa:community-visitor',visitorId);}catch{visitorId=crypto.randomUUID();}
 function paint(){const s=state;if(!s)return;const p=pagodaProgress(s.total,s.goal);pagoda.setPhase(p.phase);drawBoard(p.phase,p.percent);progress.max=s.goal;progress.value=s.total;buildStatus.textContent=t('건립 진행')+' '+p.percent+'% · '+t(['기단과 첫 층 완성','2·3층 완성','4·5층 완성','7층과 상륜 하부 완성','칠층석탑 완공'][p.phase]);status.textContent=`${s.total.toLocaleString()} / ${s.goal.toLocaleString()} ${t('시험 포인트')} · ${s.participants} ${t('참여자')}`;nextStage.textContent=p.complete?t('여러분의 참여로 석탑이 완성되었습니다.'):t('다음 건립 단계')+' '+p.nextPercent+'% · '+t('필요한 시험 포인트')+' '+Math.max(0,p.nextFunding-s.total).toLocaleString();submit.disabled=pending||p.complete;submit.textContent=t(p.complete?'완공되었습니다':'시험 참여');donors.replaceChildren();for(const n of s.donors){const li=document.createElement('li');li.textContent=n==='익명 참여자'?t(n):n;donors.append(li);}}

 async function refresh(){if(disposed||document.hidden)return;try{const r=await fetch(origin+'/community/project',{signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error();state=await r.json();paint();if(dialog.open&&!pending)error.textContent='';}catch{if(dialog.open)error.textContent=t('공유 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.');}}
 form.onsubmit=async e=>{e.preventDefault();if(pending||!state||state.total>=state.goal)return;pending=true;submit.disabled=true;requestId??=crypto.randomUUID();try{const r=await fetch(origin+'/community/pledge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId,visitor:visitorId,amount:Number(amount.value),publicName:name.value,consent:consent.checked}),signal:AbortSignal.timeout(10000)});if(!r.ok){requestId=null;throw Error();}state=await r.json();requestId=null;error.textContent=t('시험 참여가 반영되었습니다.');}catch{error.textContent=t('반영 결과를 확인하지 못했습니다. 같은 내용으로 다시 시도해 주세요.');}finally{pending=false;paint();}};
 const open=()=>{dialog.showModal();void refresh();};near.onclick=open;
 const pointer=scene.onPointerObservable.add(info=>{if(info.type!==PointerEventTypes.POINTERTAP||!worldTapAllowed(canvas,info.event as PointerEvent)||document.querySelector('dialog[open]'))return;const p=visitor();if(!p||Math.hypot(p[0]-x,p[2]-z)>12)return;const hit=scene.pick(scene.pointerX,scene.pointerY);if(hit?.pickedMesh?.metadata?.communityProject)open();});
 const tick=setInterval(()=>void refresh(),5000);void refresh();
 scene.onBeforeRenderObservable.add(()=>{const p=visitor();near.hidden=!p||Math.hypot(p[0]-x,p[2]-z)>12||document.body.classList.contains('in-private-room')||!!document.querySelector('dialog[open]');});
 scene.onDisposeObservable.add(()=>{disposed=true;clearInterval(tick);scene.onPointerObservable.remove(pointer);near.remove();dialog.remove();});

 return{shadowCasters:[...pagoda.shadowCasters,...signShadows],obstacles(){return[{x:x-5.8,z:z-4.2,radius:1.9},...pagoda.obstacles];}};
}
