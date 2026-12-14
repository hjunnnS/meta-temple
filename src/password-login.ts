import {t,translateMarkup} from './locales';

type Mode = 'signin'|'register'|'recover';

export function passwordLogin(dialog: HTMLDialogElement, complete:()=>void) {
 const panel=document.createElement('section');
 panel.className='password-login';
 panel.hidden=true;
 panel.innerHTML=`
  <form>
   <label>아이디<input name="username" required autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="32" pattern="[A-Za-z0-9_]{4,32}"></label>
   <small>영문, 숫자, 밑줄을 조합해 4~32자로 입력하세요. 대소문자는 구분하지 않아요.</small>
   <label hidden>복구 코드<input name="code" autocomplete="off" spellcheck="false" maxlength="48"></label>
   <label><span>비밀번호</span><input type="password" name="password" minlength="10" maxlength="128" required autocomplete="current-password"></label>
   <small>비밀번호는 10~128자로 입력하세요.</small>
   <label hidden>비밀번호 확인<input name="repeat" type="password" autocomplete="new-password" maxlength="128"></label>
   <p role="alert"></p>
   <button type="submit">로그인</button>
   <div><button type="button" data-mode="register">회원가입</button>
   <button type="button" data-mode="recover">비밀번호 찾기</button>
   <button type="button" data-mode="signin">로그인으로 돌아가기</button></div>
  </form>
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
 let mode:Mode='signin', busy=false;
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
  form.hidden=false;
  find('password').value='';
  find('password').autocomplete=mode==='signin'?'current-password':'new-password';
  form.querySelector('span')!.textContent=t(mode==='recover'?'새 비밀번호':'비밀번호');
  for(const field of [find('repeat'),find('code')]){
   field.value='';
   field.required=field.name==='repeat'?mode!=='signin':mode==='recover';
   field.disabled=!field.required;
   field.closest('label')!.hidden=field.disabled;
  }
  for(const button of form.querySelectorAll<HTMLButtonElement>('[data-mode]')){
   button.hidden=mode==='signin'?button.dataset.mode==='signin':button.dataset.mode!=='signin';
  }
  submit.textContent=t({signin:'로그인',register:'가입하기',recover:'비밀번호 재설정'}[mode]);
 }
 for(const button of form.querySelectorAll<HTMLButtonElement>('[data-mode]')){
  button.onclick=()=>select(button.dataset.mode as Mode);
 }
 dialog.addEventListener('cancel',event=>{if(busy||!result.hidden&&!panel.hidden)event.preventDefault();});
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(output.textContent!);copy.textContent=t('복사했어요');}
  catch{copy.textContent=t('코드를 선택해 직접 복사해 주세요.');}
 };
 result.querySelector<HTMLButtonElement>('[data-done]')!.onclick=()=>{reset();complete();};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(busy)return;
  const password=find('password').value;
  if(mode!=='signin'&&password!==find('repeat').value){
   error.textContent=t('비밀번호가 서로 달라요.');return;
  }
  lock(true);
  error.textContent='';
  try{
   const response=await fetch('/api/service/auth/'+mode,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({username:find('username').value,password,code:find('code').value})
   });
   const data=await response.json();
   if(!response.ok){
    error.textContent=t(response.status===429?'잠시 후 다시 시도해 주세요.':response.status===409?'이미 사용 중인 아이디예요.':response.status===400?'아이디와 비밀번호 형식을 확인해 주세요.':mode==='recover'?'아이디와 복구 코드를 확인해 주세요.':'아이디와 비밀번호를 확인해 주세요.');
    return;
   }
   form.reset();
   if(data.recoveryCode){
    output.textContent=data.recoveryCode;
    form.hidden=true;
    result.hidden=false;
    copy.textContent=t('코드 복사');
    copy.focus();
   }else{reset();complete();}
  }catch{error.textContent=t('연결 상태를 확인해 주세요.');}
  finally{lock(false);}
 };
 function reset(){
  form.reset();output.textContent='';result.hidden=true;panel.hidden=true;lock(false);
 }
 return {reset,open(){reset();select('signin');panel.hidden=false;find('username').focus();}};
}
