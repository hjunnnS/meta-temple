import {loginFeedback} from './login-feedback';
import {preferredLocale,selectLocale,t,translateMarkup} from './locales';
import {firebaseLogin} from './firebase-login';

const link=location.href;
const verification=new URLSearchParams(location.hash.slice(1)).get('verify-email');
history.replaceState(null,'',location.pathname);
await selectLocale(preferredLocale());
translateMarkup(document.querySelector('main')!);
const confirm=document.querySelector('button')!,status=document.querySelector('p')!;
const email=document.querySelector('input')!;
const expired=t('링크가 만료되었거나 이미 사용됐습니다. 새 링크를 받아 주세요.');
status.textContent=expired;
async function initialize(){
 confirm.hidden=true;status.textContent=expired;
 try{
 const response=await fetch('/api/service/auth/methods',{cache:'no-store'});
 if(!response.ok)throw Error('Login settings unavailable');
 const config=await response.json();
 if(config.client&&config.methods.includes('email')){
  const login=firebaseLogin(config.client);
  if(login.isLink(link)){
   confirm.textContent=t('로그인 완료');email.value=login.savedEmail();email.hidden=false;confirm.hidden=false;
   status.textContent=t('이메일');email.setAttribute('aria-label',t('이메일'));
   confirm.onclick=async()=>{
    if(!email.reportValidity())return;
    confirm.disabled=true;
    try{
     await login.complete(email.value.trim(),link);
     email.hidden=true;confirm.hidden=true;status.textContent=t('로그인했습니다. 원래 사찰 탭으로 돌아가세요.');
     if(typeof BroadcastChannel==='function'){
      const channel=new BroadcastChannel('sasa-account-changes');channel.postMessage('login');channel.close();
     }
    }catch(error){const message=loginFeedback(error);status.textContent=t(message);confirm.disabled=status.textContent===expired;}
   };
  }
 }
}catch{status.textContent=t('연결 상태를 확인해 주세요.');confirm.hidden=false;confirm.textContent=t('다시 시도해 주세요.');confirm.onclick=initialize;}
}
if(verification){
 status.textContent=t('메일 주소를 확인하려면 이메일 인증 버튼을 눌러 주세요.');
 confirm.textContent=t('이메일 인증');
 confirm.hidden=false;
 confirm.onclick=async()=>{
  confirm.disabled=true;
  try{
   const response=await fetch('/api/service/auth/email-verify',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:verification})
   });
   if(response.ok){
    status.textContent=t('이메일 인증을 마쳤어요. 사찰 탭으로 돌아가 인증 완료 확인을 눌러 주세요.');
    confirm.hidden=true;
   }else{
    status.textContent=response.status===409?expired:t('연결 상태를 확인해 주세요.');
    confirm.disabled=response.status===409;
   }
  }catch{status.textContent=t('연결 상태를 확인해 주세요.');confirm.disabled=false;}
 };
}else await initialize();
