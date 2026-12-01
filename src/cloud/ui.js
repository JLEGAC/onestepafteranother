import { tr, formatLocale } from "../i18n.js";
import { makeClient } from './client.js';
import { createSyncEngine } from './engine.js';
import { exportObject } from '../data.js';
import { listBackups, scope, readRecord } from '../local-store.js';
import { dropboxMode } from './dropbox.js';
const labels={disabled:tr("ui.sauvegarde_sur_cet_appareil"),guest:tr("ui.mode_local"),connecting:tr("ui.connexion"),pending:tr("ui.changements_en_attente"),syncing:tr("ui.synchronisation"),synced:tr("ui.synchronise"),offline:tr("ui.hors_connexion"),error:tr("ui.synchronisation_a_reessayer"),choice:tr("ui.choix_necessaire"),waiting:tr("ui.donnees_disponibles_apres_ta_saisie"),reauth:tr("ui.connexion_a_renouveler"),removed:tr("ui.compte_cloud_indisponible")};
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function download(state,name='sauvegarde') {
  const url=URL.createObjectURL(new Blob([JSON.stringify(exportObject(state),null,2)],{type:'application/json'}));
  const a=document.createElement('a'); a.href=url; a.download=`pas-a-pas-${name}-${Date.now()}.json`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function initCloud(hooks) {
  let client;
  try { client=dropboxMode()?null:makeClient(); } catch(err) { console.error(err.message); }
  let engine;
  function draw(status=engine?.status) {
    if (!status) return;
    let indicator=document.querySelector('#cloud-indicator');
    if(!indicator) { indicator=document.createElement('button'); indicator.id='cloud-indicator'; indicator.className='cloud-indicator'; indicator.type='button'; document.body.append(indicator); indicator.onclick=()=>hooks.openProfile(); }
    indicator.textContent=labels[status.kind] || tr("ui.sauvegarde_locale"); indicator.dataset.kind=status.kind;
    indicator.title=status.pending?tr("ui.des_changements_restent_a_envoyer"):tr("ui.ouvrir_mon_compte");
    const host=document.querySelector('#cloud-account'); if(!host)return;
    host.hidden=dropboxMode(); if(dropboxMode())return;
    const connected=Boolean(scope());
    const conflict=status.conflict;
    host.innerHTML=`<h2>${tr("ui.mon_compte_et_mes_donnees")}</h2><p role="status">${esc(labels[status.kind])}${status.pending?` ${tr("ui.changements_conserves_sur_cet_appareil")}`:''}</p>
      ${status.email?`<p>${esc(status.email)}</p>`:''}
      ${status.lastSync?`<small>${tr("ui.derniere_synchronisation_1", esc(new Date(status.lastSync).toLocaleString(formatLocale)))}</small>`:''}
      ${!client?`<p>${tr("ui.la_connexion_google_sera_disponible_apres_la_configurat")}</p>`:`<div class="cloud-buttons">${!connected||status.kind==='reauth'?`<button class="button button-primary" data-cloud="login">${tr("ui.se_connecter_avec_google")}</button>`:`<button class="button button-outline" data-cloud="retry">${tr("ui.synchroniser_maintenant")}</button><button class="button button-outline" data-cloud="logout">${tr("ui.se_deconnecter")}</button>`}</div>`}
      ${conflict?`<div class="cloud-choice"><h3>${conflict.initial?tr("ui.des_donnees_existent_deja"):tr("ui.deux_versions_a_departager")}</h3><p>${conflict.remote?tr("ui.les_donnees_de_cet_appareil_et_celles_du_compte_sont_di"):tr("ui.envoyer_les_donnees_de_cet_appareil_vers_ton_compte")}</p><p>${tr("ui.une_copie_des_versions_remplacees_sera_conservee_dans_l")}</p><div class="cloud-buttons"><button class="button button-primary" data-cloud="local">${conflict.remote?tr("ui.garder_cet_appareil_et_remplacer_le_cloud"):tr("ui.envoyer_mes_donnees")}</button><button class="button button-outline" data-cloud="remote">${conflict.remote?tr("ui.utiliser_les_donnees_du_compte"):tr("ui.commencer_avec_un_compte_vide")}</button><button class="button button-outline" data-cloud="export-local">${tr("ui.exporter_la_version_locale")}</button>${conflict.remote?`<button class="button button-outline" data-cloud="export-remote">${tr("ui.exporter_la_version_cloud")}</button>`:''}</div></div>`:''}
      <div class="cloud-buttons"><button class="text-button" data-cloud="backups">${tr("ui.mes_sauvegardes_de_securite")}</button>${connected&&client?`<button class="danger-link" data-cloud="delete">${tr("ui.supprimer_mon_compte_et_mes_donnees")}</button>`:''}</div>
      <p class="form-hint">${tr("ui.sans_compte_tes_donnees_restent_sur_cet_appareil_avec_u")}</p>`;
    host.querySelectorAll('[data-cloud]').forEach(b=>b.onclick=async()=>{
      b.disabled=true;
      try {
        const action=b.dataset.cloud;
        if(action==='login') await engine.login();
        if(action==='retry') engine.retry();
        if(action==='local'||action==='remote') {
          if(confirm(tr("ui.confirmer_ce_choix_les_copies_remplacees_seront_sauvega"))) await engine.resolve(action);
        }
        if(action==='export-local') download((await readRecord()).state,'locale');
        if(action==='export-remote') download(conflict.remote.state,'cloud');
        if(action==='backups') {
          const rows=await listBackups();
          const box=document.createElement('div');
          if(!rows.length) box.textContent=tr("ui.aucune_sauvegarde_de_securite_pour_cet_espace");
          for(const row of rows) { const link=document.createElement('button'); link.className='button button-outline'; link.textContent=new Date(row.createdAt).toLocaleString(formatLocale); link.onclick=()=>download(row.state,'securite'); box.append(link); }
          host.append(box);
        }
        if(action==='logout') {
          if(hooks.hasDraft()&&!confirm(tr("ui.quitter_la_saisie_en_cours_et_se_deconnecter")))return;
          if(!confirm(tr("ui.te_deconnecter_les_changements_non_envoyes_resteront_su")))return;
          let remove=false;
          if(!engine.status.pending) remove=confirm(tr("ui.supprimer_aussi_la_copie_locale_de_ce_compte_sur_cet_ap"));
          await engine.logout(remove);
        }
        if(action==='delete' && confirm(tr("ui.supprimer_definitivement_ton_compte_pas_a_pas_ses_donne")) && prompt(tr("ui.pour_confirmer_ecris_supprimer"))==='SUPPRIMER') await engine.deleteAccount();
      }catch(err){alert(err.message||tr("ui.cette_operation_n_a_pas_abouti_tes_donnees_locales_sont"));}
      finally {b.disabled=false;}
    });
  }
  engine=createSyncEngine(client,{...hooks,status:draw}); draw();
  return { draw, engine };
}
