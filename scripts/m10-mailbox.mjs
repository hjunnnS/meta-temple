import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verificationUrl(email,previousToken){
 const root=process.env.SASA_TEST_MAIL??'.m3-local/qa-yeonhwa/mail';
 for(const f of await readdir(root)){
  if(!f.endsWith('.txt'))continue;
  const [to,url]=(await readFile(join(root,f),'utf8')).split('\n');
  if(to===email&&url?.includes('#verify-email=')){
   const parsed=new URL(url);
   if(verificationToken(parsed)!==previousToken)return parsed;
  }
 }
 throw Error('No verification mail for the test account');
}
export const verificationToken=url=>new URLSearchParams(url.hash.slice(1)).get('verify-email');

export async function registerAndVerify(page,login,email,password){
 await login.locator('[data-mode=register]').click();
 await login.locator('[name=email]').fill(email);
 await login.locator('[name=password]').fill(password);
 await login.locator('[name=repeat]').fill(password);
 await login.locator('[type=submit]').click();
 await login.locator('[data-done]').click();
 const url=await verificationUrl(email);
 const response=await page.request.post(new URL('/api/service/auth/email-verify',url).href,{
  headers:{origin:url.origin},data:{token:verificationToken(url)}
 });
 if(!response.ok())throw Error('Verification failed with HTTP '+response.status());
 await login.locator('[data-email-confirm]').click();
}
