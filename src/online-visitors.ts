import {t} from './locales';
import './online-visitors.css';

/** Read the authoritative channel snapshot; never count ambient visitors or guess 1. */
export function onlineVisitors(source:HTMLElement,openChannelPicker:()=>void){
 const badge=document.createElement('details');badge.id='online-visitors';
 const summary=document.createElement('summary');
 const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');
 const label=document.createElement('span');summary.append(dot,label);
 const detailPanel=document.createElement('div');
 const info=document.createElement('p');info.setAttribute('role','status');
 const channels=document.createElement('button');channels.type='button';channels.hidden=true;
 channels.onclick=()=>{badge.open=false;openChannelPicker();};
 detailPanel.append(info,channels);
 badge.append(summary,detailPanel);
 let connectedBefore=false,waitingSince=performance.now(),wasOnline=false,compactTimer=0;
 function render(){
  const count=Number(source.dataset.count),connected=!!source.dataset.self&&Number.isSafeInteger(count)&&count>0;
  if(wasOnline&&!connected)waitingSince=performance.now();
  wasOnline=connected;
  const full=!connected&&source.dataset.full==='true';
  const remaining=8000-(performance.now()-waitingSince);
  const compact=!connected&&!full&&remaining<=0;
  clearTimeout(compactTimer);
  if(!connected&&!full&&!compact)compactTimer=window.setTimeout(render,Math.ceil(remaining));
  const detail=t(connectedBefore?'공동 방문 재연결 중':'공동 방문 연결 중');
  const text=connected?t('{count}명 접속 중').replace('{count}',String(count)):full?t('만석'):compact?t('공동 방문'):detail;
  const description=connected?t('같은 채널 · 본인 포함 · 가상 방문객 제외'):full?t('만석입니다. 다른 채널을 선택하세요.'):detail+' · '+t('사찰 탐방과 수행은 계속할 수 있어요.');
  connectedBefore||=connected;
  if(label.textContent!==text)label.textContent=text;
  if(info.textContent!==description)info.textContent=description;
  channels.hidden=!full;channels.textContent=t('방문 채널');
  badge.dataset.state=connected?'online':full?'full':compact?'waiting':'connecting';
  summary.setAttribute('aria-label',connected?text:description);
 }
 document.querySelector('.brand')?.after(badge);render();
 const observer=new MutationObserver(render);observer.observe(source,{attributes:true,attributeFilter:['data-count','data-self','data-full']});
 window.addEventListener('sasa:locale-ready',render);
 return()=>{clearTimeout(compactTimer);observer.disconnect();window.removeEventListener('sasa:locale-ready',render);badge.remove();};
}
