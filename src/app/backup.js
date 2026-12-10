import { collectAchievements, recordAchievementEvent } from "../rewards/achievements.js";
import { MAX_BACKUP_BYTES } from "../backup-validation.js";
import { tr } from "../i18n.js";
import { mergeSnapshots, checkRestore } from "../cloud/restore.js";
import { dropboxConnected, dropboxMode, safetyCopy } from "../cloud/dropbox.js";
import { createInitialState, exportObject, saveState, todayISO, validateImport } from "../data.js";
import { modal } from "../views.js";
import { backupRecord, listBackups, scope } from "../local-store.js";

export function createBackupController(context) {
  const { closeModal, escapeHTML, flushAll, navigate, render, showModal, toast, track } = context;

  let pendingImport = null;

  function exportData() {
    if (!context.rewardAccess.active() && recordAchievementEvent(context.state, "export")) track(context.persist());
    const blob = new Blob([JSON.stringify(exportObject(context.state), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `un-pas-apres-lautre-${todayISO()}.json`; a.click(); URL.revokeObjectURL(url); toast(tr("app.ta_sauvegarde_est_prete"), "⬇");
  }

  function importData() {
    const input = document.createElement("input"); input.type = "file"; input.accept = ".json,application/json";
    input.addEventListener("change", async () => {
      const file = input.files?.[0]; if (!file) return;
      try {
        if (file.size > MAX_BACKUP_BYTES) throw Error(tr("audit.largeBackup"));
        pendingImport = checkRestore(validateImport(JSON.parse(await file.text())));
        const stoneCount = pendingImport.stones.length;
        const actionCount = pendingImport.actions.length;
        const xpCount = pendingImport.xp.total;
        showModal(modal(tr("app.verifier_la_sauvegarde"), `<div class="import-preview"><span class="import-icon">⬆</span><p>${tr("app.cette_sauvegarde_contient")}</p><ul><li><b>${stoneCount}</b> ${tr("app.identite_s")}</li><li><b>${actionCount}</b> ${tr("app.micro_action_s")}</li><li><b>${escapeHTML(xpCount)}</b> ${tr("app.xp")}</li></ul><p class="warning-copy">${tr("app.cet_appareil_contient_1_identite_s_et_2_micro_action_s", context.state.stones.length, context.state.actions.length)}</p></div>`, `<button class="button button-outline" data-action="close-modal">${tr("app.annuler")}</button><button class="button button-primary" data-action="confirm-import">${tr("app.remplacer_et_importer")}</button><button class="button button-outline" data-action="merge-import">${tr("app.fusionner")}</button>`));
      } catch (error) { alert(error.message || tr("app.impossible_de_lire_cette_sauvegarde")); }
    });
    input.click();
  }

  async function confirmImport(merge) {
    if (!pendingImport) return;
    const source=pendingImport;const before=structuredClone(context.state);
    let next=source;
    if(merge){const preview=mergeSnapshots(before,source);next=preview.data;
      if(preview.conflicts.length){const side=prompt(`${tr("app.valeurs_differentes")} `+preview.conflicts.slice(0,12).join(', ')+tr("app.importPriority"),'1');if(!['1','2'].includes(side))return;if(side==='2')next=mergeSnapshots(before,source,'remote').data;}}
    if(!confirm(`${tr("app.appliquer")} `+(merge?tr("app.la_fusion"):tr("app.le_remplacement"))+` ${tr("app.resultat")} `+next.stones.length+` ${tr("app.identite_s_2")} `+next.actions.length+' micro-action(s).'))return;
    pendingImport=null;
    try{checkRestore(next);await flushAll();await backupRecord(scope(),before);if(dropboxMode()){if(!dropboxConnected())throw Error(tr("app.reconnecte_dropbox_pour_creer_la_copie_de_securite"));await safetyCopy(before);}
      if(JSON.stringify(before)!==JSON.stringify(context.state))throw Error(tr("app.les_donnees_ont_change_recommence_l_import"));
      collectAchievements(next,{historical:true});await saveState(next);context.state=next;context.resetRewardFeedback();closeModal();navigate("home",true);toast(tr("app.sauvegarde_importee"),"⬆");
    }catch(e){alert(e.message);}
  }

  async function restoreLocalBackup() {
    try {
      const backups = (await listBackups()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      if (!backups.length) return alert("Aucune copie locale disponible.");
      const copy=backups[0];
      if (!confirm("Restaurer la copie du "+new Date(copy.createdAt).toLocaleString()+" ? Toutes les modifications faites depuis seront remplacées.")) return;
      const before=structuredClone(context.state);
      const next=checkRestore(validateImport(exportObject(copy.state)));
      await flushAll();
      await backupRecord(scope(),before);
      if(dropboxMode()){if(!dropboxConnected())throw Error("Reconnecte Dropbox pour créer la copie de sécurité.");await safetyCopy(before);}
      if(JSON.stringify(before)!==JSON.stringify(context.state))throw Error("Tes données ont changé. Recommence la restauration.");
      await saveState(next);context.state=next;context.resetRewardFeedback();closeModal();navigate("home",true);toast("Copie restaurée.","⬆");
    } catch(e) {alert(e.message);}
  }

  function resetData() {
    const phrase = "EFFACER MES DONNÉES";
    showModal(modal("Effacer toutes mes données", `<p>Cette action réinitialise les données de cet espace sur cet appareil. Si la synchronisation Dropbox est active, la modification peut être synchronisée. Les sauvegardes déjà créées dans Dropbox ne sont pas supprimées par ce bouton.</p><p>Tu peux d’abord exporter une sauvegarde.</p><button class="button button-outline" type="button" data-reset-export>Exporter ma sauvegarde</button><label>Pour confirmer, saisis <strong>${phrase}</strong><input type="text" data-reset-confirm autocomplete="off"></label>`, `<button class="button button-outline" data-action="close-modal">Annuler</button><button class="button button-primary" type="button" data-reset-final disabled>Effacer mes données</button>`));
    const input=context.modalRoot.querySelector('[data-reset-confirm]');
    const button=context.modalRoot.querySelector('[data-reset-final]');
    context.modalRoot.querySelector('[data-reset-export]').onclick=exportData;
    input.oninput=()=>{button.disabled=input.value!==phrase;};
    button.onclick=async()=>{if(input.value!==phrase||button.disabled)return;button.disabled=true;try{const next=createInitialState();await flushAll();await backupRecord(scope(),structuredClone(context.state));await saveState(next);context.state=next;context.resetRewardFeedback();closeModal();navigate("home",true);}catch(e){button.disabled=false;alert(e.message);}};
  }

  return { exportData, importData, confirmImport, restoreLocalBackup, resetData };
}
