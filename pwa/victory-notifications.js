import { tr } from "../i18n.js";

const key="upa-victory-alerts";
export const canNotifyVictory=()=>Boolean(globalThis.Notification&&globalThis.navigator?.serviceWorker);
export function victoryNotificationsEnabled(){
  try{return canNotifyVictory()&&Notification.permission==="granted"&&localStorage.getItem(key)==="yes";}
  catch{return false;}
}
export async function showVictoryNotification(test=false){
  if(!victoryNotificationsEnabled())return false;
  try{
    const registration=await navigator.serviceWorker.getRegistration();
    if(!registration?.active)return false;
    await registration.showNotification(tr(test?"notify.testTitle":"notify.win"),{
      body:tr(test?"notify.testBody":"notify.body"),
      icon:new URL("assets/icons/icon-192.png",document.baseURI).href,
      tag:test?"upa-victory-test":"upa-victory",
      data:{kind:test?"upa-victory-test":"upa-victory"}
    });
    return true;
  }catch{return false;}
}

export function bindVictoryNotifications(root){
  const toggle=root.querySelector("[data-victory-notify]");
  if(!toggle)return;
  const test=root.querySelector("[data-victory-notify-test]");
  const status=root.querySelector("[data-victory-notify-status]");
  const show=key=>{status.textContent=key?tr(key):"";};
  toggle.onchange=async()=>{
    toggle.disabled=true;
    const requested=toggle.checked;
    try{
      const granted=requested&&(Notification.permission==="granted"||await Notification.requestPermission()==="granted");
      localStorage.setItem(key,granted?"yes":"no");
      show(granted?"notify.enabled":requested?"notify.denied":"");
    }catch{show("notify.denied");}
    finally{
      toggle.checked=victoryNotificationsEnabled();
      test.hidden=!toggle.checked;
      toggle.disabled=false;
    }
  };
  test.onclick=async()=>{
    test.disabled=true;
    show(await showVictoryNotification(true)?"notify.testSent":"notify.unavailable");
    test.disabled=false;
  };
}
