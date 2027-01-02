import {currentReader} from './reader-host-v2525.mjs';
function selector(){try{const w=document.querySelector('#app')?.contentWindow;return w&&w.location.origin===location.origin?w:null;}catch{return null;}}
// Un seul destinataire par pression. Ne jamais déléguer au WebView
// pendant le remplacement du sélecteur ou le chargement du lecteur.
export function back(){
 try{
  const reader=currentReader();
  if(reader){reader.requestBack();return true;}
  const s=selector();
  if(typeof s?.cdqHandleAndroidBackV2602==='function')s.cdqHandleAndroidBackV2602();
  else s?.cdqWorkspaceV2638?.back?.();
 }catch{}
 return true;
}
window.cdqHandleAndroidBackV2602=back;
