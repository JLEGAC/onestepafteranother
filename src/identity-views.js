import { attrText, tr } from "./i18n.js";
import { symbolPicker, symbolMark, symbolText } from "./ui/symbol-picker.js";
import { modal, actionCard } from './views.js';
import { identityTitle, stepActions, stepDone, blockers, activeAction } from './identity.js';
export const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (label, action, attrs='') => `<button type="button" class="button button-outline button-small" data-action="${action}" ${attrs}>${label}</button>`;
export function isAdminSpace(stone) {
  const title=String(stone.title||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z]+/g," ").trim();
  return stone.templateId==="admin" || /^(gestion admin (et )?obligations|gestion et obligations|management admin (and )?obligations|admin paperwork (and )?commitments)$/.test(title);
}
export function orderedIdentities(state) {
  const active=state.stones.filter(s=>!s.archivedAt);
  return [...active.filter(s=>!isAdminSpace(s)),...active.filter(isAdminSpace)];
}
export function identityCards(state) {
  const items=orderedIdentities(state);
  if(!items.length)return button(tr("identity_views.creer_mon_identite"),"new-stone");
  return `<details class="vision-overview" data-disclosure="vision:descriptions"><summary><span aria-hidden="true">ⓘ</span> <span class="show-descriptions">${tr("layout.showDescriptions")}</span><span class="hide-descriptions">${tr("layout.hideDescriptions")}</span></summary></details>
    <div class="vision-identities" tabindex="0" role="region" aria-label="${attrText("layout.visionCards")}">${items.map(s=>`<article class="vision-tile${isAdminSpace(s)?" identity-admin":""}"><button type="button" class="vision-identity-link" data-action="stone-detail" data-id="${esc(s.id)}">${symbolMark(s,"icon","🎯")}<strong>${esc(s.title)}</strong></button>${s.description||s.success?`<p class="vision-description">${esc(s.description||s.success)}</p>`:""}</article>`).join("")}</div>`;
}
const filters=new Map();
export function setPillarFilter(stone,pillar){filters.set(stone,pillar);}
const isLegacyPillar = pillar => pillar.id === `organiser:${pillar.stoneId}` && /^(à organiser|to organize)$/i.test(pillar.title.trim());
export const identityPillars = (state,id) => state.pillars.filter(p => p.stoneId===id && !p.archivedAt && !isLegacyPillar(p));
export function goalForm(stoneId,pillars,pillarId="",goal=null){
  const selected=goal?.pillarId || pillarId || (pillars.length===1 ? pillars[0].id : "");
  const field=goal ? `<input type="hidden" name="pillar" value="${esc(selected)}">` : `<label>${tr("identity_views.pilier")}<select name="pillar" required><option value="" disabled ${selected?"":"selected"}>${tr("board.choosePillar")}</option>${pillars.map(p=>`<option value="${esc(p.id)}" ${p.id===selected?"selected":""}>${esc(p.title)}</option>`).join("")}</select></label>`;
  return modal(tr(goal?'board.edit':'board.add'),`<form id="goal-form"><input type="hidden" name="stoneId" value="${esc(stoneId)}"><input type="hidden" name="id" value="${esc(goal?.id)}"><label>${tr("board.result")}<input name="title" maxlength="160" required value="${esc(goal?.title)}"></label>${field}</form>`,`<button class="button button-primary wide" form="goal-form">${tr("views.enregistrer")}</button>`);
}
export function identityIndex(state) {
  const active=orderedIdentities(state);
  return `<div class="page-title-row"><h1>${identityTitle(state)}</h1>${button(tr("identity_views.ajouter_une_identite"),'new-stone')} ${button(tr("projectAI.title"),'project-ai')}</div><p class="section-copy">${tr("identity_views.les_differentes_facettes_de_la_personne_que_tu_veux_etr")} ${state.stones.some(isAdminSpace)?"":button(tr("board.admin"),"new-admin-stone")}</p>${active.length?`<label class="identity-picker">${tr("audit.pickIdentity")}<select data-identity-select>${active.map((s,i)=>`<option value="${i}">${esc(s.title)}</option>`).join("")}</select></label><div class="identity-board" tabindex="0" role="region" aria-label="${attrText("layout.visionCards")}">${active.map(s=>`<article class="board-column${isAdminSpace(s)?" identity-admin":""}">${identityDetail(state,s.id,true)}</article>`).join("")}</div>`:identityCards(state)}`;
}
export function identityDetail(state,id,column=false) {
  const s=state.stones.find(x=>x.id===id);if(!s)return identityIndex(state);
  const pillars=identityPillars(state,id);
  const legacy=state.pillars.filter(p=>p.stoneId===id&&!p.archivedAt&&isLegacyPillar(p));
  const archive=(kind,item)=>button(tr(item.archivedAt?"audit.restore":"audit.archiveOne"),"archive-item",`data-kind="${kind}" data-id="${esc(item.id)}"`);
  const habits=state.habits.filter(h=>h.linkedStoneId===id&&h.active!==false);
  function stepCard(step) {
    const actions=state.actions.filter(a=>a.stepId===step.id && activeAction(a));
    const organized=Boolean(state.goals.some(g=>g.id===step.goalId&&!g.archivedAt&&g.pillarId===step.pillarId)&&pillars.some(p=>p.id===step.pillarId));
    const children=state.steps.filter(x=>x.parentStepId===step.id);
    const all=stepActions(state,step.id), done=stepDone(state,step.id);
    const prerequisite=state.steps.find(x=>x.id===step.dependsOnStepId);
    return `<details class="identity-step" data-disclosure="${esc(step.id)}"><summary><span><strong>${symbolMark(step)} ${esc(step.title)}</strong>${step.description?`<small>${esc(step.description)}</small>`:''}<small>${done?tr("identity_views.etape_accomplie"):all.length?`${tr("identity_views.1_2_actions_accomplies", all.filter(a=>a.status==='done').length, all.length)}`:tr("identity_views.resultat_a_preparer")}</small></span><span aria-hidden="true">⌄</span></summary><div class="step-content">
      <div class="step-tools">${organized&&!step.parentStepId?button(`${tr("identity_views.ajouter_une_sous_etape")} <small>${tr("identity_views.facultatif")}</small>`,'new-step',`data-stone="${esc(id)}" data-pillar="${esc(step.pillarId)}" data-parent="${esc(step.id)}"`):''}${button(tr("identity_views.modifier_l_etape"),'edit-step',`data-id="${esc(step.id)}" data-stone="${esc(id)}"`)}${!step.parentStepId&&!done?button(s.nextStepId===step.id?tr("identity_views.etape_mise_en_avant"):tr("identity_views.mettre_en_avant"),'focus-step',`data-id="${esc(step.id)}"`):''}</div>
      ${prerequisite?`<p class="dependency-note">${stepDone(state,prerequisite.id)?tr("identity_views.prealable_accompli"):tr("identity_views.a_terminer_d_abord")} : ${esc(prerequisite.title)}</p>`:''}
      ${children.map(stepCard).join('')}${actions.map(a=>actionCard(state,a,true)).join('')}
      ${!actions.length&&!children.length?`<p class="form-hint">${tr("identity_views.quelles_petites_actions_precises_et_terminables_te_perm")}</p>${button(done?tr("identity_views.rouvrir_cette_etape"):tr("identity_views.ce_resultat_est_deja_atteint"),'toggle-step',`data-id="${esc(step.id)}"`)}`:''}
      ${organized?`<div class="step-add">${button(tr("board.addActionShort"),'new-action',`data-stone="${esc(id)}" data-step="${esc(step.id)}"`)}</div>`:""}</div></details>`;
  }
  const direct=state.actions.filter(a=>a.stoneId===id&&!a.stepId&&activeAction(a));
  const filtered=pillars.some(p=>p.id===filters.get(id))?filters.get(id):"";
  const pill=(value,label,name)=>`<button type="button" class="pillar-chip" data-action="filter-pillar" data-stone="${esc(id)}" data-id="${esc(value)}" data-pillar-name="${esc(name)}" aria-label="${esc(name || tr("layout.all"))}" aria-pressed="${filtered===value}">${label}</button>`;
  const badge=(p,index)=>`<span class="pillar-number" title="${esc(p.title)}"><span class="visually-hidden">${esc(p.title)} · </span>${index+1}</span>`;
  const showGoal=(g,p,index)=>`<details class="board-goal" data-disclosure="${esc(g.id)}"><summary>${index<0?"":badge(p,index)} <span>${esc(g.title)}</span></summary><div class="goal-controls">${button(tr("board.edit"),'edit-goal',`data-id="${esc(g.id)}"`)}${archive("goals",g)}</div>${state.steps.filter(x=>x.pillarId===p.id&&!x.parentStepId&&x.goalId===g.id).map(stepCard).join("")}${index<0?"":button(tr("board.addStepShort"),'new-step',`data-stone="${esc(id)}" data-goal="${esc(g.id)}" data-pillar="${esc(p.id)}"`)}</details>`;
  const goalRows=pillars.flatMap((p,index)=> filtered&&filtered!==p.id ? [] : state.goals.filter(g=>g.pillarId===p.id&&!g.archivedAt).map(g=>showGoal(g,p,index))).join("");
  const activePillars=[...pillars,...legacy];
  const loose=state.steps.filter(x=>!x.parentStepId&&activePillars.some(p=>p.id===x.pillarId)&&!state.goals.some(g=>g.id===x.goalId&&g.pillarId===x.pillarId));
  const legacyGoals=legacy.flatMap(p=>state.goals.filter(g=>g.pillarId===p.id&&!g.archivedAt).map(g=>showGoal(g,p,-1))).join("");
  const recovery=loose.length||direct.length||legacyGoals ? `<details class="identity-board-section identity-recovery" data-disclosure="relink:${esc(id)}"><summary>${tr("board.relink")}</summary><p class="form-hint">${tr("board.relinkHelp")}</p>${legacyGoals}${loose.map(stepCard).join("")}${direct.map(a=>button(esc(a.title),'edit-action',`data-id="${esc(a.id)}"`)).join(" ")}${legacy.map(p=>button(tr("identity_views.modifier_le_pilier"),'edit-pillar',`data-id="${esc(p.id)}"`)).join(" ")}</details>` : "";
  const heading=`${symbolMark(s,"icon","🎯")} ${esc(s.title)}`;
  const panelControl=(key,icon,label)=>`<button type="button" class="identity-tool" data-identity-panel-toggle="${key}" aria-label="${label}" title="${label}" aria-controls="identity-${key}-${esc(id)}" aria-expanded="false"><span aria-hidden="true">${icon}</span></button>`;
  const description=s.description||s.success;
  const hasInfo=Boolean(description||s.anchor);
  return `${column?'':`<button class="text-button" data-page="cible">← ${identityTitle(state)}</button>`}
    <section class="identity-intro" data-identity-panels="${esc(id)}">
      <div class="identity-titlebar">${column?`<h2><button class="identity-title-link" data-action="stone-detail" data-id="${esc(id)}">${heading}</button></h2>`:`<h1>${heading}</h1>`}
      <div class="identity-tools">${hasInfo?panelControl("info","ⓘ",attrText("layout.identityDescription",esc(s.title))):""}${panelControl("pillars","🏛️",attrText("board.managePillars"))}<button type="button" class="identity-tool" data-action="edit-stone" data-id="${esc(id)}" aria-label="${attrText("identity_views.modifier_mon_identite")}" title="${attrText("identity_views.modifier_mon_identite")}"><span aria-hidden="true">✎</span></button></div></div>
      ${hasInfo?`<div class="identity-panel" id="identity-info-${esc(id)}" data-identity-panel="info" hidden>${description?`<p>${esc(description)}</p>`:""}${s.anchor?`<p>${esc(s.anchor)}</p>`:""}</div>`:""}
      <div class="identity-panel" id="identity-pillars-${esc(id)}" data-identity-panel="pillars" hidden>
      ${pillars.length ? `<ul class="pillar-management-list">${pillars.map((p,index)=>`<li class="pillar-management"><b>${index+1}. ${symbolMark(p)} ${esc(p.title)}</b>${button(tr("identity_views.modifier"),'edit-pillar',`data-id="${esc(p.id)}" aria-label="${attrText("board.editNamedPillar",esc(p.title))}"`)}${archive("pillars",p)}</li>`).join("")}</ul>` : ""}
      ${button(tr("identity_views.ajouter_un_pilier"),'new-pillar',`data-stone="${esc(id)}"`)}
      </div>
      ${isAdminSpace(s)?`<small class="admin-label">${tr("layout.adminSpace")}</small>`:""}${s.archivedAt?`<small>${tr("audit.archive")}</small>`:""}</section>
    ${pillars.length ? `<div class="identity-pillar-row"><div class="pillar-chips" role="group" aria-label="${attrText("board.filter")}">${pill("",tr("layout.all"),"")}${pillars.map((p,index)=>pill(p.id,`<span class="pillar-filter-number">${index+1}</span> ${symbolMark(p,"icon","🏛️") || "🏛️"}`,p.title)).join("")}</div><small class="pillar-caption" data-pillar-caption>${esc(pillars.find(p=>p.id===filtered)?.title || "")}</small></div>` : ""}
    ${habits.length ? `<section class="identity-board-section identity-habits-row"><h3>${tr("identity_views.mes_habitudes_aidantes")}</h3><div class="identity-habits">${habits.map(h=>button(`${symbolMark(h,"emoji","🌱")} ${esc(h.title)}`,'edit-habit',`data-id="${esc(h.id)}"`)).join("")}</div></section>` : ""}
    ${pillars.length ? `<section class="identity-board-section identity-goals"><div class="identity-goals-heading">${goalRows ? `<h3>${tr("layout.goals")}</h3>` : ""}${button(tr("board.addGoalShort"),"new-goal",`data-stone="${esc(id)}" data-pillar="${esc(filtered)}"`)}</div>${goalRows}</section>` : ""}
    ${recovery}`;

}
export function identityForm(stone=null, completed=0) {
  return modal(stone?tr("identity_views.modifier_mon_identite"):tr("identity_views.creer_mon_identite"),`<form id="stone-form"><input type="hidden" name="id" value="${esc(stone?.id||'')}"><label>${tr("identity_views.qui_ai_je_envie_de_devenir")}<input name="title" required maxlength="120" placeholder="${attrText("identity_views.je_suis_une_super_maman")}" value="${esc(stone?.title||'')}"></label>${symbolPicker(stone,"icon","🎯")}<label>${tr("identity_views.qu_est_ce_que_cette_identite_signifie_pour_moi")}<textarea name="description" rows="3" maxlength="600" placeholder="${attrText("identity_views.je_suis_presente_et_je_partage_des_moments_de_qualite_a")}">${esc(stone?.description||stone?.success||'')}</textarea></label><p class="form-hint">${tr("identity_views.ce_texte_apparait_avec_ton_identite_comme_un_rappel_per")}</p>${stone?.anchor?`<label>${tr("identity_views.mon_repere_personnel")}<textarea name="anchor">${esc(stone.anchor)}</textarea></label>`:''}</form>`,`<button class="button button-primary wide" form="stone-form">${stone?tr("identity_views.enregistrer_mon_identite"):tr("identity_views.creer_mon_identite")}</button>${stone?`<small class="identity-edit-progress">${tr("audit.identityProgress",completed)}</small><div class="identity-edit-extras">${button(tr("layout.addHabit"),"new-habit",`data-stone="${esc(stone.id)}"`)} ${button(tr(stone.archivedAt?"audit.restore":"audit.archiveOne"),"archive-item",`data-kind="stones" data-id="${esc(stone.id)}"`)}</div>`:""}`);
}
export function pillarForm(state,stoneId,pillar=null) {
  return modal(pillar?tr("identity_views.modifier_le_pilier"):tr("identity_views.ajouter_un_pilier_2"),`<form id="pillar-form"><input type="hidden" name="id" value="${esc(pillar?.id||'')}"><input type="hidden" name="stoneId" value="${esc(stoneId)}"><p class="section-copy">${tr("identity_views.quelles_sont_les_grandes_composantes_de_cette_identite")}</p><label>${tr("identity_views.nom_du_pilier")}<input name="title" required maxlength="100" value="${esc(pillar?.title||'')}" placeholder="${attrText("identity_views.transmission")}"></label>${symbolPicker(pillar)}<label>${tr("identity_views.ce_qu_il_represente")} <small>${tr("identity_views.facultatif")}</small><textarea name="description" rows="2" maxlength="400">${esc(pillar?.description||'')}</textarea></label></form>`,`<button class="button button-primary wide" form="pillar-form">${tr("identity_views.enregistrer_le_pilier")}</button>`);
}
export function identityStepForm(state,stoneId,step=null,pillarId='',parentId='',goalId='') {
  pillarId=step?.pillarId||pillarId;parentId=step?.parentStepId||parentId;
  const parent=state.steps.find(s=>s.id===parentId);
  const pillars=identityPillars(state,stoneId);
  const roots=state.steps.filter(s=>s.stoneId===stoneId && !s.parentStepId && s.id!==step?.id);
  const hasChildren=state.steps.some(s=>s.parentStepId===step?.id);
  return modal(step?tr("identity_views.modifier_l_etape"):parent?tr("identity_views.ajouter_une_sous_etape_2"):tr("identity_views.ajouter_une_etape_2"),`<form id="step-form"><input type="hidden" name="id" value="${esc(step?.id||'')}"><input type="hidden" name="stoneId" value="${esc(stoneId)}"><p class="section-copy">${tr("identity_views.quels_resultats_concrets_veux_tu_atteindre_dans_ce_pili")}</p><p class="form-hint">${tr("identity_views.decoupe_ce_pilier_en_resultats_que_tu_peux_atteindre_pa")}</p>${parent?`<p class="context-badge">${tr("identity_views.dans_l_etape_1", esc(parent.title))}</p>`:''}<label>${tr("identity_views.resultat_a_atteindre")}<input name="title" required maxlength="120" placeholder="${attrText("identity_views.organiser_les_papiers_du_foyer")}" value="${esc(step?.title||'')}"></label>${symbolPicker(step)}<label>${tr("identity_views.precision")} <small>${tr("identity_views.facultatif")}</small><textarea name="description" rows="2" maxlength="500" placeholder="${attrText("identity_views.les_documents_utiles_sont_classes_et_faciles_a_retrouve")}">${esc(step?.description||'')}</textarea></label><label>${tr("identity_views.pilier")}<select name="pillarId" required>${pillars.map(p=>`<option value="${esc(p.id)}" ${p.id===pillarId?'selected':''}>${esc(p.title)}</option>`).join('')}</select></label>
      <div class="step-goal-choice"><div class="step-goal-heading"><span id="step-goal-label">${tr('board.goal')}</span><button type="button" class="text-button" data-new-step-goal aria-controls="step-new-goal" aria-expanded="false">${tr('board.createGoal')}</button></div>
      <select name="goalId" aria-labelledby="step-goal-label" required><option value="">${tr('board.chooseGoal')}</option>${state.goals.filter(g=>!g.archivedAt&&pillars.some(p=>p.id===g.pillarId)).map(g=>`<option data-pillar="${esc(g.pillarId)}" value="${esc(g.id)}" ${g.id===(step?.goalId||goalId||parent?.goalId)?'selected':''}>${esc(pillars.find(p=>p.id===g.pillarId)?.title)} · ${esc(g.title)}</option>`).join('')}</select>
      <div id="step-new-goal" hidden><label>${tr('board.goalName')}<input name="newGoalTitle" maxlength="120" disabled></label><p class="form-hint">${tr('board.goalCreatedOnSave')}</p><p class="form-hint" data-detached-step-hint hidden>${tr('board.goalDetachesStep')}</p></div></div>
      ${step?`<label>${tr("identity_views.organisation")}<select name="parentStepId"><option value="">${tr("identity_views.etape_directement_dans_le_pilier")}</option>${hasChildren?'':roots.map(s=>`<option value="${esc(s.id)}" ${s.id===parentId?'selected':''}>${tr("identity_views.sous_etape_de_1", esc(s.title))}</option>`).join('')}</select></label>`:`<input type="hidden" name="parentStepId" value="${esc(parentId)}">`}
      <label>${tr("identity_views.a_faire_apres")} <small>${tr("identity_views.facultatif")}</small><select name="dependsOnStepId"><option value="">${tr("identity_views.cette_etape_est_independante")}</option>${state.steps.filter(s=>s.stoneId===stoneId&&s.id!==step?.id&&s.id!==parentId).map(s=>`<option value="${esc(s.id)}" ${s.id===step?.dependsOnStepId?'selected':''}>${esc(s.title)}</option>`).join('')}</select></label><p class="form-hint">${tr("identity_views.les_actions_attendront_que_cette_etape_prealable_soit_t")}</p></form>`,`<button class="button button-primary wide" form="step-form">${step?tr("identity_views.enregistrer_les_modifications"):tr("identity_views.ajouter_cette_etape")}</button>${step?button(tr("identity_views.supprimer_cette_etape"),'delete-step',`data-id="${esc(step.id)}"`):''}`);
}
export function actionDependencyField(state,action) {
  return `<label>${tr("identity_views.a_faire_apres")} <small>${tr("identity_views.facultatif")}</small><select name="dependsOnActionId"><option value="">${tr("identity_views.cette_action_est_independante")}</option>${state.actions.filter(a=>a.id!==action?.id && activeAction(a)).map(a=>`<option value="${esc(a.id)}" ${a.id===action?.dependsOnActionId?'selected':''}>${esc(a.title)}</option>`).join('')}</select></label><p class="form-hint">${tr("identity_views.tu_pourras_la_terminer_apres_son_prealable_et_la_prevoi")}</p>`;
}
