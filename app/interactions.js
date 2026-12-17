import {bindEditor,saveBranch} from './project-editor.js';
import { bindVictoryNotifications, showVictoryNotification } from "../pwa/victory-notifications.js";
import { habitPaused } from "../habit-rhythm.js";
import { recordAchievementEvent } from "../rewards/achievements.js";
import { quickCapture, resumeForm, previousActions } from "../journey.js";
import { setPreference, tr } from "../i18n.js";
import { bindSymbolPicker } from "../ui/symbol-picker.js";
import { setPillarFilter, identityPillars, goalForm, pillarForm, identityStepForm } from "../identity-views.js";
import { editError } from "../identity.js";
import { addXP } from "../gamification.js";
import { getCurrentWeek, newId, todayISO } from "../data.js";
import { avatarFor, avatarForm, actionForm, blockerForm, customToolForm, decisionForm, modal, retroForm, selectHistoryDate, shiftHistoryDate, stoneForm, visionForm, weeklyObjectiveForm } from "../views.js";
import { changeHabitMonth, selectHabitDate, selectHabitFilter, habitForm, challengeForm, capsuleForm } from "../engagement-views.js";

export function createInteractionsController(context) {
  const { app, celebrate, closeModal, disclosures, escapeHTML, formError, installApp, modalRoot, navigate, render, showModal, showUpdateStatus, toast, track } = context;

  function setIdentityPanel(section, next) {
    disclosures.set("identity-panel:"+section.dataset.identityPanels,next);
    section.querySelectorAll("[data-identity-panel-toggle]").forEach(b=>b.setAttribute("aria-expanded",String(b.dataset.identityPanelToggle===next)));
    section.querySelectorAll("[data-identity-panel]").forEach(panel=>panel.hidden=panel.dataset.identityPanel!==next);
  }

  function bindIdentityPanels() {
    app.querySelectorAll("[data-identity-panels]").forEach(section=>{
      const key="identity-panel:"+section.dataset.identityPanels;
      setIdentityPanel(section,disclosures.get(key)||"");
      section.querySelectorAll("[data-identity-panel-toggle]").forEach(button=>{
        button.onclick=()=>setIdentityPanel(section,button.getAttribute("aria-expanded")==="true"?"":button.dataset.identityPanelToggle);
      });
    });
    app.querySelectorAll(".identity-pillar-row").forEach(row=>{
      const caption=row.querySelector("[data-pillar-caption]");
      const selected=()=>row.querySelector('[aria-pressed="true"]')?.dataset.pillarName || "";
      row.querySelectorAll("[data-pillar-name]").forEach(button=>{
        const show=()=>{caption.textContent=button.dataset.pillarName||selected();};
        const reset=()=>{caption.textContent=selected();};
        button.addEventListener("pointerenter",show);
        button.addEventListener("pointerleave",()=>{if(!button.matches(":focus-visible"))reset();});
        button.addEventListener("focus",()=>{if(button.matches(":focus-visible"))show();});
        button.addEventListener("blur",()=>{if(!button.matches(":hover"))reset();});
      });
    });
  }

  function bindPageInteractions() {
    app.querySelectorAll('[data-lock]').forEach(b=>b.onclick=e=>{e.preventDefault();alert(tr('app.termine_d_abord_1',b.dataset.lock));});
    app.querySelectorAll('[data-expand-tree]').forEach(b=>{
      const nodes=[...b.closest('.identity-goals').querySelectorAll('details.board-goal,details.identity-step')];
      const full=()=>nodes.every(n=>n.open);
      const refresh=()=>b.textContent=tr(full()?'tree.close':'tree.open');
      nodes.forEach(n=>n.addEventListener('toggle',refresh));
      b.onclick=()=>{const open=!full();for(const n of nodes){n.open=open;disclosures.set(n.dataset.disclosure,open);}refresh();};
      refresh();
    });
    bindIdentityPanels();
    bindVictoryNotifications(app);
    document.querySelector("[data-language]")?.addEventListener("change",e=>setPreference(e.target.value));
    document.querySelectorAll("[data-disclosure]").forEach(el=>el.addEventListener("toggle",()=>disclosures.set(el.dataset.disclosure,el.open)));
    document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", event => {
      event.preventDefault(); navigate(button.dataset.page);
    }));
    document.querySelectorAll("[data-energy]").forEach(button => button.addEventListener("click", async () => {
      const today = todayISO(); context.state.daily[today] ||= {}; context.state.daily[today].energy = Number(button.dataset.energy);
      const key = `energy:${today}`; if (addXP(context.state, 2, "daily check-in", key)) toast(tr("app.2_xp_pour_avoir_pris_un_instant_pour_toi"));
      await context.persist(); render();
    }));
    document.querySelectorAll("[data-mood]").forEach(button => button.addEventListener("click", async () => {
      const today = todayISO(); context.state.daily[today] ||= {}; context.state.daily[today].mood = button.dataset.mood;
      const key = `mood:${today}`; if (addXP(context.state, 2, "daily check-in", key)) toast(tr("app.2_xp_pour_ce_petit_point_avec_toi_meme"));
      await context.persist(); render();
    }));
    document.querySelector("#win-form")?.addEventListener("submit", async event => {
      event.preventDefault(); const fd = new FormData(event.currentTarget); const input = fd.get("win")?.toString().trim();
      if (!input) return;
      event.currentTarget.querySelector('[type="submit"]').disabled=true;
      const [relatedType, relatedId] = String(fd.get("related") || "").split(":");
      const today = todayISO(); context.state.daily[today] ||= {}; context.state.daily[today].wins ||= []; context.state.daily[today].wins.unshift({ text: input, relatedType: relatedId ? relatedType : "", relatedId: relatedId || "" });
      if (addXP(context.state, 5, "victory", newId("win"))) celebrate(tr("app.5_xp_une_victoire_de_plus_dans_ton_livre_d_or"));
      await context.persist(); render();
      void showVictoryNotification();
    });
    document.querySelectorAll("[data-remove-win]").forEach(button => button.addEventListener("click", async () => {
      const wins = context.state.daily[todayISO()]?.wins || []; wins.splice(Number(button.dataset.removeWin), 1); await context.persist(); render();
    }));
    document.querySelectorAll("[data-tool-filter]").forEach(button => button.addEventListener("click", () => {
      const category = button.dataset.toolFilter; const wasActive = button.classList.contains("selected");
      document.querySelectorAll("[data-tool-filter]").forEach(item => item.classList.remove("selected"));
      document.querySelectorAll("[data-categories]").forEach(card => card.hidden = false);
      if (!wasActive) {
        button.classList.add("selected");
        document.querySelectorAll("[data-categories]").forEach(card => card.hidden = !card.dataset.categories.split(" ").includes(category));
      }
    }));
    document.querySelectorAll("[data-capsule-filter]").forEach(button => button.addEventListener("click", () => {
      const category = button.dataset.capsuleFilter; const wasActive = button.classList.contains("selected");
      document.querySelectorAll("[data-capsule-filter]").forEach(item => item.classList.remove("selected"));
      document.querySelectorAll(".capsule-card").forEach(card => card.hidden = false);
      if (!wasActive) {
        button.classList.add("selected");
        document.querySelectorAll(".capsule-card").forEach(card => card.hidden = !card.dataset.categories.split(" ").includes(category));
      }
    }));
    document.querySelectorAll("[data-setting]").forEach(input => input.addEventListener("change", async () => {
      context.state.preferences[input.dataset.setting] = input.checked;
      if (input.dataset.setting === "achievementNotices" && !input.checked) context.clearRewardNotice();
      await context.persist(); input.defaultChecked=input.checked;
      if (input.dataset.setting === "darkMode") { render(); return; }
      toast(input.checked ? tr("app.preference_activee") : tr("app.preference_desactivee"));
    }));
    context.bindRewardInteractions();
    document.querySelector("#resonance-image-input")?.addEventListener("change", event => track(context.addResonanceImages(event)));
    document.querySelector("#weekly-objective-form")?.addEventListener("submit", context.saveWeeklyObjective);
    context.bindScheduleDragInteractions();
    document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", e => {
      if(button.classList.contains("tree-edit"))e.preventDefault();
      if (button.dataset.action === "schedule-action" && context.consumeScheduleClick(button.dataset.id)) return;
      handleAction(button.dataset.action, button.dataset);
    }));
    context.bindReserveReorder();
  }

  function bindModalInteractions() {
    bindEditor(context);
    modalRoot.querySelector("#avatar-form")?.addEventListener("submit",async event=>{
      event.preventDefault();
      const avatar = avatarFor({profile:{avatar:new FormData(event.currentTarget).get("avatar")}});
      if (avatar !== avatarFor(context.state)) recordAchievementEvent(context.state, "personnalisation");
      context.state.profile.avatar=avatar;
      await context.persist();closeModal();render();app.querySelector('[data-action="avatar"]')?.focus({preventScroll:true});
    });
    bindSymbolPicker(modalRoot);
    modalRoot.querySelector("#quick-action")?.addEventListener("submit", async event=>{
      event.preventDefault();
      const title=new FormData(event.currentTarget).get("title").trim(); if(!title)return;
      const action={id:newId("action"),title,status:"unassigned",effort:"S",stoneId:"",stepId:"",weekId:"",plannedDate:"",slot:""};
      context.state.actions.unshift(action); await context.persist();
      if(event.submitter?.value==="plan")context.openSchedule(action);
      else {closeModal();render();toast(tr("audit.captured"));}
    });
    modalRoot.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => handleAction(button.dataset.action, button.dataset)));
    const backdrop = modalRoot.querySelector(".modal-backdrop");
    const card = modalRoot.querySelector(".modal-card");
    backdrop?.addEventListener("click", event => { if (event.target === backdrop) closeModal(); });
    card?.addEventListener("click", event => event.stopPropagation());
    modalRoot.querySelector("#action-form")?.addEventListener("change", event => {
      if (event.target.name === "effort") modalRoot.querySelector("#xxl-note").hidden = event.target.value !== "XXL";
      if (event.target.name === "stoneId") {
        const stepSelect = modalRoot.querySelector('[name="stepId"]');
        const selectedAction = context.state.actions.find(item => item.id === modalRoot.querySelector('[name="id"]')?.value);
        const options = (context.state.steps || []).filter(step => step.stoneId === event.target.value).map(step => `<option value="${escapeHTML(step.id)}" ${selectedAction?.stepId === step.id ? "selected" : ""}>${escapeHTML(step.title)}</option>`).join("");
        stepSelect.innerHTML = `<option value="">${tr("app.rattacher_directement_a_l_identite")}</option>${options}`;
        if (!options) stepSelect.value = "";
      }
    });
    modalRoot.querySelector("#action-form")?.addEventListener("submit", context.saveActionForm);
    modalRoot.querySelector("#stone-form")?.addEventListener("submit", context.saveStoneForm);
    modalRoot.querySelector("#goal-form")?.addEventListener("submit",async e=>{
      e.preventDefault(); const f=new FormData(e.currentTarget), title=f.get('title').trim();
      if(!title)return formError(tr('board.result'));
      const g=context.state.goals.find(x=>x.id===f.get('id'));
      const stone=f.get('stoneId'),pillar=identityPillars(context.state,stone).find(p=>p.id===f.get('pillar'));
      if(!pillar&&!g)return formError(tr('board.choosePillar'));
      const record=g?{...g,title}:{id:newId('goal'),pillarId:pillar.id,title};
      const goals=g?context.state.goals.map(x=>x===g?record:x):[...context.state.goals,record];
      await saveBranch(context,e.currentTarget,{...context.state,goals},record,true,stone);
    });
    const stepForm=modalRoot.querySelector("#step-form");
    stepForm?.addEventListener("submit", context.saveStepForm);
    if(stepForm){
      const {pillarId:pillar,goalId:goal,parentStepId:parent,newGoalTitle:draft}=stepForm.elements;
      const toggle=stepForm.querySelector("[data-new-step-goal]");
      const panel=stepForm.querySelector("#step-new-goal");
      const detachHint=stepForm.querySelector("[data-detached-step-hint]");
      let creating=false, previousParent="";
      function syncGoal(){
        const inherited=Boolean(parent.value);
        const editing=creating&&!inherited;
        toggle.hidden=inherited&&parent.tagName!=="SELECT";
        detachHint.hidden=!editing||!previousParent;
        toggle.textContent=tr(editing?"board.selectExistingGoal":"board.createGoal");
        toggle.setAttribute("aria-expanded",String(editing));
        panel.hidden=!editing;
        draft.disabled=!editing;
        draft.required=editing;
        goal.hidden=editing||inherited;
        goal.disabled=editing||inherited;
        pillar.disabled=inherited;
      }
      toggle.addEventListener("click",()=>{
        creating=!creating;
        if(creating){previousParent=parent.value;parent.value="";}
        else if(previousParent&&!parent.value){parent.value=previousParent;previousParent="";}
        syncGoal();
        (creating?draft:goal.hidden?parent:goal).focus();
      });
      stepForm.addEventListener("change", event=>{
        if(event.target===goal && goal.value) pillar.value=goal.selectedOptions[0].dataset.pillar;
        if(event.target===pillar && goal.value && goal.selectedOptions[0].dataset.pillar!==pillar.value) goal.value="";
        if(event.target===parent){creating=false;previousParent="";syncGoal();}
      });
      syncGoal();
    }
    modalRoot.querySelector("#pillar-form")?.addEventListener("submit", context.savePillarForm);
    modalRoot.querySelector("#vision-form")?.addEventListener("submit", context.saveVisionForm);
    modalRoot.querySelector("#story-form")?.addEventListener("submit", context.saveStoryForm);
    modalRoot.querySelector("#essentials-form")?.addEventListener("submit", context.saveEssentialsForm);
    modalRoot.querySelector("#resonance-form")?.addEventListener("submit", context.saveResonanceForm);
    modalRoot.querySelector("#guides-form")?.addEventListener("submit", context.saveGuidesForm);
    modalRoot.querySelector("#decision-form")?.addEventListener("submit", context.showDecisionResult);
    modalRoot.querySelector("#retro-form")?.addEventListener("submit", context.saveRetro);
    modalRoot.querySelector("#weekly-objective-form")?.addEventListener("submit", context.saveWeeklyObjective);
    modalRoot.querySelector("#schedule-action-form")?.addEventListener("submit", context.saveScheduleAction);
    modalRoot.querySelector("#blocker-form")?.addEventListener("submit", context.saveBlockerChoice);
    modalRoot.querySelector("#custom-tool-form")?.addEventListener("submit", context.saveCustomTool);
    modalRoot.querySelector("#habit-form")?.addEventListener("submit", context.saveHabitForm);
    modalRoot.querySelector("#challenge-form")?.addEventListener("submit", context.saveChallengeForm);
    modalRoot.querySelector("#capsule-form")?.addEventListener("submit", context.saveCapsuleForm);
    modalRoot.querySelectorAll("[data-stone-template]").forEach(button => button.addEventListener("click", () => context.fillStoneTemplate(button.dataset.stoneTemplate)));
  }

  async function handleAction(action, data = {}) {
    if (action === "restore-local-backup") return context.restoreLocalBackup();
    if (action === "project-ai") return context.openProjectAI();
    if (action === "quick-action") return showModal(quickCapture());
    if (action === "resume-week") return showModal(resumeForm(context.state));
    if (action === "archive-item") {
      if(!["stones","pillars","goals"].includes(data.kind))return;
      const item=context.state[data.kind].find(x=>x.id===data.id);if(!item)return;
      if(item.archivedAt)delete item.archivedAt;else item.archivedAt=todayISO();
      if (modalRoot.querySelector("#stone-form,#goal-form,#step-form")) closeModal();
      await context.persist();
      if (data.kind==="stones" && item.archivedAt && context.page.startsWith("identity/")) navigate("cible");
      else render();
      return;
    }
    if (action === "resume-reserve" || action === "resume-drop"){
      const record=previousActions(context.state).find(x=>x.id===data.id);if(!record)return;
      const next={...context.state,actions:context.state.actions.map(x=>x.id===record.id?{...x,status:action==="resume-drop"?"abandoned":(x.stoneId?"reserve":"unassigned"),weekId:"",plannedDate:"",slot:""}:x)};
      const error=editError(context.state,next);if(error)return formError(error);
      context.state=next;await context.persist();render();showModal(resumeForm(context.state));return;
    }
    if (action === "dismiss-return") {
      context.dismissReturn(); render(); app.querySelector('[data-action="quick-action"]')?.focus(); return;
    }
    if (action === "pin-today") {
      const record = context.state.actions.find(a => a.id === data.id);
      if (!record || record.weekId !== getCurrentWeek(context.state).id || !["weekly","done"].includes(record.status)) return;
      const daily = context.state.daily[todayISO()] ||= {};
      if (daily.focusActionId === data.id) delete daily.focusActionId;
      else if (record.status === "weekly") daily.focusActionId = data.id;
      await context.persist(); render();
      (app.querySelector(`[data-action="pin-today"][data-id="${CSS.escape(data.id)}"]`) || app.querySelector('[data-action="new-action"]'))?.focus({preventScroll:true});
      return;
    }
    if (action === "avatar") return showModal(avatarForm(context.state));
    if (action === "filter-pillar") {
      const trigger=app.querySelector(`[data-action="filter-pillar"][data-stone="${CSS.escape(data.stone)}"][data-id="${CSS.escape(data.id)}"]`);
      const value=trigger?.getAttribute("aria-pressed")==="true"?"":data.id;
      setPillarFilter(data.stone,value);render();
      const next=app.querySelector(`[data-action="filter-pillar"][data-stone="${CSS.escape(data.stone)}"][data-id="${CSS.escape(data.id)}"]`);
      next?.focus({preventScroll:true});return;
    }
    if (action === "close-modal") return closeModal();
    if (action === "new-action") return showModal(actionForm(context.state, null, data.stone || "", data.step || ""));
    if (action === "edit-action") return showModal(actionForm(context.state, context.state.actions.find(item => item.id === data.id)));
    if (action === "complete-action") return context.completeAction(data.id);
    if (action === "plan-action") return context.planAction(data.id);
    if (action === "plan-today") return context.planToday(data.id);
    if (action === "schedule-action") {
      const record = context.state.actions.find(item => item.id === data.id);
      if (record) return context.openSchedule(record);
    }
    if (action === "complete-week-action") return context.completeAction(data.id);
    if (action === "new-stone") return showModal(stoneForm());
    if (action === "edit-stone") {
      const selector=`[data-identity-panels="${CSS.escape(data.id)}"]`;
      const section=app.querySelector(selector);
      if(section)setIdentityPanel(section,"");
      const identity=context.state.stones.find(item=>item.id===data.id);
      if(!identity)return;
      const start=getCurrentWeek(context.state).start;
      const completed=context.state.actions.filter(a=>a.stoneId===data.id && a.status==="done" && typeof a.completedAt==="string" && a.completedAt.slice(0,10)>=start).length;
      return showModal(stoneForm(identity,completed));
    }
    if(action==="new-goal"||action==="edit-goal"){
      const goal=context.state.goals.find(g=>g.id===data.id);
      if(action==="edit-goal"&&!goal)return;
      const stone=goal ? context.state.pillars.find(p=>p.id===goal.pillarId)?.stoneId : data.stone;
      const pillars=identityPillars(context.state,stone);
      if(stone&&(pillars.length||goal)) return showModal(goalForm(stone,pillars,data.pillar,goal));
      return;
    }
    if (action === "new-step") return showModal(identityStepForm(context.state, data.stone, null, data.pillar, data.parent, data.goal));
    if (action === "edit-step") return showModal(identityStepForm(context.state, data.stone, context.state.steps.find(item => item.id === data.id)));
    if (action === "new-pillar") return showModal(pillarForm(context.state,data.stone));
    if (action === "edit-pillar") { const p=context.state.pillars.find(p=>p.id===data.id); if(p)return showModal(pillarForm(context.state,p.stoneId,p)); }
    if (action === "delete-step") return context.deleteStep(data.id);
    if (action === "focus-step") { const step=context.state.steps.find(s=>s.id===data.id);const identity=context.state.stones.find(s=>s.id===step?.stoneId);if(identity){identity.nextStepId=step.id;await context.persist();render();toast(tr("app.cette_etape_sera_mise_en_avant_sur_ta_carte"));}return; }
    if (action === "toggle-step") return context.toggleStep(data.id);
    if (action === "check-update") { await context.updates?.check(true); showUpdateStatus(); return; }
    if (action === "reserve-move") return context.moveReserveAction(data.id, Number(data.delta) || 0);
    if (action === "new-admin-stone") return context.createAdminStone();
    if (action === "blocked") return showModal(blockerForm(context.state.actions.find(item => item.id === data.id)));
    if (action === "dismiss-reminder") { context.state.daily[todayISO()] ||= {}; context.state.daily[todayISO()].dismissedReminder = true; context.persist().then(render); }
    if (action === "new-tool") return showModal(customToolForm());
    if (action === "remove-tool") return context.removeTool(data.id);
    if (action === "confirm-import" || action === "merge-import") return context.confirmImport(action === "merge-import");
    if (action === "install-app") return installApp();
    if (action === "edit-vision") return showModal(visionForm(context.state, "vision"));
    if (action === "edit-story") return showModal(visionForm(context.state, "story"));
    if (action === "edit-essentials") { context.resumeDecisionAfterEssentials = data.resumeDecision === "true"; if (context.resumeDecisionAfterEssentials) context.pendingDecisionProposal = modalRoot.querySelector('[name="proposal"]')?.value || ""; return showModal(visionForm(context.state, "essentials")); }
    if (action === "edit-resonance") return showModal(visionForm(context.state, "resonance"));
    if (action === "view-resonance-image") {
      const image = context.state.profile.resonanceImages?.find(item => item.id === data.id);
      if (image) return showModal(modal(tr("app.ce_qui_resonne"), `<div class="vision-lightbox"><img src="${escapeHTML(image.dataUrl)}" alt="${escapeHTML(image.name || tr("app.image_liee_a_ma_vision"))}"></div>`));
    }
    if (action === "edit-guides") return showModal(visionForm(context.state, "guides"));
    if (action === "decision") { context.trackAchievement("outil"); return showModal(decisionForm(context.state)); }
    if (action === "retro") return showModal(retroForm(context.state, data.week || ""));
    if (action === "split-action") return context.splitAction();
    if (action === "breathing") { context.trackAchievement("outil"); return context.startBreathing(); }
    if (action === "past-wins") { context.trackAchievement("outil"); context.trackAchievement("livre"); return context.showPastWins(); }
    if (action === "export") return context.exportData();
    if (action === "import") return context.importData();
    if (action === "reset") return context.resetData();
    if (action === "stone-detail") return context.showStoneDetail(data.id);
    if (action === "new-habit") return showModal(modal(tr("app.ajouter_une_habitude"), habitForm(data.stone ? {linkedStoneId:data.stone} : null, context.state), `<button type="submit" class="button button-primary wide" form="habit-form">${tr("app.ajouter_a_mon_suivi")}</button>`));
    if (action === "edit-habit") {
      const habit=context.state.habits.find(item=>item.id===data.id);
      if(!habit)return;
      return showModal(modal(tr("app.modifier_mon_habitude"),habitForm(habit,context.state),`<button type="submit" class="button button-primary wide" form="habit-form">${tr("app.enregistrer")}</button><button type="button" class="button button-outline" data-action="pause-habit" data-id="${escapeHTML(habit.id)}">${tr(habitPaused(habit,todayISO())?"rhythm.resume":"rhythm.pause")}</button><button type="button" class="button button-outline" data-action="archive-habit" data-id="${escapeHTML(habit.id)}">${tr("app.archiver")}</button>`));
    }
    if(action==="pause-habit")return context.toggleHabitPause(data.id);
    if (action === "archive-habit") return context.archiveHabit(data.id);
    if (action === "habit-filter") { selectHabitFilter(data.id || ""); render(); }
    if (action === "habit-month") { changeHabitMonth(Number(data.offset) || 0); render(); }
    if (action === "habit-date") { selectHabitDate(data.date); render(); }
    if (action === "toggle-habit") return context.handleHabitToggle(data.id);
    if (action === "toggle-habit-history") return context.handleHabitHistoryToggle(data.id, data.date);
    if (action === "new-challenge") {
      if (context.state.challenges.filter(item => item.status === "active").length >= 1) return toast(tr("app.un_seul_defi_actif_a_la_fois_termine_le_ou_mets_le_de_c"), "🎯");
      return showModal(modal(tr("app.choisir_mon_defi"), challengeForm(context.state), `<button class="button button-primary wide" form="challenge-form">${tr("app.lancer_ce_defi")}</button>`));
    }
    if (action === "challenge-template") {
      if (context.state.challenges.filter(item => item.status === "active").length >= 1) return toast(tr("app.un_seul_defi_actif_a_la_fois"), "🎯");
      return showModal(modal(tr("app.personnaliser_mon_defi"), challengeForm(context.state, { title: data.title, description: data.description, targetDays: data.target }), `<button class="button button-primary wide" form="challenge-form">${tr("app.lancer_ce_defi")}</button>`));
    }
    if (action === "challenge-today") return context.handleChallengeDay(data.id);
    if (action === "stop-challenge") return context.handleStopChallenge(data.id);
    if (action === "new-capsule") return showModal(modal(tr("app.ajouter_une_capsule_video"), capsuleForm(), `<button class="button button-primary wide" form="capsule-form">${tr("app.ajouter_a_ma_collection")}</button>`));
    if (action === "edit-capsule") return showModal(modal(tr("app.modifier_la_capsule"), capsuleForm(context.state.capsules.find(item => item.id === data.id)), `<button class="button button-primary wide" form="capsule-form">${tr("app.enregistrer")}</button>`));
    if (action === "mark-capsule") return context.handleCapsuleWatched(data.id);
    if (action === "remove-capsule") return context.removeCapsule(data.id);
    if (action === "remove-resonance-image") return context.removeResonanceImage(data.id);
    if (action === "history-shift") { shiftHistoryDate(Number(data.days) || 0); render(); }
    if (action === "history-date") { selectHistoryDate(data.date); render(); }
    if (action === "edit-weekly-objective") return showModal(weeklyObjectiveForm(context.state));
    if (action === "weekly-objective") return showModal(weeklyObjectiveForm(context.state));
  }

  return { bindPageInteractions, bindModalInteractions, handleAction };
}
