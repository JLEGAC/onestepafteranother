import { tr } from "../i18n.js";
import { symbolFields } from "../ui/symbol-picker.js";
import { identityPillars, isAdminSpace } from "../identity-views.js";
import { blockers, editError, stepActions } from "../identity.js";
import { addXP } from "../gamification.js";
import { newId } from "../data.js";
import { decisionForm } from "../views.js";

export function createIdentitiesController(context) {
  const { celebrate, closeModal, disclosures, formError, modalRoot, navigate, render, showModal, toast } = context;

  async function addResonanceImages(event) {
    const input = event.currentTarget;
    const files = [...(input.files || [])].filter(file => file.type.startsWith("image/"));
    try {
      for (const file of files) {
        const dataUrl = await resizeLocalImage(file);
        context.state.profile.resonanceImages ||= [];
        context.state.profile.resonanceImages.unshift({ id: newId("vision-image"), name: file.name, dataUrl, createdAt: new Date().toISOString() });
      }
      if (files.length) { await context.persist(); render(); toast(`${tr("app.1_image_2_ajoutee_3_a_ce_qui_resonne", files.length, files.length > 1 ? "s" : "", files.length > 1 ? "s" : "e")}`, "🖼️"); }
    } catch (error) {
      console.error(tr("app.image_vision_non_ajoutee"), error);
      toast(tr("app.cette_image_n_a_pas_pu_etre_ajoutee_essaie_un_autre_fic"), "🖼️");
    } finally { input.value = ""; }
  }

  async function resizeLocalImage(file) {
    const source = typeof createImageBitmap === "function"
      ? await createImageBitmap(file)
      : await new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
        image.onerror = () => { URL.revokeObjectURL(url); reject(new Error(tr("app.image_illisible"))); };
        image.src = url;
      });
    const width = source.width || source.naturalWidth;
    const height = source.height || source.naturalHeight;
    const scale = Math.min(1, 1400 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    source.close?.();
    return canvas.toDataURL("image/jpeg", 0.84);
  }

  async function removeResonanceImage(id) {
    context.state.profile.resonanceImages = context.state.profile.resonanceImages.filter(image => image.id !== id);
    await context.persist(); render(); toast(tr("app.image_retiree_de_ta_vision"), "🖼️");
  }

  async function saveStoneForm(event) {
    event.preventDefault(); const fd = new FormData(event.currentTarget); const id = fd.get("id");
    let title = fd.get("title").trim();
    const leadingEmoji = title.match(/^\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?)*/u)?.[0];
    const appearance = symbolFields(fd);
    if (leadingEmoji && (!appearance.icon || appearance.icon === "🎯")) Object.assign(appearance, { icon:leadingEmoji, iconColor:"" });
    if (leadingEmoji) title = title.slice(leadingEmoji.length).trimStart();
    const stone = { id: id || newId("stone"), title, ...appearance, description: fd.get("description")?.trim() || "", ...(fd.has("anchor") ? {anchor:fd.get("anchor").trim()} : {}) };
    if(!title){formError(tr("app.donne_un_nom_a_cette_identite"));return;}
    const existing = context.state.stones.find(item => item.id === id);
    if (existing) Object.assign(existing, stone); else context.state.stones.unshift(stone);
    await context.persist(); closeModal(); render(); navigate(`identity/${encodeURIComponent(stone.id)}`); celebrate(existing ? tr("app.ton_identite_est_mise_a_jour") : tr("app.ton_identite_prend_forme_ajoute_maintenant_ses_piliers"));
  }

  async function savePillarForm(event) {
    event.preventDefault();const fd=new FormData(event.currentTarget);
    const id=fd.get('id')||newId('pillar');const existing=context.state.pillars.find(p=>p.id===id);
    const record={id,stoneId:fd.get('stoneId'),...symbolFields(fd),title:fd.get('title').trim(),description:fd.get('description').trim()};
    if(!record.title)return formError(tr("app.donne_un_nom_a_ce_pilier"));
    if(existing)Object.assign(existing,record);else context.state.pillars.push(record);
    disclosures.set(id,true);await context.persist();closeModal();render();toast(tr("app.pilier_enregistre"));
  }

  async function saveStepForm(event) {
    event.preventDefault();const fd=new FormData(event.currentTarget);const id=fd.get('id')||newId('step');
    const existing=context.state.steps.find(s=>s.id===id);
    const record={...existing,id,stoneId:fd.get('stoneId'),pillarId:fd.get('pillarId'),parentStepId:fd.get('parentStepId')||'',...symbolFields(fd),title:fd.get('title').trim(),description:fd.get('description').trim(),dependsOnStepId:fd.get('dependsOnStepId')||''};
    if(!record.title)return formError(tr("app.precise_le_resultat_a_atteindre"));
    const parent=context.state.steps.find(s=>s.id===record.parentStepId&&s.stoneId===record.stoneId);
    if(parent)record.pillarId=parent.pillarId;
    if(!identityPillars(context.state,record.stoneId).some(p=>p.id===record.pillarId))return formError(tr("app.choisis_un_pilier"));
    let goalId=parent?parent.goalId:fd.get("goalId");
    let newGoal;
    if(!parent&&fd.has("newGoalTitle")){
      const title=fd.get("newGoalTitle").trim();
      if(!title||title.length>120)return formError(tr("board.goalName"));
      goalId=newId("goal");
      newGoal={id:goalId,pillarId:record.pillarId,title};
    }
    if(!goalId)return formError(tr("board.chooseGoal"));
    if(!newGoal&&!context.state.goals.some(g=>g.id===goalId&&!g.archivedAt&&g.pillarId===record.pillarId))return formError(tr("board.mismatch"));
    record.goalId=goalId;
    const next={...context.state,goals:newGoal?[...context.state.goals,newGoal]:context.state.goals,steps:existing?context.state.steps.map(s=>s.id===id?record:s.parentStepId===id?{...s,pillarId:record.pillarId,goalId:record.goalId}:s):[...context.state.steps,record]};
    const error=editError(context.state,next);if(error)return formError(error);
    context.state=next;disclosures.set(record.goalId,true);disclosures.set(record.pillarId,true);disclosures.set(id,true);if(parent)disclosures.set(parent.id,true);
    await context.persist();closeModal();render();toast(existing?tr("app.etape_mise_a_jour"):tr("app.etape_ajoutee_tu_peux_maintenant_ajouter_ses_actions"));
  }

  async function toggleStep(id) {
    const step=context.state.steps.find(s=>s.id===id);if(!step||stepActions(context.state,id).length)return;
    const required=blockers(context.state,{stepId:id});
    if(required.length)return formError(`${tr("app.termine_d_abord_1", required.map(p=>p.title).join(' · '))}`);
    const next={...context.state,steps:context.state.steps.map(s=>s.id===id?{...s,completedAt:s.completedAt?'':new Date().toISOString()}:s)};
    const error=editError(context.state,next);if(error)return formError(error);
    context.state=next;await context.persist();render();
  }

  async function deleteStep(id) {
    const step=context.state.steps.find(s=>s.id===id);if(!step)return;
    if(context.state.steps.some(s=>s.dependsOnStepId===id))return formError(tr("app.une_autre_etape_attend_celle_ci_modifie_d_abord_sa_depe"));
    if(!confirm(tr("app.supprimer_cette_etape_ses_actions_seront_conservees_dan")))return;
    const next={...context.state,steps:context.state.steps.filter(s=>s.id!==id).map(s=>s.parentStepId===id?{...s,parentStepId:''}:s),actions:context.state.actions.map(a=>a.stepId===id?{...a,stepId:'',stoneId:step.stoneId}:a)};
    const error=editError(context.state,next);if(error)return formError(error);
    context.state=next;await context.persist();closeModal();render();toast(tr("app.etape_supprimee_tes_actions_sont_conservees"));
  }

  function fillStoneTemplate(key) {
    const templates = {
      admin: { title: tr("app.gestion_admin_obligations"), success: tr("app.mes_demarches_importantes_sont_traitees_et_mes_document"), anchor: tr("app.liberer_de_l_espace_mental_et_preserver_ma_tranquillite") },
      project: { title: tr("app.faire_avancer_un_projet_important"), success: tr("app.le_resultat_concret_qui_compte_pour_moi_est_termine"), anchor: tr("app.avancer_vers_ce_qui_me_tient_a_coeur") },
      wellbeing: { title: tr("app.prendre_soin_de_moi"), success: tr("app.j_ai_installe_des_gestes_qui_soutiennent_mon_equilibre"), anchor: tr("app.preserver_mon_energie_et_mon_bien_etre") }
    };
    const item = templates[key]; if (!item) return;
    for (const [field, value] of Object.entries(item)) modalRoot.querySelector(`[name="${field}"]`).value = value;
    toast(tr("app.exemple_ajoute_modifie_le_comme_tu_le_souhaites"), "✏️");
  }

  async function createAdminStone() {
    const exists = context.state.stones.find(isAdminSpace);
    if (exists) { toast(tr("app.cet_objectif_existe_deja"), "📁"); return; }
    context.state.stones.unshift({ id: newId("stone"), templateId:"admin", title: tr("app.gestion_admin_obligations_3"), icon: "📁", success: tr("app.mes_demarches_importantes_sont_traitees_et_mes_document"), anchor: tr("app.liberer_de_l_espace_mental"), due: "" });
    await context.persist(); render(); celebrate(tr("app.objectif_admin_cree_tu_peux_y_rattacher_tes_taches"));
  }

  async function saveVisionForm(event) {
    event.preventDefault(); const fd = new FormData(event.currentTarget); context.state.profile.vision = fd.get("vision").trim(); context.state.profile.qualities=fd.get("qualities")?.trim()||""; const earned = addXP(context.state, 10, "vision", "first"); await context.persist(); closeModal(); render(); celebrate(earned ? tr("app.ta_boussole_est_posee_10_xp") : tr("app.ta_vision_est_mise_a_jour"));
  }

  async function saveStoryForm(event) { event.preventDefault(); context.state.profile.story = new FormData(event.currentTarget).get("story").trim(); await context.persist(); closeModal(); render(); toast(tr("app.ton_recit_est_garde_precieusement")); }

  async function saveEssentialsForm(event) { event.preventDefault(); context.state.profile.essentials = new FormData(event.currentTarget).get("items").split("\n").map(x => x.trim()).filter(Boolean); await context.persist(); closeModal(); render(); toast(tr("app.tes_importants_sont_a_jour"), "🧭"); if (context.resumeDecisionAfterEssentials && context.state.profile.essentials.length) { context.resumeDecisionAfterEssentials = false; showModal(decisionForm(context.state, context.pendingDecisionProposal)); context.pendingDecisionProposal = ""; } }

  async function saveResonanceForm(event) {
    event.preventDefault();
    const previous = new Set(context.state.profile.resonance || []);
    const words = new FormData(event.currentTarget).get("items").split("\n").map(x => x.trim()).filter(Boolean);
    const added = words.filter(word => !previous.has(word)).length;
    context.state.profile.resonance = words;
    await context.persist(); closeModal(); render();
    toast(added ? `${tr("app.1_mot_2_ajoute_3_a_ce_qui_resonne", added, added > 1 ? "s" : "", added > 1 ? "s" : "")}` : tr("app.tes_mots_reperes_sont_a_jour"));
  }

  async function saveGuidesForm(event) {
    event.preventDefault(); context.state.profile.guides = new FormData(event.currentTarget).get("items").split("\n").map(line => line.split("|").map(x => x.trim())).filter(parts => parts[1]).map(([emoji, name, qualities]) => ({ emoji: emoji || "✨", name, qualities: qualities || "" }));
    await context.persist(); closeModal(); render(); toast(tr("app.tes_figures_guides_sont_enregistrees"));
  }

  function showStoneDetail(id) { closeModal(); navigate(`identity/${encodeURIComponent(id)}`); }

  return { addResonanceImages, removeResonanceImage, saveStoneForm, savePillarForm, saveStepForm, toggleStep, deleteStep, fillStoneTemplate, createAdminStone, saveVisionForm, saveStoryForm, saveEssentialsForm, saveResonanceForm, saveGuidesForm, showStoneDetail };
}
