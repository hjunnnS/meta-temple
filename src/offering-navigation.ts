/** Keep one same-page history entry while the reception drawer is open. */
export function offeringNavigation(drawer:HTMLElement,back:()=>void){
 const key='sasaOffering';
 let serial=crypto.randomUUID();
 let draining=false;
 function active(){return history.state?.[key]===serial;}
 function push(){
  if(!drawer.hidden&&!active()&&!draining)history.pushState({...history.state,[key]:serial},'');
 }
 function sync(){
  if(!drawer.hidden){push();return;}
  if(active()&&!draining){draining=true;history.back();}
 }
 window.addEventListener('popstate',()=>{
  if(draining){draining=false;serial=crypto.randomUUID();push();return;}
  if(drawer.hidden||active())return;
  back();
  // The browser already consumed the guard. Add it back only while the drawer remains open.
  push();
 });
 return sync;
}
