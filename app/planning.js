import {readDeps} from './project-editor.js';
import { tr } from "../i18n.js";
import { blockers, editError, scheduleIssue } from "../identity.js";
import { addXP, levelFor, milestoneFor, pointsForAction } from "../gamification.js";
import { getCurrentWeek, newId, todayISO } from "../data.js";
import { modal, scheduleActionForm } from "../views.js";
import { canPlaceInTimeSlot } from "../planning.js";

export function createPlanningController(context) {
  const { celebrate, closeModal, escapeHTML, formError, modalRoot, navigate, render, showModal, toast } = context;

  let schedulePointerDrag = null;

  let suppressScheduleClick = "";

  let schedulePointerListenersBound = false;

  function bindReserveReorder() {
    const rows = [...document.querySelectorAll("[data-reserve-id]")];
    let dragged = "";
    rows.forEach(row => {
      row.addEventListener("dragstart", event => { dragged = row.dataset.reserveId; row.classList.add("is-dragging"); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", dragged); });
      row.addEventListener("dragend", () => { dragged = ""; rows.forEach(item => item.classList.remove("is-dragging", "is-drop-target")); });
      row.addEventListener("dragover", event => { if (!dragged || dragged === row.dataset.reserveId) return; event.preventDefault(); row.classList.add("is-drop-target"); });
      row.addEventListener("dragleave", () => row.classList.remove("is-drop-target"));
      row.addEventListener("drop", async event => {
        event.preventDefault();
        const ids = rows.map(item => item.dataset.reserveId);
        const from = ids.indexOf(dragged); const to = ids.indexOf(row.dataset.reserveId);
        if (from < 0 || to < 0 || from === to) return;
        ids.splice(to, 0, ids.splice(from, 1)[0]);
        context.state.reserveOrder = ids; await context.persist(); render();
      });
    });
  }

  function bindScheduleDragInteractions() {
    document.querySelectorAll("[data-drag-action]").forEach(handle => handle.addEventListener("pointerdown", event => {
      if (event.button !== undefined && event.button !== 0) return;
      schedulePointerDrag = { id: handle.dataset.dragAction, pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    }));
    if (schedulePointerListenersBound) return;
    schedulePointerListenersBound = true;
    document.addEventListener("pointermove", event => {
      const drag = schedulePointerDrag;
      if (!drag || drag.pointerId !== event.pointerId) return;
      if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 9) return;
      drag.active = true;
      event.preventDefault();
      document.body.classList.add("schedule-dragging");
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-week-slot]");
      document.querySelectorAll("[data-week-slot]").forEach(slot => {
        const action = context.state.actions.find(item => item.id === drag.id);
        const canPlace = action && canPlaceInTimeSlot(context.state.actions, { ...action, plannedDate: slot.dataset.date, slot: slot.dataset.slot });
        slot.classList.toggle("is-drop-target", slot === target && Boolean(canPlace));
        slot.classList.toggle("is-drop-blocked", slot === target && !canPlace);
      });
    }, { passive: false });
    const finishDrag = async event => {
      const drag = schedulePointerDrag;
      if (!drag || drag.pointerId !== event.pointerId) return;
      schedulePointerDrag = null;
      document.body.classList.remove("schedule-dragging");
      document.querySelectorAll("[data-week-slot]").forEach(slot => slot.classList.remove("is-drop-target", "is-drop-blocked"));
      if (!drag.active) return;
      event.preventDefault();
      suppressScheduleClick = drag.id;
      setTimeout(() => { if (suppressScheduleClick === drag.id) suppressScheduleClick = ""; }, 700);
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-week-slot]");
      if (target) await scheduleActionInSlot(drag.id, target.dataset.date, target.dataset.slot);
    };
    document.addEventListener("pointerup", finishDrag);
    document.addEventListener("pointercancel", event=>{
      if(schedulePointerDrag?.pointerId!==event.pointerId)return;
      schedulePointerDrag=null;
      document.body.classList.remove("schedule-dragging");
      for(const slot of document.querySelectorAll("[data-week-slot]"))slot.classList.remove("is-drop-target","is-drop-blocked");
    });
  }

  async function completeAction(id) {
    const action = context.state.actions.find(item => item.id === id);
    if (!action || action.status === "done") return;
    const blocked = blockers(context.state, action);
    if (blocked.length) { render(); return toast(`${tr("app.termine_d_abord_1", blocked.map(b=>escapeHTML(b.title)).join(" · "))}`, "🔒"); }
    const before = context.previousBadges();
    const previousLevel = levelFor(context.state.xp.total).level;
    action.status = "done"; action.completedAt = new Date().toISOString();
    const points = pointsForAction(action); addXP(context.state, points, "action", id);
    const currentLevel = levelFor(context.state.xp.total).level;
    const badge = context.newBadgeMessage(before);
    const message = [currentLevel > previousLevel ? `${tr("app.niveau_1_atteint", currentLevel)}` : "", context.state.daily[todayISO()]?.focusActionId === id ? tr("rhythm.focusDone", escapeHTML(action.title)) : "",
      milestoneFor(context.state, action), `${tr("app.1_xp", points)}`, badge].filter(Boolean).join(" · ");
    await context.persist({milestoneFamily:"actions"}); render(); celebrate(message);
  }

  async function saveWeeklyObjective(event) {
    event.preventDefault();
    const week = getCurrentWeek(context.state);
    week.objective = new FormData(event.currentTarget).get("objective").trim();
    await context.persist(); closeModal(); render(); toast(tr("app.le_cap_prioritaire_de_la_semaine_est_enregistre"), "🎯");
  }

  function openSchedule(action) {
    const week=getCurrentWeek(context.state);
    const issue=scheduleIssue(context.state,{...action,weekId:week.id,plannedDate:week.end,slot:'evening'});
    if(issue?.prerequisiteId && (!context.state.actions.find(a=>a.id===issue.prerequisiteId)?.plannedDate || context.state.actions.find(a=>a.id===issue.prerequisiteId)?.weekId!==week.id)) {
      showModal(modal(tr("app.planifier_le_prealable"),`<p>${escapeHTML(issue.message)}</p><p>${tr("app.tu_pourras_ensuite_placer_1_apres_lui_dans_la_meme_sema", escapeHTML(action.title))}</p>`,`<button class="button button-primary" data-action="plan-action" data-id="${escapeHTML(issue.prerequisiteId)}">${tr("app.planifier_d_abord_l_action_prealable")}</button>`));return;
    }
    showModal(scheduleActionForm(context.state,action));
    if(issue)formError(issue.message);
  }

  async function planAction(id) {
    const action=context.state.actions.find(a=>a.id===id);if(!action)return;
    openSchedule(action);
  }

  async function planToday(id) {
    const action=context.state.actions.find(a=>a.id===id);if(action)openSchedule({...action,plannedDate:todayISO()});
  }

  async function scheduleActionInSlot(id, date, slot) {
    const action = context.state.actions.find(item => item.id === id);
    if (!action || action.status === "done") return false;
    const week = getCurrentWeek(context.state);
    if (!date || date < week.start || date > week.end || typeof slot !== "string") return false;
    if (!canPlaceInTimeSlot(context.state.actions, { ...action, plannedDate: date, slot })) {
      toast(tr("app.ce_creneau_contient_deja_une_action_de_taille_superieur"), "🧭");
      return false;
    }
    const candidate={...action,status:"weekly",weekId:week.id,plannedDate:date,slot};
    const next={...context.state,actions:context.state.actions.map(a=>a.id===id?candidate:a)};
    const issue=scheduleIssue(next,candidate);
    const error=issue?.message || editError(context.state,next);
    if(error){formError(error);return false;}
    action.status = "weekly";
    action.weekId = week.id;
    action.plannedDate = date;
    action.slot = slot;
    await context.persist();
    render();
    toast(`${tr("app.1_est_place_dans_ton_planning", escapeHTML(action.title))}`, "🗓️");
    return true;
  }

  async function saveScheduleAction(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (await scheduleActionInSlot(formData.get("id"), formData.get("date"), formData.get("slot"))) closeModal();
  }

  async function saveActionForm(event) {
    event.preventDefault(); const form = event.currentTarget; const fd = new FormData(form); const id = fd.get("id");
    const existing = context.state.actions.find(item => item.id === id);
    const shouldSplit = Boolean(context.pendingAction?.split && !existing);
    const inWeek = fd.get("inWeek") === "yes";
    const week = getCurrentWeek(context.state); let stoneId = fd.get("stoneId") || null;
    const stepId = fd.get("stepId") || "";
    if (stepId) {
      const step = context.state.steps.find(item => item.id === stepId);
      if (!step) { toast(tr("app.cette_etape_n_existe_plus_choisis_une_identite_ou_une_a"), "🎯"); return; }
      stoneId = step.stoneId;
    }
    const slot = fd.get("slot") || "";
    const plannedDate = fd.get("plannedDate") || "";
    if (inWeek && slot && !plannedDate) { toast(tr("app.choisis_un_jour_pour_placer_ce_focus_dans_ta_journee"), "📅"); return; }
    if (inWeek && plannedDate && (plannedDate < week.start || plannedDate > week.end)) { toast(tr("app.choisis_un_jour_dans_cette_semaine"), "📅"); return; }
    if (inWeek && plannedDate && existing?.status !== "done") {
      if (!canPlaceInTimeSlot(context.state.actions, { id, effort: fd.get("effort") || "M", plannedDate, slot })) { toast(tr("app.ce_creneau_contient_deja_une_action_de_taille_superieur"), "🧭"); return; }
    }
    const record = { ...(existing || {}), ...readDeps(form.querySelector('[data-deps]'),'action'), id: existing?.id || newId("action"), title: fd.get("title").trim(), stoneId, stepId, effort: fd.get("effort") || "M", criteria: fd.get("criteria").trim(), cue: String(fd.get("cue") || "").trim().slice(0,120), slot: inWeek ? slot : "", plannedDate: inWeek ? plannedDate : "", status: inWeek ? "weekly" : (stoneId ? "reserve" : "unassigned"), weekId: inWeek ? week.id : "" };
    if(existing?.status === 'done') { record.status='done';record.weekId=existing.weekId;record.plannedDate=existing.plannedDate;record.slot=existing.slot; }
    const preview={...context.state,actions:existing?context.state.actions.map(a=>a.id===record.id?record:a):[...context.state.actions,record]};
    const error=editError(context.state,preview);if(error){formError(error);return;}
    if(record.status==='weekly'){const issue=scheduleIssue(preview,record);if(issue){formError(issue.message);return;}}
    if (existing) Object.assign(existing, record);
    else if (shouldSplit) {
      const lines = fd.get("criteria").split("\n").map(line => line.replace(/^\s*\d+[.)-]?\s*/, "").trim()).filter(Boolean).slice(0, 5);
      if (lines.length < 2) { toast(tr("app.ajoute_au_moins_deux_etapes_une_par_ligne"), "🪨"); return; }
      context.pendingAction = null;
      record.status = "split"; record.weekId = ""; record.slot = ""; context.state.actions.unshift(record);
      for (const title of lines) context.state.actions.unshift({ id: newId("action"), title, stoneId, stepId, effort: record.effort === "XXL" ? "M" : record.effort, criteria: "", slot: "", status: stoneId ? "reserve" : "unassigned", weekId: "", parentId: record.id, dependsOnActionIds:record.dependsOnActionIds,dependsOnActionId:record.dependsOnActionId || "" });
    } else { context.pendingAction = null; context.state.actions.unshift(record); }
    await context.persist(); closeModal(); render(); toast(shouldSplit ? tr("app.action_decoupee_en_etapes_plus_petites") : existing ? tr("app.micro_action_mise_a_jour") : tr("app.micro_action_ajoutee_a_ton_chemin"), "✨");
  }

  async function moveReserveAction(id, delta) {
    const list = context.state.actions.filter(action => ["reserve","unassigned"].includes(action.status));
    const order = (context.state.reserveOrder || []).filter(item => list.some(action => action.id === item));
    for (const action of list) if (!order.includes(action.id)) order.push(action.id);
    const index = order.indexOf(id); const target = index + delta;
    if (index < 0 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    context.state.reserveOrder = order; await context.persist(); render();
  }

  function splitRecord(action, source = "blocker") {
    action.status = "split"; action.weekId = ""; action.slot = ""; action.plannedDate = "";
    const childEffort = action.effort === "XXL" ? "L" : action.effort === "XL" ? "M" : "S";
    const children = [1, 2].map(number => ({
      id: newId("action"), title: `${tr("app.1_etape_2", action.title, number)}`, stoneId: action.stoneId, stepId: action.stepId || "",
      effort: childEffort, criteria: "", slot: "", plannedDate: "", status: "reserve", weekId: "", parentId: action.id,
      dependsOnActionIds:action.dependsOnActionIds,dependsOnActionId: action.dependsOnActionId || "", splitSource: source
    }));
    children[1].dependsOnActionId=children[0].id;
    context.state.actions.unshift(...children);
  }

  async function saveBlockerChoice(event) {
    event.preventDefault(); const fd = new FormData(event.currentTarget); const action = context.state.actions.find(item => item.id === fd.get("id"));
    if (!action) return;
    const before=structuredClone(context.state);
    const choice = event.submitter?.value || "reserve"; action.blockerReason = fd.get("reason").trim();
    if (choice === "reduce") {
      const order = ["S", "M", "L", "XL", "XXL"]; const index = order.indexOf(action.effort); action.effort = order[Math.max(index - 1, 0)];
      toast(tr("app.effort_reajuste_tu_peux_reprendre_a_ton_rythme"), "🌱");
    } else if (choice === "split") {
      splitRecord(action); toast(tr("app.deux_etapes_plus_legeres_ont_rejoint_ta_reserve"), "🪨");
    } else if (choice === "reserve") {
      action.status = "reserve"; action.weekId = ""; action.slot = ""; action.plannedDate = ""; toast(tr("app.action_remise_dans_ta_reserve_sans_penalite"), "🌿");
    } else {
      toast(tr("app.action_gardee_dans_ton_cap_tu_peux_demander_de_l_aide_o"), "🧭");
    }
    const error=editError(before,context.state);if(error){context.state=before;formError(error+` ${tr("app.reorganise_d_abord_les_actions_qui_en_dependent")}`);return;}
    await context.persist(); closeModal(); render();
  }

  function splitAction() {
    const title = modalRoot.querySelector('[name="title"]')?.value || "";
    context.pendingAction = { split: true };
    modalRoot.querySelector('[name="effort"][value="L"]') && (modalRoot.querySelector('[name="effort"][value="L"]').checked = true);
    const criteria = modalRoot.querySelector('[name="criteria"]');
    if (criteria && !criteria.value) criteria.value = `${tr("app.1_premiere_etape_de_1_2_etape_suivante_3_finaliser_et_v", title)}`;
    modalRoot.querySelector("#xxl-note").innerHTML = tr("app.ajuste_ces_etapes_une_par_ligne_a_l_enregistrement_chac");
    if (criteria) criteria.placeholder = tr("app.une_etape_par_ligne");
    toast(tr("app.ajuste_les_etapes_puis_enregistre_pour_creer_les_micro"), "🪨");
  }

  async function saveRetro(event) {
    event.preventDefault(); const original=structuredClone(context.state); const fd = new FormData(event.currentTarget); const week = context.state.weeks.find(item => item.id === fd.get("weekId")) || getCurrentWeek(context.state); const summary = { mirror: fd.get("mirror").trim(), closedAt: new Date().toISOString(), decisions: {} };
    const before = context.previousBadges();
    const retroWin = fd.get("win")?.trim();
    if (retroWin) { context.state.daily[todayISO()] ||= {}; context.state.daily[todayISO()].wins ||= []; context.state.daily[todayISO()].wins.unshift(retroWin); addXP(context.state, 5, "retro victory", week.id); }
    for (const action of context.state.actions.filter(a => a.weekId === week.id && a.status !== "done")) {
      const decision = fd.get(`remaining-${action.id}`) || "reserve"; const reason = fd.get(`reason-${action.id}`) || ""; summary.decisions[action.id] = { decision, reason };
      action.blockerReason = reason;
      if (decision === "drop") { action.status = "abandoned"; action.weekId = ""; }
      else if (decision === "split") splitRecord(action, "retro");
      else { action.status = "reserve"; action.weekId = ""; action.slot = ""; action.blockerReason = reason; }
    }
    const dependencyProblem=editError(original,context.state);if(dependencyProblem){context.state=original;formError(dependencyProblem);return;}
    if (fd.has("saveSouvenir")) {
      const completed = context.state.actions.filter(a => a.weekId === week.id && a.status === "done");
      summary.souvenir = { completed: completed.length, actionTitles: completed.slice(0,4).map(a => a.title), win: retroWin || week.retro?.souvenir?.win || "" };
    }
    week.retro = summary; addXP(context.state, 15, "retro", week.id); const badge = context.newBadgeMessage(before); await context.persist(); closeModal(); navigate("week"); celebrate([tr("app.cap_cloture_15_xp_pour_avoir_pris_du_recul"), badge].filter(Boolean).join(" · "));
  }

  function consumeScheduleClick(id) {
    if (suppressScheduleClick !== id) return false;
    suppressScheduleClick = "";
    return true;
  }

  return { consumeScheduleClick, bindReserveReorder, bindScheduleDragInteractions, completeAction, saveWeeklyObjective, openSchedule, planAction, planToday, saveScheduleAction, saveActionForm, moveReserveAction, saveBlockerChoice, splitAction, saveRetro };
}
