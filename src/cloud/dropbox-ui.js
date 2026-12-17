import { tr, formatLocale } from "../i18n.js";
import { mergeSnapshots,checkRestore } from "./restore.js";
import { baseRevision, currentRevision, acceptRevision, safetyCopy } from "./dropbox.js";
import { exportObject, validateImport } from '../data.js';
import { cloudConfig } from './config.js';
import { connectDropbox, disconnectDropbox, dropboxConnected, dropboxMode, finishDropboxOAuth, listDropboxSnapshots, readDropboxSnapshot, saveDropboxSnapshot, setCloudMode } from './dropbox.js';

import {readRecord,scope,acknowledge} from '../local-store.js';
import {equal,mergeStates} from './model.js';
import {revisionKey} from './dropbox.js';
const LAST='upa-dropbox-last-success';
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=s=>s?new Date(s).toLocaleString(formatLocale):tr("dropbox_ui.jamais");
const counts=data=>({[tr("layout.goals")]:data.goals?.length||0,[tr("backup.count.identities")]:data.stones?.length||0,[tr("backup.count.pillars")]:data.pillars?.length||0,[tr("backup.count.steps")]:data.steps?.length||0,[tr("backup.count.actions")]:data.actions?.length||0,[tr("backup.count.habits")]:data.habits?.length||0});
const summary=data=>Object.entries(counts(data)).map(([k,v])=>`${v} ${k}`).join(' · ');

export async function initDropboxUI(hooks) {
  let error=''; let timer; let queue=Promise.resolve();let restoring=false;const serial=fn=>{const job=queue.then(fn);queue=job.catch(()=>{});return job;}; let last=localStorage.getItem(LAST)||'';
  try { if(await finishDropboxOAuth()) { hooks.onConnected?.(); error=tr("dropbox_ui.dropbox_est_connecte_choisis_le_comme_service_cloud_pou"); } } catch(e) { error=e.message; }
  if(dropboxConnected())baseRevision();
  let status='pending',running=false;
  const account=revisionKey();
  function draw(){
    const chip=document.querySelector('[data-sync]');
    if(chip){
      chip.hidden=!dropboxMode();
      chip.textContent='☁ '+tr('sync.'+(!dropboxConnected()?'connect':navigator.onLine===false?'offline':status));
      chip.title=[date(last),error].filter(Boolean).join(' · ');
      chip.onclick=()=>{
        if(status==='conflict'||!dropboxConnected()){location.hash='settings';return;}
        if(confirm([chip.title,tr('sync.ask')].join('\n')))request();
      };
    }
    const mode=document.querySelector('#provider-settings');
    const privacyOpen=mode?.querySelector('.dropbox-privacy')?.open;
    if(mode) mode.innerHTML=`<div class="section-heading"><div><div class="eyebrow">${tr("dropbox_ui.stockage_cloud")}</div><h2>${tr("dropbox_ui.choisir_un_service")}</h2></div></div><div class="cloud-buttons"><button class="button ${!dropboxMode()?'button-primary':'button-outline'}" data-provider="local">${tr('storage.device')}</button><button class="button ${dropboxMode()?'button-primary':'button-outline'}" data-provider="dropbox">${tr("dropbox_ui.dropbox")}</button>${!dropboxConnected()&&cloudConfig.dropboxAppKey?`<button class="button button-outline" data-connect-dropbox>${tr("dropbox_ui.connecter_dropbox")}</button>`:''}</div><p class="form-hint">${tr("dropbox_ui.changer_de_service_transfere_une_copie_de_tes_donnees_a")}</p><details class="dropbox-privacy" ${privacyOpen?'open':''}><summary>${tr("dropbox_ui.que_voit_le_developpeur_si_tu_choisis_dropbox")}</summary><p>${tr("dropbox_ui.ton_navigateur_envoie_les_sauvegardes_directement_dans")}</p><p>${tr("dropbox_ui.tu_peux_retirer_l_acces_dans_les")} <a href="https://help.dropbox.com/integrations/third-party-apps">${tr("dropbox_ui.parametres_des_applications_connectees_de_dropbox")}</a>${tr("dropbox_ui.les_sauvegardes_deja_presentes_restent_dans_ton_dossier")}</p></details>`;
    const host=document.querySelector('#dropbox-account'); if(!host)return;
    host.hidden=!dropboxMode(); if(!dropboxMode()){if(error&&mode){const note=document.createElement('p');note.setAttribute('role','status');note.textContent=error;mode.append(note);}return;}
    host.innerHTML=`<h2>${tr("dropbox_ui.dropbox")}</h2><p role="status">${dropboxConnected()?tr("dropbox_ui.connecte_a_dropbox"):tr("dropbox_ui.non_connecte")}</p>${cloudConfig.dropboxAppKey?'':`<p class="form-hint">${tr("dropbox_ui.configure_d_abord_l_identifiant_public_de_l_application")} <code>src/cloud/config.js</code>.</p>`}${error?`<p role="alert">${esc(error)}</p>`:''}<p>${tr("dropbox_ui.derniere_sauvegarde_reussie_1", date(last))}</p><div class="cloud-buttons">${dropboxConnected()?`<button class="button button-primary" data-db="save">${tr('sync.now')}</button><button class="button button-outline" data-db="restore">${tr("dropbox_ui.restaurer_depuis_dropbox")}</button><button class="button button-outline" data-db="disconnect">${tr("dropbox_ui.deconnecter_dropbox")}</button>`:`<button class="button button-primary" data-db="connect" ${cloudConfig.dropboxAppKey?'':'disabled'}>${tr("dropbox_ui.connecter_dropbox")}</button>`}</div><p class="form-hint">${tr("dropbox_ui.les_sauvegardes_contiennent_ton_espace_complet_y_compri")}</p>`;
    host.querySelectorAll('[data-db]').forEach(b=>b.onclick=async()=>{
      b.disabled=true; error=''; draw();
      try { if(b.dataset.db==='connect') await connectDropbox();
        if(b.dataset.db==='save')return request();
        if(b.dataset.db==='restore'&&!restoring){restoring=true;clearTimeout(timer);try{await serial(restore);}finally{restoring=false;}}
        if(b.dataset.db==='disconnect'&&confirm(tr("dropbox_ui.deconnecter_dropbox_les_donnees_deja_enregistrees_dans")))disconnectDropbox();
      } catch(e){error=`${tr("dropbox_ui.echec_dropbox_1", e.message)}`;}
      draw();
    });
    async function restore(){
      await hooks.flush();
      const head=await currentRevision();
      const entries=await listDropboxSnapshots(); if(!entries.length)throw new Error(tr("dropbox_ui.aucune_sauvegarde_trouvee"));
      const selected=prompt(`${tr("dropbox_ui.versions_dropbox")}
`+entries.map((x,i)=>(i+1)+'. '+x.name).join('\n')+`
${tr("dropbox_ui.numero_a_previsualiser")}`,'1');
      if(selected===null)return;const entry=entries[Number(selected)-1];if(!entry)throw Error(tr("dropbox_ui.version_inconnue"));
      const parsed=await readDropboxSnapshot('rev:'+entry.rev), remote=checkRestore(validateImport(parsed));
      const local=structuredClone(hooks.getState()), merge=mergeSnapshots(local,remote);
      const mode=prompt(`${tr("dropbox_ui.sur_cet_appareil")} `+summary(local)+`
${tr("dropbox_ui.sauvegarde_du")} `+date(parsed.exportedAt)+' : '+summary(remote)+`
${tr("dropbox_ui.apres_fusion")} `+summary(merge.data)+`

${tr("dropbox_ui.1_fusionner_les_deux_versions_2_remplacer_entierement_l")}`,'1');
      if(mode===null)return;if(!['1','2'].includes(mode))throw Error(tr("dropbox_ui.choix_inconnu"));
      let result=mode==='1'?merge.data:remote;
      if(mode==='1'&&merge.conflicts.length){const side=prompt(`${tr("dropbox_ui.valeurs_differentes")} `+merge.conflicts.slice(0,12).join(', ')+'.\nPour ces différences, garder : 1 = appareil, 2 = sauvegarde','1');if(side===null)return;if(!['1','2'].includes(side))throw Error(tr("dropbox_ui.choix_inconnu"));if(side==='2')result=mergeSnapshots(local,remote,'remote').data;}
      if(!confirm((mode==='1'?tr("dropbox_ui.fusionner"):tr("dropbox_ui.remplacer"))+` ${tr("dropbox_ui.apres_une_copie_de_securite_locale_et_dropbox_resultat")} `+summary(result)))return;
      checkRestore(result);
      await hooks.backup();await safetyCopy(local);
      if(head){const previous=entry.rev===head?parsed:await readDropboxSnapshot("rev:"+head);if(JSON.stringify(previous.data)!==JSON.stringify(local)&&JSON.stringify(previous.data)!==JSON.stringify(result))await safetyCopy(previous.data);}
      if(await currentRevision()!==head||JSON.stringify(local)!==JSON.stringify(hooks.getState()))throw Error(tr("dropbox_ui.les_donnees_ont_change_pendant_la_previsualisation_reco"));
      await hooks.replace(result);await hooks.flush();acceptRevision(head);
      await push(structuredClone(hooks.getState()),head);
    }
  }
  document.addEventListener('click',async e=>{
    if(e.target.closest('[data-connect-dropbox]')){try{await connectDropbox();}catch(err){error=err.message;draw();}return;}
    const b=e.target.closest('[data-provider]');if(!b||restoring)return;
    const target=b.dataset.provider;if((target==='dropbox')===dropboxMode())return;
    try {
      await hooks.flush();const current=hooks.getState();
      if(!confirm(`${tr("dropbox_ui.apercu_du_transfert_1_2", summary(current), target==='dropbox'?tr("dropbox_ui.copier_ces_donnees_vers_dropbox_puis_activer_dropbox"):tr('storage.stayLocal'))}`))return;
      if(target==='dropbox'){
        if(!dropboxConnected())throw new Error(tr("dropbox_ui.connecte_d_abord_dropbox"));
        try{await serial(()=>push(structuredClone(current),baseRevision()));}catch(ex){if(ex.code!=='DROPBOX_REV_CONFLICT'||!confirm(tr("dropbox_ui.dropbox_contient_deja_une_sauvegarde_activer_dropbox_sa")))throw ex;}
        localStorage.setItem(LAST,last);
      }
      setCloudMode(target);location.reload();
    }catch(err){error=err.message;draw();}
  });

  function guard(){
    if(account!==revisionKey()||!dropboxConnected()||!dropboxMode())throw Error(tr('sync.connect'));
  }
  function conflict(){throw Object.assign(Error(tr('sync.resolve')),{code:'DROPBOX_REV_CONFLICT'});}
  async function remember(data,rev){
    const row=await readRecord();
    await acknowledge(scope(),{state:data,localRev:equal(row?.state,data)?row.localRev:-1},rev);
    acceptRevision(rev);
    last=new Date().toISOString();localStorage.setItem(LAST,last);
    status=equal(data,hooks.getState())?'ok':'pending';error='';
  }
  async function push(data,rev){
    checkRestore(validateImport(exportObject(data)));
    await saveDropboxSnapshot(data,rev);
    await remember(data,baseRevision());
  }
  async function sync(){
    guard();await hooks.flush();
    const local=structuredClone(hooks.getState()),base=baseRevision(),row=await readRecord();
    if(row?.state&&!equal(row.state,local)&&!equal(validateImport(exportObject(row.state)),local))return conflict();
    if((localStorage.getItem(account)||null)!==base)return conflict();
    const head=await currentRevision();
    guard();
    if(head===base){
      if(head&&row?.revision===head&&equal(row.base,local))return remember(local,head);
      return push(local,head);
    }
    if(!head)return conflict();
    const read=async rev=>checkRestore(validateImport(await readDropboxSnapshot('rev:'+rev)));
    const remote=await read(head);
    if(equal(remote,local))return remember(local,head);
    if(!base)return conflict();
    let ancestor=row?.revision===base?row.base:null;
    if(!ancestor)try{ancestor=await read(base);}catch{return conflict();}
    const {state:next}=mergeStates(ancestor,local,remote);
    if(!next)return conflict();
    checkRestore(validateImport(exportObject(next)));
    const outgoing=structuredClone(next);
    if(!equal(next,local)){
      if(hooks.busy()){status='pending';schedule(5000);return;}
      await hooks.backup();
      guard();
      if(await currentRevision()!==head||hooks.busy()||!equal(local,hooks.getState())){schedule(2500);return;}
      guard();await hooks.replace(next);
    }
    guard();
    if(equal(outgoing,remote))await remember(remote,head);
    else await push(outgoing,head);
  }
  function request(){
    if(running||restoring||!dropboxMode()||!dropboxConnected()||navigator.onLine===false){draw();return;}
    running=true;status='running';draw();
    return serial(sync).catch(e=>{
      status=e.code==='DROPBOX_REV_CONFLICT'?'conflict':'error';error=e.message;
    }).finally(()=>{running=false;draw();});
  }
  function schedule(ms){
    clearTimeout(timer);
    timer=setTimeout(()=>running?schedule(1000):request(),ms);
  }
  window.addEventListener('upa:saved',()=>{
    if(restoring||!dropboxMode())return;
    if(!running){status='pending';draw();}
    schedule(1800);
  });
  window.addEventListener('storage',e=>{if(e.key===LAST){last=e.newValue||'';draw();}});
  window.addEventListener('online',request);
  window.addEventListener('offline',draw);
  window.addEventListener('focus',()=>schedule(500));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(300);else if(status==='pending')request();});
  draw();const ready=request();return {draw,ready,request,get error(){return error;}};
}
