import {t,translateMarkup} from './locales';

type Mode = 'signin'|'register'|'recover'|'link';

export function passwordLogin(dialog: HTMLDialogElement, complete:()=>void) {
 const panel=document.createElement('section');
 panel.className='password-login';
 panel.hidden=true;
 panel.innerHTML=`
  <form>
   <label>이메일<input type="email" name="email" required autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254"></label>
   <label hidden>기존 아이디<input name="username" autocomplete="off" maxlength="32"></label>
   <label hidden>복구 코드<input name="code" autocomplete="off" spellcheck="false" maxlength="48"></label>
   <label><span>비밀번호</span><input type="password" name="password" minlength="10" maxlength="128" required autocomplete="current-password"></label>
   <small>비밀번호는 10~128자로 입력하세요.</small>
   <label hidden>비밀번호 확인<input name="repeat" type="password" autocomplete="new-password" maxlength="128"></label>
   <p role="alert"></p>
   <button type="submit">로그인</button>
   <div><button type="button" data-mode="register">회원가입</button>
   <button type="button" data-mode="recover">비밀번호 찾기</button>
   <button type="button" data-mode="link">기존 아이디에 이메일 연결</button>
   <button type="button" data-mode="signin">로그인으로 돌아가기</button></div>
  </form>
  <div hidden data-email-pending>
   <h3>이메일 인증</h3>
   <p>받은 메일에서 인증 링크를 열어 주세요. 시험 환경에서는 지정된 검수 우편함으로 발송됩니다.</p>
   <button type="button" data-email-confirm>인증 완료 확인</button>
   <button type="button" data-email-resend>인증 메일 다시 보내기</button>
   <button type="button" data-email-back>로그인으로 돌아가기</button>
   <p role="status"></p>
  </div>
  <div hidden data-recovery>
   <h3>복구 코드를 보관해 주세요</h3>
   <p>지금 한 번만 표시돼요. 비밀번호를 잊었을 때 아이디와 함께 필요해요. 다른 사람에게 공유하지 마세요.</p>
   <code></code>
   <button type="button" data-copy>코드 복사</button>
   <button type="button" data-done>저장했어요 · 계속하기</button>
  </div>`;
 translateMarkup(panel);
 dialog.querySelector('ul')!.before(panel);
 const form=panel.querySelector('form')!;
 const find=(key:string)=>form.elements.namedItem(key) as HTMLInputElement;
 const error=form.querySelector('p')!;
 const submit=form.querySelector('button')!;
 const result=panel.querySelector<HTMLElement>('[data-recovery]')!;
 const output=result.querySelector('code')!;
 const copy=result.querySelector<HTMLButtonElement>('[data-copy]')!;
 const pending=panel.querySelector<HTMLElement>('[data-email-pending]')!;
 const pendingStatus=pending.querySelector('[role=status]')!;
 const pendingButton=(key:string)=>pending.querySelector<HTMLButtonElement>('[data-email-'+key+']')!;
 let mode:Mode='signin', busy=false, awaitingEmail=false;
 function waitForEmail(message=''){
  form.hidden=true;result.hidden=true;pending.hidden=false;pendingStatus.textContent=message;lock(false);
 }
 async function emailRequest(action:string,body:object){
  const response=await fetch('/api/service/auth/email-'+action,{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  return {response,data:await response.json()};
 }
 async function checkVerification(){
  const me=await fetch('/api/service/me',{cache:'no-store'});
  if(me.ok){reset();complete();return true;}
  return false;
 }
 pendingButton('confirm').onclick=async()=>{
  try{if(!await checkVerification())pendingStatus.textContent=t('인증 링크를 열고 다시 확인해 주세요.');}
  catch{pendingStatus.textContent=t('연결 상태를 확인해 주세요.');}
 };
 pendingButton('resend').onclick=async()=>{
  const button=pendingButton('resend');button.disabled=true;
  try{
   const {response}=await emailRequest('resend',{});
   pendingStatus.textContent=t(response.ok?'인증 메일을 보냈어요.':response.status===429?'잠시 후 다시 시도해 주세요.':'다시 로그인하여 인증을 요청해 주세요.');
  }catch{pendingStatus.textContent=t('연결 상태를 확인해 주세요.');}
  finally{button.disabled=false;}
 };
 pendingButton('back').onclick=()=>select('signin');
 const close=dialog.querySelector<HTMLButtonElement>('[data-close]')!;
 function lock(value:boolean){
  busy=value;
  close.disabled=value||!result.hidden;
  const back=dialog.querySelector<HTMLButtonElement>('.service-back');
  if(back)back.disabled=close.disabled;
  for(const button of form.querySelectorAll('button'))button.disabled=value;
 }
 function select(next:Mode){
  mode=next;
  error.textContent='';
  result.hidden=true;
  pending.hidden=true;
  awaitingEmail=false;
  form.hidden=false;
  const oldId=find('username');oldId.required=mode==='link';oldId.disabled=mode!=='link';oldId.closest('label')!.hidden=oldId.disabled;
  find('password').value='';
  find('password').autocomplete=mode==='signin'?'current-password':'new-password';
  form.querySelector('span')!.textContent=t(mode==='recover'?'새 비밀번호':'비밀번호');
  for(const field of [find('repeat'),find('code')]){
   field.value='';
   field.required=field.name==='repeat'?mode==='register'||mode==='recover':mode==='recover';
   field.disabled=!field.required;
   field.closest('label')!.hidden=field.disabled;
  }
  for(const button of form.querySelectorAll<HTMLButtonElement>('[data-mode]')){
   button.hidden=mode==='signin'?button.dataset.mode==='signin':button.dataset.mode!=='signin';
  }
  submit.textContent=t({signin:'로그인',register:'가입하기',recover:'비밀번호 재설정',link:'인증 메일 보내기'}[mode]);
 }
 for(const button of form.querySelectorAll<HTMLButtonElement>('[data-mode]')){
  button.onclick=()=>select(button.dataset.mode as Mode);
 }
 dialog.addEventListener('cancel',event=>{if(busy||!result.hidden&&!panel.hidden)event.preventDefault();});
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(output.textContent!);copy.textContent=t('복사했어요');}
  catch{copy.textContent=t('코드를 선택해 직접 복사해 주세요.');}
 };
 result.querySelector<HTMLButtonElement>('[data-done]')!.onclick=()=>{output.textContent='';if(awaitingEmail)waitForEmail(t('인증 메일을 확인해 주세요.'));else{reset();complete();}};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(busy)return;
  const password=find('password').value;
  if((mode==='register'||mode==='recover')&&password!==find('repeat').value){
   error.textContent=t('비밀번호가 서로 달라요.');return;
  }
  lock(true);
  error.textContent='';
  try{
   const {response,data}=await emailRequest(mode,{email:find('email').value,username:find('username').value,password,code:find('code').value});
   if(!response.ok){
    error.textContent=t(response.status===429?'잠시 후 다시 시도해 주세요.':response.status===409?'이미 사용 중인 이메일이에요.':response.status===400?'이메일과 비밀번호 형식을 확인해 주세요.':response.status===503?'인증 메일을 보낼 수 없어요.':mode==='recover'?'이메일과 복구 코드를 확인해 주세요.':'계정 정보와 비밀번호를 확인해 주세요.');
    return;
   }
   awaitingEmail=!!data.verificationRequired;
   form.reset();
   if(data.recoveryCode){
    output.textContent=data.recoveryCode;
    form.hidden=true;
    result.hidden=false;
    copy.textContent=t('코드 복사');
    copy.focus();
   }else if(awaitingEmail)waitForEmail(t(data.sent?'인증 메일을 보냈어요.':'인증 메일을 확인하거나 다시 보내 주세요.'));
   else{reset();complete();}
  }catch{error.textContent=t('연결 상태를 확인해 주세요.');}
  finally{lock(false);}
 };
 function reset(){
  form.reset();output.textContent='';result.hidden=true;pending.hidden=true;awaitingEmail=false;panel.hidden=true;lock(false);
 }
 return {
  reset,
  open(){reset();select('signin');panel.hidden=false;find('email').focus();},
  async verify(raw:string){
   reset();panel.hidden=false;waitForEmail(t('인증을 확인 중이에요.'));
   try{
    const {response}=await emailRequest('verify',{token:raw});
    if(await checkVerification())return;
    pendingStatus.textContent=t(response.ok?'이메일 인증을 마쳤어요. 로그인해 주세요.':'인증 링크가 만료됐거나 이미 사용됐어요.');
   }catch{pendingStatus.textContent=t('연결 상태를 확인해 주세요.');}
  }
 };
}
