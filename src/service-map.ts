import {personalGates,gateArrival} from './personal-gates';
import {rearPrayerHalls,prayerHallPoint,prayerAisleX} from './prayer-halls';
import {readableMapLabels} from './map-labels';
import {locale,t} from './locales';
import {templePlaces,wishGarden,courtSouthEdge,courtDepth,candleCourt,memorialGarden} from './temple-layout';
import {boundaries,paving,sanctuaryWalk,rearPrayerWalk,prayerHallApproaches,teaApproach,teaGardenWalk,teaSeats,eastCourts,pond,teaPavilion,personalGate,sweepingMonkSite,coinThrowBank} from './temple-terrain';
import {practiceSeat} from './hall-seats';
import {prayerPlaceInfo} from './prayer-place-info';
export interface ServicePlace {id:string;label:string;description:string;x:number;z:number;arrival:readonly[number,number];view:string}
const site=(id:string)=>templePlaces.find(p=>p.id===id)!;
export const servicePlaces:ServicePlace[]=[
 {id:'community',label:'칠층석탑 건립',description:'석탑 건립 · 공동 모금 체험',x:83,z:95,arrival:[83,89],view:'walk'},
 ...(['daeung','gwaneum','jijang','indeung','office','bell','cheonwang','ilju'] as const).map(id=>{const p=site(id);const views={daeung:'entrance',gwaneum:'gwaneumDoor',jijang:'jijangPlaza',indeung:'votiveShelves',office:'officeReception',bell:'bellRing',cheonwang:'gatePassage',ilju:'gateArrival'};const descriptions={daeung:'참배와 기도',gwaneum:'소원 기도',jijang:'추모 기도',indeung:'인등',office:'등·소원 접수처',bell:'종치기',cheonwang:'다음 일정',ilju:'사찰 둘러보기'};return {id,label:p.name,description:descriptions[id],x:p.x,z:p.z,arrival:(id==='daeung'?[practiceSeat.x,practiceSeat.z]:id==='jijang'?[p.x,p.z-1.125]:id==='office'?[p.x,p.z+6.1]:[p.x,p.z]) as [number,number],view:views[id]};}),
 {id:'lantern',label:'연등광장',description:'연등 배치도',x:0,z:-24,arrival:[0,-24],view:'lanternReception'},
 {id:'wish',label:'소원패 정원',description:'소원패',x:wishGarden.x,z:wishGarden.z,arrival:[wishGarden.x-6,wishGarden.z],view:'wishGarden'},
 {id:'candle',label:'석탑 촛불함',description:'봉헌초',x:candleCourt.x,z:candleCourt.z,arrival:[candleCourt.x+7,candleCourt.z],view:'candleCourt'},
 {id:'pond',label:'연못',description:'소원 동전',x:pond.x,z:pond.z,arrival:coinThrowBank[20],view:'wishCoinTree'},
 {id:'tower',label:'구름탑',description:'공간 둘러보기',x:eastCourts.tower.x,z:eastCourts.tower.z,arrival:[eastCourts.tower.x-9,eastCourts.tower.z],view:'eastPagoda'},
 {id:'buddha',label:'미륵보살 석상',description:'참배와 기도',x:eastCourts.buddha.x,z:eastCourts.buddha.z,arrival:[eastCourts.buddha.x,eastCourts.buddha.z-8],view:'forestBuddha'},
 {id:'tea',label:'쉼터',description:'차·커피 쉼터',x:teaPavilion.x,z:teaPavilion.z,arrival:[teaSeats[0].x-.25,teaSeats[0].z+2.1],view:'walk'},
 {id:'walk',label:'산책길',description:'명상숲 · 뒤뜰',x:0,z:71,arrival:[0,73],view:'sanctuaryWalk'},
 {id:'monk',label:'뒤뜰 · 낙엽 쓸고 있는 스님',description:'나무관세음보살~',x:sweepingMonkSite.x,z:sweepingMonkSite.z,arrival:[sweepingMonkSite.x+2,sweepingMonkSite.z],view:'sweepingMonk'},
 {id:'private',label:'시간과 공간의 소원방',description:'나만 입장하는 조용한 공간',x:personalGate.x,z:personalGate.z,arrival:[personalGate.x-2.5,personalGate.z],view:'personalGateWalk'},
 ...rearPrayerHalls.map(p=>({id:p.id,label:p.name,description:p.deity,x:p.x,z:p.z,arrival:prayerHallPoint(p,prayerAisleX,-1.1),view:p.id+'Interior'})),
 ...personalGates.filter(g=>g.auxiliary).map(g=>({id:'private-'+g.id,label:'시간과 공간의 소원방',description:g.location,x:g.x,z:g.z,arrival:gateArrival(g),view:'walk'})),
];
export function serviceMap(parent:HTMLElement,position:()=>readonly number[]|null,navigate:(place:ServicePlace)=>void,guidePlace?:string){
 const hint=document.createElement('p');hint.className='map-intro';hint.textContent=t('장소를 선택하세요');
 const layout=document.createElement('div');layout.className='service-map-layout';
 const image=document.createElementNS('http://www.w3.org/2000/svg','svg');image.setAttribute('viewBox','-64 -124 168 210');image.setAttribute('role','group');image.setAttribute('aria-label',t('사찰 지도'));
 const svg=<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string>,text?:string)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;image.append(el);return el;};
 svg('rect',{x:'-64',y:'-124',width:'168',height:'210',rx:'5',fill:'#e8eddd'});
 for(const b of boundaries)svg('line',{x1:String(b.from[0]),y1:String(-b.from[1]),x2:String(b.to[0]),y2:String(-b.to[1]),stroke:'#afbda0','stroke-width':'1'});
 for(const path of paving)svg('line',{x1:String(path.from[0]),y1:String(-path.from[1]),x2:String(path.to[0]),y2:String(-path.to[1]),stroke:'#ccd4bc','stroke-width':String(path.lanes===3?3:1.5)});
 for(const route of [sanctuaryWalk,rearPrayerWalk,...prayerHallApproaches.map(a=>a.route),teaApproach,teaGardenWalk])svg('polyline',{points:route.map(p=>p[0]+','+-p[1]).join(' '),fill:'none',stroke:'#ccd4bc','stroke-width':'1.5'});
 svg('rect',{x:String(memorialGarden.x-memorialGarden.width/2),y:String(-memorialGarden.z-memorialGarden.depth/2),width:String(memorialGarden.width),height:String(memorialGarden.depth),fill:'#d9cfb6'});
 svg('rect',{x:'-35.5',y:String(-(courtSouthEdge+courtDepth)),width:'71',height:String(courtDepth),fill:'#dadfc9'});
 svg('ellipse',{cx:String(pond.x),cy:String(-pond.z),rx:String(pond.width/2),ry:String(pond.depth/2),fill:'#b5cbb6'});
 const categories=document.createElement('div');categories.className='service-map-categories';categories.setAttribute('aria-label',t('사찰 지도'));const groups=new Map<string,{tab:HTMLButtonElement;panel:HTMLElement}>();
 const list=document.createElement('div');list.className='service-place-list';const detail=document.createElement('div');detail.className='service-place-detail';
 const title=document.createElement('h3'),topic=document.createElement('small'),description=document.createElement('p'),move=document.createElement('button');topic.className='service-prayer-topic';move.className='service-primary';move.textContent=t('이곳으로 이동');detail.append(title,topic,description,move);
 const mapFigure=document.createElement('div');mapFigure.className='service-map-figure';const mapSelection=document.createElement('p');mapSelection.className='service-map-selection';mapSelection.id='map-selected-place';mapSelection.setAttribute('aria-live','polite');mapFigure.append(image,mapSelection);
 const listWrap=document.createElement('div');listWrap.className='service-map-list-wrap';const scrollHint=document.createElement('p');scrollHint.className='service-map-scroll-hint';scrollHint.textContent=t('목록을 위아래로 밀어 더 볼 수 있어요.');scrollHint.hidden=true;list.tabIndex=0;list.setAttribute('role','region');list.setAttribute('aria-label',t('장소를 선택하세요'));listWrap.append(list,scrollHint);
 function updateScrollHint(){scrollHint.hidden=list.scrollHeight<=list.clientHeight+2;}
 list.addEventListener('scroll',updateScrollHint,{passive:true});const listObserver=new ResizeObserver(updateScrollHint);listObserver.observe(list);
 const sidebar=document.createElement('div');sidebar.append(categories,listWrap,detail);layout.append(mapFigure,sidebar);parent.append(hint,layout);
 const compact=matchMedia('(max-width:700px), (pointer:coarse) and (max-height:500px)');
 function arrangeDetails(){(compact.matches?parent:sidebar).append(detail);}
 arrangeDetails();compact.addEventListener('change',arrangeDetails);
 title.setAttribute('aria-live','polite');title.setAttribute('aria-atomic','true');
 const labels=new Map<string,SVGElement>(),nodes=new Map<string,SVGElement>(),markers=new Map<string,SVGElement>(),buttons=new Map<string,HTMLButtonElement>();let selected=servicePlaces[0];const start=position();if(start)selected=servicePlaces.reduce((nearest,p)=>Math.hypot(p.x-start[0],p.z-start[2])<Math.hypot(nearest.x-start[0],nearest.z-start[2])?p:nearest,selected);
 const leaderLayer=svg('g',{'pointer-events':'none','aria-hidden':'true'});
 const mapLabels:Parameters<typeof readableMapLabels>[1]=[];
 function leader(x:number,y:number){const line=svg('line',{stroke:'#7e9178','stroke-width':'1','vector-effect':'non-scaling-stroke'}),anchor=svg('circle',{cx:String(x),cy:String(y),r:'1.1',fill:'#718468'});leaderLayer.append(line,anchor);return{leader:line,anchor};}
 const roomEntries=document.createElement('details');roomEntries.className='map-room-entries';
 const roomTitle=document.createElement('summary');roomTitle.textContent=t('시간과 공간의 소원방 · 입구');
 roomEntries.append(roomTitle);
 const roomList=document.createElement('div');roomList.className='map-room-entry-buttons';roomEntries.append(roomList);
 const isRoom=(place:ServicePlace)=>place.id==='private'||place.id.startsWith('private-');
 const placeLabel=(place:ServicePlace)=>t(place.label)+(place.id.startsWith('private-')?' · '+t(place.description):'')+(prayerPlaceInfo[place.id]?' · '+t(prayerPlaceInfo[place.id].topic):'');
 function choose(place:ServicePlace){selected=place;if(isRoom(place))roomEntries.open=true;mapSelection.textContent=t('선택한 장소')+' · '+String(servicePlaces.indexOf(place)+1).padStart(2,'0')+' · '+placeLabel(place);for(const[id,group]of groups){const on=groupFor(place)===id;group.panel.hidden=!on;group.tab.setAttribute('aria-pressed',String(on));}requestAnimationFrame(()=>{if(!list.isConnected)return;const button=buttons.get(place.id);if(button){const b=button.getBoundingClientRect(),r=list.getBoundingClientRect();if(b.top<r.top)list.scrollTop+=b.top-r.top;else if(b.bottom>r.bottom)list.scrollTop+=b.bottom-r.bottom;}updateScrollHint();});for(const[id,node]of nodes)node.setAttribute('fill',id===place.id?'#355b42':'#bdc7aa');for(const[id,label]of labels)label.setAttribute('fill',id===place.id?'#fff8e2':'#314b34');for(const controls of [markers,buttons])for(const[id,control]of controls)control.setAttribute('aria-pressed',String(id===place.id));const info=prayerPlaceInfo[place.id];title.textContent=t(place.label)+(place.id.startsWith('private-')?' · '+t(place.description):'')+(info?' · '+t(info.deity):'');topic.hidden=!info;topic.textContent=info?t('대표적인 기도 주제')+' · '+t(info.topic):'';description.textContent=t(info?.description??place.description);}
 for(const place of servicePlaces){
  const number=String(servicePlaces.indexOf(place)+1).padStart(2,'0');
  const marker=svg('g',{role:'button',tabindex:'0','aria-label':number+' · '+placeLabel(place),'data-map-place':place.id,class:'service-map-marker'});
  const node=svg('rect',{x:String(place.x-4.3),y:String(-place.z-2.8),width:'8.6',height:'5.6',rx:'1',fill:'#bdc7aa'});nodes.set(place.id,node);
  const text=svg('text',{x:String(place.x),y:String(-place.z+1),'text-anchor':'middle',fill:'#314b34','font-size':'4','data-map-number':place.id},number);labels.set(place.id,text);text.style.pointerEvents='none';
  mapLabels.push({x:place.x,y:-place.z,text,box:node,...leader(place.x,-place.z)});
  marker.append(node,text);if(place.id===guidePlace)marker.classList.add('guide-map-target');markers.set(place.id,marker);
  marker.addEventListener('click',()=>choose(place));
  marker.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(place);}});
 }
 const groupFor=(p:ServicePlace)=>prayerPlaceInfo[p.id]||['daeung','indeung','buddha'].includes(p.id)?'prayer':['tea','walk','pond','monk'].includes(p.id)?'rest':'facilities';
 for(const[id,label]of [['prayer','기도 공간'],['rest','쉼터·산책'],['facilities','기타 시설']]){const tab=document.createElement('button');tab.type='button';tab.dataset.mapGroup=id;tab.textContent=t(label);const items=document.createElement('div');items.className='service-group-items';items.dataset.mapItems=id;items.id='map-group-'+id;tab.setAttribute('aria-controls',items.id);categories.append(tab);list.append(items);groups.set(id,{tab,panel:items});
 if(id==='facilities')items.append(roomEntries);
 const places=servicePlaces.filter(p=>groupFor(p)===id).sort((a,b)=>t(a.label).localeCompare(t(b.label),locale));tab.onclick=()=>choose(groupFor(selected)===id?selected:places[0]);
 const distance=(p:ServicePlace)=>start?Math.hypot(p.x-start[0],p.z-start[2]):0;
 const roomPlaces=places.filter(isRoom).sort((a,b)=>distance(a)-distance(b));
 for(const place of [...places.filter(p=>!isRoom(p)),...roomPlaces]){
  const b=document.createElement('button');b.type='button';b.dataset.destination=place.view;b.dataset.place=place.id;
  const number=String(servicePlaces.indexOf(place)+1).padStart(2,'0');
  b.textContent=number+' · '+(isRoom(place)?t(place.id==='private'?'기존 입구':place.description):placeLabel(place));
  if(place===roomPlaces[0]){
   b.insertAdjacentText('beforeend',' · '+t('가장 가까운 입구'));
  }
  b.onclick=()=>choose(place);buttons.set(place.id,b);(isRoom(place)?roomList:items).append(b);
 }}
 const at=position();if(at){const dot=svg('circle',{cx:String(at[0]),cy:String(-at[2]),r:'1.8',fill:'#d1a847',stroke:'#fff9e9','stroke-width':'.65'});const box=svg('rect',{fill:'#f5e8c6','pointer-events':'none'});const label=svg('text',{x:String(at[0]+3),y:String(-at[2]+1),'font-size':'4',fill:'#4c603f','text-anchor':'middle'},t('현재 위치'));label.setAttribute('aria-hidden','true');dot.setAttribute('aria-label',t('현재 위치'));dot.style.pointerEvents=label.style.pointerEvents='none';mapLabels.unshift({x:at[0],y:-at[2],text:label,box,...leader(at[0],-at[2])});}
 move.onclick=()=>navigate(selected);choose(servicePlaces.find(p=>p.id===guidePlace)??selected);
 const disposeLabels=readableMapLabels(image,mapLabels);return()=>{disposeLabels();listObserver.disconnect();compact.removeEventListener('change',arrangeDetails);};
}
