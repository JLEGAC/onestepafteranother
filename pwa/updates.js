import { tr } from "../i18n.js";
export function initUpdates({hasDraft,flush,enabled=()=>true,onStatus=()=>{}}) {
  if(!('serviceWorker' in navigator))return {status:tr("pwa.updates.unavailable"),check:async()=>{}};
  let status='', checking;
  const report=message=>{status=message;onStatus(message);};
  const release=import.meta.url.match(/\/releases\/([^/]+)\//)?.[1] || 'development';
  const announce=()=>navigator.serviceWorker.controller?.postMessage({type:'RELEASE_READY',release});
  navigator.serviceWorker.ready.then(announce);
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='WHAT_RELEASE')announce();});
  let registration, dismissed=false, applying=false, reloaded=false, lastCheck=0;
  const banner=document.createElement('aside'); banner.className='update-banner'; banner.hidden=true; banner.setAttribute('aria-label',tr("updates.mise_a_jour_de_l_application"));
  banner.innerHTML=`<span role="status">${tr("updates.une_mise_a_jour_est_disponible")}</span><button class="button button-primary button-small" data-update>${tr("updates.mettre_a_jour")}</button><button class="text-button" data-later>${tr("updates.plus_tard")}</button>`;
  document.body.append(banner);
  const show=()=>{if(registration?.waiting){report(tr("updates.une_mise_a_jour_est_disponible_tu_peux_l_installer_avec"));if(!dismissed)banner.hidden=false;}};
  const watch=worker=>{worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)show();});};
  banner.querySelector('[data-later]').onclick=()=>{dismissed=true;banner.hidden=true;};
  banner.querySelector('[data-update]').onclick=async()=>{
    if(applying||!registration?.waiting)return;
    if(hasDraft()&&!confirm(tr("updates.une_saisie_n_est_pas_enregistree_la_mise_a_jour_la_ferm")))return;
    applying=true; banner.querySelector('[data-update]').disabled=true;
    try {
      await flush();
      const worker=registration.waiting;
      const answer=await new Promise((resolve,reject)=>{
        const channel=new MessageChannel(); const timeout=setTimeout(()=>reject(new Error(tr("updates.la_mise_a_jour_n_a_pas_repondu_reessaie"))),12000);
        channel.port1.onmessage=e=>{clearTimeout(timeout);channel.port1.close();resolve(e.data);};
        worker.postMessage({type:'ACTIVATE_UPDATE'},[channel.port2]);
      });
      if(!answer.ok) throw new Error(tr("updates.ferme_les_autres_fenetres_ou_onglets_de_pas_a_pas_puis"));
    }catch(err){applying=false;banner.querySelector('[data-update]').disabled=false;alert(err.message);}
  };
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    announce();
    if(applying&&!reloaded){reloaded=true;location.reload();}
  });
  async function check(manual=false){
    if(!manual&&!enabled())return;
    if(checking)return checking;
    if(!manual&&Date.now()-lastCheck<60000)return;
    if(navigator.onLine===false){report(tr("updates.hors_ligne_reconnecte_toi_pour_verifier_les_mises_a_jou"));return;}
    checking=(async()=>{
      if(manual)report(tr("updates.verification_en_cours"));
      try {
        await registered;
        if(!registration)throw new Error(tr("updates.enregistrement_indisponible"));
        lastCheck=Date.now();if(manual)dismissed=false;
        await registration.update();
        const worker=registration.installing;
        if(worker)await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>finish(new Error(tr("updates.installation_toujours_en_cours"))),30000);
          const listener=()=>{if(['installed','activated'].includes(worker.state))finish();else if(worker.state==='redundant')finish(new Error(tr("updates.telechargement_interrompu")));};
          function finish(error){clearTimeout(timeout);worker.removeEventListener('statechange',listener);error?reject(error):resolve();}
          worker.addEventListener('statechange',listener);listener();
        });
        if(registration.waiting)show();else if(manual)report(tr("updates.ton_application_est_a_jour"));
      }catch{report(navigator.onLine===false?tr("updates.hors_ligne_la_verification_n_a_pas_pu_aboutir"):tr("updates.verification_impossible_pour_le_moment_reessaie_dans_qu"));}
    })();
    try{await checking;}finally{checking=null;}
  }
  const registered=navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    registration=reg;watch(reg.installing);reg.addEventListener('updatefound',()=>watch(reg.installing));show();
  }).catch(()=>{report(tr("updates.verification_impossible_le_service_de_mise_a_jour_n_est"));});
  registered.then(()=>check());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  window.addEventListener('pageshow',()=>check());window.addEventListener('online',()=>check());
  return {check,get status(){return status;}};
}
