import {locale,t} from './locales';

type ChargePackage={id:string;revision:number;amountKrw:number;units:number;trialCandidate:boolean};
type Wallet={balance:number;entries:{kind:string;delta:number;createdAt:string}[]};

export class WalletError extends Error {
 constructor(readonly status:number){super(t('연결 상태를 확인해 주세요.'));}
}

async function request<T>(path:string,body?:object):Promise<T>{
 const response=await fetch('/api/service/yeonhwa/'+path,body
  ?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}
  :{cache:'no-store'});
 if(!response.ok)throw new WalletError(response.status);
 return response.json();
}

export const yeonhwaAmount=(units:number)=>units.toLocaleString(locale)+' '+t('연화');
export const readYeonhwa=()=>request<Wallet>('wallet');

export async function showTrialCharge(parent:HTMLElement,onCharged:()=>Promise<void>,offering?:{units:number;balance:number}){
 const {packages}=await request<{packages:ChargePackage[]}>('packages');
 if(!parent.isConnected)return;

 const section=document.createElement('section');
 section.className='yeonhwa-charge';
 const picker=document.createElement('select');
 picker.setAttribute('aria-label',t('시험 충전 상품'));
 const result=document.createElement('p');
 result.setAttribute('role','status');
 const charge=document.createElement('button');
 charge.type='button';
 charge.textContent=t('시험 충전하기');
 for(const pack of packages){
  const price=new Intl.NumberFormat(locale,{style:'currency',currency:'KRW'}).format(pack.amountKrw);
  picker.add(new Option(price+' · '+yeonhwaAmount(pack.units)+(pack.trialCandidate?' · '+t('추가 후보'):''),pack.id));
 }
 const message=document.createElement('p');
 message.textContent=t('시험 충전 · 실제 청구 없음');
 const estimate=document.createElement('p');estimate.className='yeonhwa-estimate';estimate.setAttribute('aria-live','polite');
 let balance=offering?.balance??0;
 if(offering){
  const recommended=packages.find(pack=>pack.units+balance>=offering.units);
  if(recommended)picker.value=recommended.id;
 }
 function estimateBalance(){
  const pack=packages.find(item=>item.id===picker.value);
  if(!offering||!pack)return;
  const next=balance+pack.units-offering.units;
  estimate.textContent=t('이번 봉헌')+' '+yeonhwaAmount(offering.units)+' · '+
   (next>=0?t('봉헌 후 예상 잔액')+' '+yeonhwaAmount(next):t('충전 후에도 부족한 연화')+' '+yeonhwaAmount(-next));
 }
 picker.addEventListener('change',estimateBalance);estimateBalance();
 section.append(message,picker);
 if(offering)section.append(estimate);
 section.append(charge,result);
 parent.append(section);

 let pending:{requestId:string;packageId:string;revision:number}|undefined;
 charge.onclick=async()=>{
  const selected=packages.find(pack=>pack.id===picker.value);
  if(!selected||charge.disabled)return;
  pending??={requestId:crypto.randomUUID(),packageId:selected.id,revision:selected.revision};
  charge.disabled=true;
  picker.disabled=true;
  try{
   const wallet=await request<{balance:number}>('test-charge',pending);
   pending=undefined;
   balance=wallet.balance;estimateBalance();
   result.textContent=t('충전 완료')+' · '+yeonhwaAmount(wallet.balance);
   try{await onCharged();}catch{result.textContent+=' · '+t('화면을 다시 확인해 주세요.');}
  }catch(error){
   result.textContent=(error as Error).message;
   if(error instanceof WalletError&&error.status<500)pending=undefined;
  }finally{
   charge.disabled=false;
   picker.disabled=!!pending;
  }
 };
}

export async function showAccountWallet(parent:HTMLElement){
 const title=document.createElement('h3');
 const history=document.createElement('ul');
 const refresh=async()=>{
  const wallet=await readYeonhwa();
  title.textContent=t('보유 연화')+' · '+yeonhwaAmount(wallet.balance);
  history.replaceChildren(...wallet.entries.map(entry=>{
   const row=document.createElement('li');
   row.textContent=(entry.delta>0?'+':'−')+yeonhwaAmount(Math.abs(entry.delta))+' · '+
    t(entry.kind==='test_charge'?'시험 충전':'봉헌')+' · '+new Date(entry.createdAt).toLocaleString(locale);
   return row;
  }));
 };
 try{await refresh();}
 catch(error){if(error instanceof WalletError&&[401,404].includes(error.status))return;throw error;}
 if(!parent.isConnected)return;
 parent.append(title,history);
 await showTrialCharge(parent,refresh);
}
