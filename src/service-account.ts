import {showAccountWallet,yeonhwaAmount} from './yeonhwa-wallet';
import {passwordLogin} from './password-login';

import {locale,t,translateMarkup} from './locales';
import {offerings,type Offering} from './reception';
export function setupAccount(showMenu=true){
 const button=document.createElement('button');button.textContent=t('계정');button.id='service-account';
 if(showMenu)document.querySelector('header')!.insertBefore(button,document.querySelector('#settings'));
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','account-title');
 dialog.innerHTML='<div class="panel-title"><h2 id="account-title">계정</h2><button aria-label="닫기" data-close>×</button></div><p data-status role="status"></p><ul></ul><button data-logout hidden>로그아웃</button>';
 translateMarkup(dialog);document.body.append(dialog);
 const status=dialog.querySelector<HTMLElement>('[data-status]')!;
 const wallet=document.createElement('section');wallet.hidden=true;dialog.querySelector('ul')!.before(wallet);
 const logout=dialog.querySelector<HTMLButtonElement>('[data-logout]')!;
 const list=dialog.querySelector('ul')!;
 const accountChanges=typeof BroadcastChannel==='function'?new BroadcastChannel('sasa-account-changes'):null;
 function accountChanged(reason='login'){
  window.dispatchEvent(new CustomEvent('sasa:account',{detail:reason}));window.dispatchEvent(new Event('sasa:installations'));
 }
 let onLogin:(()=>void)|undefined;
 const heading=dialog.querySelector('h2')!;
 const reason=document.createElement('p');reason.className='account-login-reason';reason.hidden=true;status.after(reason);
 function setPurpose(value?:'offering'|'private'){
  heading.textContent=t(value==='offering'?'봉헌 예약을 위한 로그인':value==='private'?'소원방 입장을 위한 로그인':'계정');
  reason.hidden=!value;
  reason.textContent=t(value==='offering'?'로그인한 뒤 선택한 자리와 신청 내용으로 돌아갑니다.':value==='private'?'로그인한 뒤 선택한 소원방 입구로 돌아갑니다.':'');
 }
 function finishLogin(){
  if(!onLogin||!dialog.open)return false;
  const resume=onLogin;onLogin=undefined;dialog.close();resume();return true;
 }
 accountChanges?.addEventListener('message',event=>{
  accountChanged(event.data==='login'?'login':'changed');
  if(dialog.open)void refresh();
 });
 const password=passwordLogin(dialog,()=>{
  accountChanged();accountChanges?.postMessage('login');
  if(!finishLogin())void refresh();
 });
 let sequence=0;
 function clear(){password.reset();wallet.replaceChildren();wallet.hidden=true;dialog.querySelector('[data-deletion-pending]')?.remove();window.dispatchEvent(new CustomEvent('sasa:select',{detail:null}));dialog.querySelector('[data-account-office]')?.remove();dialog.querySelector('[data-staff-link]')?.remove();list.replaceChildren();status.textContent='';logout.hidden=true;}
 async function api(path:string,body?:object){
  const response=await fetch('/api/service/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
  if(!response.ok)throw Error(String(response.status));return response.json();
 }
 async function refresh(){
  const n=++sequence;clear();
  try{
   const [account,data,staff]=await Promise.all([api('me'),api('me/offerings'),api('staff/roles')]);
   if(n!==sequence)return;
   status.textContent=(account.username||account.email?(account.username||account.email)+' · ':'')+t('내 아이템')+' '+data.items.length+(locale==='ko'?'개':'');logout.hidden=false;
   const walletView=document.createElement('div');
   wallet.append(walletView);
   void showAccountWallet(walletView).then(()=>{
    if(n===sequence&&walletView.childElementCount)wallet.hidden=false;
   }).catch(()=>{if(n===sequence){walletView.textContent=t('연결 상태를 확인해 주세요.');wallet.hidden=false;}});
   if(staff.roles.length){const link=document.createElement('a');link.href='/staff.html';link.textContent=t('시험 운영 화면');link.dataset.staffLink='';list.before(link);}
   const erase=document.createElement('button');erase.textContent=t('계정 삭제');
   if(account.deletionPending){
    const notice=document.createElement('p');notice.setAttribute('role','status');
    notice.textContent=t('진행 중인 거래를 마치면 계정을 삭제합니다.');list.before(notice);notice.dataset.deletionPending='';
   }else list.append(erase);
   erase.onclick=async()=>{if(!window.confirm(t('진행 중인 거래가 끝나면 로그인 정보와 공개 문구를 지웁니다. 시험 거래 기록은 30일 뒤 삭제됩니다. 요청할까요?')))return;
    try{erase.disabled=true;const result=await api('me/delete',{confirm:true});accountChanged('changed');accountChanges?.postMessage('changed');await refresh();if(!result.waiting)status.textContent=t('시험 계정을 삭제했습니다.');}catch{erase.disabled=false;status.textContent=t('삭제 요청을 접수하지 못했습니다.');}
   };
   const states:Record<string,string>={cancelled:'결제 취소',pending:'결제 대기',paid:'결제 확인',installed:'설치됨',recovering:'설치 복구 중',refund_pending:'환불 중',refund_failed:'환불 확인 중',refunded:'환불 완료',expired:'기간 만료'};
   let selected:HTMLDetailsElement|null=null;
   type AccountItem={orderId:string;kind:string;slotId:string;status:string;amountKrw:number;amountYeonhwa:number|null;displayName:string|null;startsAt:string;endsAt:string;inquired:boolean;shareable:boolean;installationId:string};
   function renderItem(item:AccountItem){
    const li=document.createElement('li'),details=document.createElement('details'),title=document.createElement('summary'),info=document.createElement('p');
    const product=offerings[(item.kind==='wish-plaque'?'plaque':item.kind) as Offering];
    title.textContent=[t(product.label),t(product.place),t(states[item.status]??item.status)].join(' · ');
    info.textContent=t('설치 자리')+' '+item.slotId.split(':').at(-1)+' · '+(item.amountYeonhwa!=null?yeonhwaAmount(item.amountYeonhwa):Number(item.amountKrw).toLocaleString(locale)+(locale==='ko'?'원':' KRW'))+(item.endsAt?' · '+new Date(item.startsAt).toLocaleString(locale)+' ~ '+new Date(item.endsAt).toLocaleString(locale):'');
    details.ontoggle=()=>{
     if(!dialog.open||!details.isConnected)return;
     if(details.open){
      if(selected&&selected!==details)selected.open=false;
      selected=details;
     }else if(selected===details)selected=null;
     else return;
     window.dispatchEvent(new CustomEvent('sasa:select',{detail:selected&&item.status==='installed'?item.slotId:null}));
    };
    details.append(title,info);
    const reference=document.createElement('p');reference.textContent=t('주문 번호')+' · '+item.orderId;
    const inquire=document.createElement('button');inquire.textContent=t(item.inquired?'문의 접수됨':'종무소에 주문 문의');inquire.disabled=!!item.inquired;
    inquire.onclick=async()=>{
     inquire.disabled=true;
     try{await api('me/order-inquiry',{id:item.orderId});inquire.textContent=t('문의 접수됨');}
     catch{inquire.disabled=false;status.textContent=t('연결 상태를 확인해 주세요.');}
    };
    details.append(reference,inquire);
    if(item.status==='installed'&&item.installationId&&(item.kind==='lantern'||item.kind==='votive')){
     const nameForm=document.createElement('form');
     const label=document.createElement('label');label.textContent=t('이름표');
     const field=document.createElement('input');field.name='displayName';field.maxLength=12;field.value=item.displayName??'';
     const consent=document.createElement('label'),check=document.createElement('input');
     check.type='checkbox';check.checked=!!item.displayName;consent.append(check,t('이름표 공개에 동의'));
     const save=document.createElement('button');save.textContent=t('이름표 저장');
     const nameStatus=document.createElement('p');nameStatus.setAttribute('role','status');
     label.append(field);nameForm.append(label,consent,save,nameStatus);details.append(nameForm);
     nameForm.onsubmit=async event=>{
      event.preventDefault();
      if(field.value.trim()&&!check.checked){nameStatus.textContent=t('이름표를 달려면 공개에 동의해 주세요.');return;}
      save.disabled=true;
      try{
       await api('me/offering-name',{id:item.installationId,name:field.value,consent:check.checked});
       nameStatus.textContent=t('이름표를 저장했어요.');
       window.dispatchEvent(new Event('sasa:installations'));
      }catch{nameStatus.textContent=t('이름표를 저장하지 못했어요.');}
      finally{save.disabled=false;}
     };
    }

    if(item.shareable){
     const share=document.createElement('a');share.textContent=t('공개 링크 열기');share.href='/shared.html?id='+encodeURIComponent(item.installationId);share.target='_blank';share.rel='noopener';
     const hide=document.createElement('button');hide.textContent=t('공개 중단');hide.onclick=async()=>{try{await api('hide',{id:item.installationId});window.dispatchEvent(new Event('sasa:installations'));await refresh();}catch{status.textContent=t('공개 중단을 완료하지 못했습니다.');}};
     details.append(share,hide);
    }
    li.append(details);return li;
   }
   const rows=new Map<string,{element:HTMLLIElement;snapshot:string}>();
   function updateItems(items:AccountItem[]){
    const ids=new Set(items.map(item=>item.orderId));
    for(const [id,row] of rows)if(!ids.has(id)){row.element.remove();rows.delete(id);}
    for(const [index,item] of items.entries()){
     const previous=rows.get(item.orderId),snapshot=JSON.stringify(item);
     if(previous?.snapshot===snapshot)continue;
     const row=renderItem(item),details=row.querySelector('details')!;
     const wasOpen=previous?.element.querySelector('details')?.open;
     const focused=previous?[...previous.element.querySelectorAll('summary,button,a')].indexOf(document.activeElement as HTMLElement):-1;
     if(previous)previous.element.replaceWith(row);
     else list.insertBefore(row,list.querySelectorAll('li')[index]??null);
     if(wasOpen)details.open=true;
     if(focused>=0)row.querySelectorAll<HTMLElement>('summary,button,a')[focused]?.focus();
     rows.set(item.orderId,{element:row,snapshot});
    }
    status.textContent=(account.username||account.email?(account.username||account.email)+' · ':'')+t('내 아이템')+' '+items.length+(locale==='ko'?'개':'');
   }

   updateItems(data.items);
   async function poll(){
    if(n!==sequence||!dialog.open)return;
    if(!document.hidden){
     try{const next=await api('me/offerings');if(n===sequence&&dialog.open)updateItems(next.items);}
     catch(error){if(n!==sequence)return;if(String(error)==='Error: 401'){await refresh();return;}status.textContent=t('연결 상태를 확인해 주세요.');}
    }
    if(n===sequence&&dialog.open)window.setTimeout(poll,3000);
   }
   window.setTimeout(poll,3000);
   const office=document.createElement('button');office.textContent=t('종무소 접수 안내');office.onclick=()=>{dialog.close();document.querySelector<HTMLButtonElement>('[data-view="officeReception"]')?.click();};list.after(office);office.dataset.accountOffice='';
  }catch(error){
   if(n!==sequence)return;
   if(String(error)==='Error: 401'){
    password.open();
   }
   else status.textContent=t('계정 정보를 불러오지 못했습니다.');
  }
 }
 button.onclick=()=>{if(!dialog.open)dialog.showModal();if(!onLogin)setPurpose();void refresh();};
 dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick=()=>dialog.close();
 window.addEventListener('sasa:reservation-login',event=>{onLogin=(event as CustomEvent<()=>void>).detail;setPurpose('offering');button.click();});
 dialog.onclose=()=>{onLogin=undefined;setPurpose();sequence++;clear();if(!document.activeElement||document.activeElement===document.body)button.focus();};
 logout.onclick=async()=>{clear();try{await api('logout',{});accountChanged('changed');accountChanges?.postMessage('changed');await refresh();}catch{status.textContent=t('로그아웃을 완료하지 못했습니다.');logout.hidden=false;}};
 const verifyLink=()=>{
  const raw=new URLSearchParams(location.hash.slice(1)).get('verify-email');
  if(!raw)return;
  history.replaceState(null,'',location.pathname+location.search);
  sequence++;
  if(!dialog.open)dialog.showModal();
  void password.verify(raw);
 };
 window.addEventListener('hashchange',verifyLink);
 verifyLink();
 return {
  login(resume:()=>void,value:'offering'|'private'='private'){onLogin=resume;setPurpose(value);button.click();},
  dismiss(){if(onLogin&&dialog.open){onLogin=undefined;dialog.close();}}
 };
}
