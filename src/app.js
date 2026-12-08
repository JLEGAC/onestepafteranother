import { collectAchievements, recordAchievementEvent, recordOpening } from "./rewards/achievements.js";
import { createRewardAccess } from "./rewards/rewards.js";
import { createRewardHost } from "./rewards/reward-host.js";
import {applyAppearance, themeAvailable} from "./appearance.js";
import { quickCapture, resumeForm, bindSearch, previousActions } from "./journey.js";
import { modalController } from "./ui/modal-focus.js";
import { MAX_BACKUP_BYTES } from "./backup-validation.js";
import { setPreference, tr, formatLocale } from "./i18n.js";
import { mergeSnapshots,checkRestore } from "./cloud/restore.js";
import { dropboxConnected,dropboxMode,safetyCopy } from "./cloud/dropbox.js";
import { discovery } from "./ui/discovery.js";
let guide;
import { bindSymbolPicker, symbolFields, symbolMark } from "./ui/symbol-picker.js";
import { isAdminSpace, setPillarFilter, goalForm, pillarForm, identityStepForm } from "./identity-views.js";
import { blockers, dependencyError, editError, scheduleIssue, stepDone, stepActions } from "./identity.js";
import { addXP, badgesFor, levelFor, milestoneFor, pointsForAction, themeRewards } from "./gamification.js";
import { createInitialState, exportObject, getCurrentWeek, loadState, newId, saveState, stoneProgress, todayISO, validateImport } from "./data.js";
import { avatarFor, avatarForm, actionForm, appShell, blockerForm, customToolForm, decisionForm, modal, retroForm, scheduleActionForm, selectHistoryDate, shiftHistoryDate, stoneForm, stepForm, visionForm, weeklyObjectiveForm } from "./views.js";
import { changeHabitMonth, selectHabitDate, selectHabitFilter, habitForm, challengeForm, capsuleForm } from "./engagement-views.js";
import { createChallenge, expireChallenges, markCapsuleWatched, markChallengeDay, stopChallenge, toggleHabit, toggleHabitHistory } from "./engagement.js";
import { canPlaceInTimeSlot } from "./planning.js";

import { backupRecord, flushWrites, pendingWrites, scope } from "./local-store.js";

import { initDropboxUI } from "./cloud/dropbox-ui.js";
import { initUpdates } from "./pwa/updates.js";
let dropboxUI, updates;
const disclosures = new Map();
const operations = new Set();
function track(promise) { operations.add(promise); promise.then(()=>operations.delete(promise),()=>operations.delete(promise)); return promise; }
async function flushAll() { await Promise.all([...operations]); await flushWrites(); }
let state = await loadState();
if (expireChallenges(state)) await saveState(state);
let page = location.hash.slice(1) || "home";
let pendingAction = null;
let pendingImport = null;
let soundCtx = null;
let installPrompt = window.upaInstallEvent || null;
let resumeDecisionAfterEssentials = false;
let schedulePointerDrag = null;
let suppressScheduleClick = "";
let schedulePointerListenersBound = false;
let pendingDecisionProposal = "";

const app = document.querySelector("#app");
const modalRoot = document.querySelector("#modal-root");
const sheet = modalController(modalRoot,closeModal);
const toastRoot = document.querySelector("#toast-root");
const rewardAccess = createRewardAccess();
const rewardHost = createRewardHost({ root: modalRoot, modal, show: showModal });
let rewardThemePreview = "";

function drawAppearance() {
  if (rewardThemePreview) {
    applyAppearance({ ...state.preferences, theme: rewardThemePreview }, { persist: false });
  } else applyAppearance(state.preferences, { persist: !rewardAccess.active() });
}

function render() {
  drawAppearance();
  const oldBoard=app.querySelector(".identity-board");
  const boardX=oldBoard?.scrollLeft || 0;
  const previousIdentity=app.querySelector("[data-identity-select]")?.value;
  app.innerHTML = appShell(state, page, rewardAccess.active());
  if (installPrompt && page === "home" && !window.matchMedia("(display-mode: standalone)").matches) {
    const banner = document.createElement("div");
    banner.className = "install-banner";
    banner.innerHTML = `<span>📲</span><span><b>${tr("app.emporte_ton_cap_avec_toi")}</b><small>${tr("app.installe_l_application_sur_ton_telephone")}</small></span><button class="button button-primary button-small" data-action="install-app">${tr("app.installer")}</button>`;
    document.querySelector("#page-content").prepend(banner);
  }
  document.querySelectorAll("[data-disclosure]").forEach(el=>{if(disclosures.has(el.dataset.disclosure))el.open=disclosures.get(el.dataset.disclosure);});
  const board=app.querySelector(".identity-board"); if(board)board.scrollLeft=boardX;
  bindSearch(app,state);
  app.querySelector("#journey-results")?.addEventListener("click",event=>{
    const button=event.target.closest("[data-search-id]"); if(!button)return;
    const id=button.dataset.searchId;
    if(button.dataset.searchKind==="action")return handleAction("edit-action",{id});
    const goal=state.goals.find(x=>x.id===id),pillar=state.pillars.find(x=>x.id===goal?.pillarId);
    if(goal?.archivedAt || pillar?.archivedAt){navigate("archive");return;}
    if(pillar){setPillarFilter(pillar.stoneId,"");disclosures.set(pillar.id,true);disclosures.set(id,true);navigate("identity/"+encodeURIComponent(pillar.stoneId));const target=[...app.querySelectorAll("details.board-goal")].find(x=>x.dataset.disclosure===id)?.querySelector("summary");target?.focus();target?.scrollIntoView({block:"center"});}
  });
  const switcher=app.querySelector("[data-identity-select]");
  if(switcher && previousIdentity && [...switcher.options].some(o=>o.value===previousIdentity))switcher.value=previousIdentity;
  if(switcher && board){
    const offsets=()=>Array.from(board.children,c=>c.offsetLeft-board.firstElementChild.offsetLeft);
    switcher.onchange=()=>board.scrollTo({left:offsets()[switcher.selectedIndex]||0,behavior:"instant"});
    board.addEventListener("scroll",()=>{
      let distance=Infinity, nearest=0;
      offsets().forEach((left,index)=>{const d=Math.abs(board.scrollLeft-left);if(d<distance){nearest=index;distance=d;}});
      switcher.selectedIndex=nearest;
    },{passive:true});
  }
  bindPageInteractions();
  showUpdateStatus();

  dropboxUI?.draw();
  guide?.refresh();
}

function setRoute(next) {
  const wasPreview = rewardAccess.active();
  if (page !== next && page === "rewards") closeModal();
  rewardAccess.route(next);
  page = next;
  if (!wasPreview) trackAchievement("espaces", next.startsWith("identity/") ? "cible" : next);
  if (!wasPreview && next === "wins") trackAchievement("livre");
}

function navigate(next, replace = false) {
  setRoute(next);
  if(location.hash===`#${next}`)replace=true;
  const url = `#${next}`;
  if (replace) history.replaceState({ page }, "", url); else history.pushState({ page }, "", url);
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
  document.querySelector("#page-content")?.focus({preventScroll:true});
}

function clearRewardModal() {
  rewardHost.clear();
  if (rewardThemePreview) {
    rewardThemePreview = "";
    applyAppearance(state.preferences, { persist: false });
  }
}

function showModal(html) {
  clearRewardModal();
  sheet.show(html);
  bindModalInteractions();
}

function closeModal() { clearRewardModal(); sheet.close(); pendingAction = null; }

function toast(message, emoji = "✨") {
  toastRoot.innerHTML = `<div class="toast"><span>${emoji}</span>${message}</div>`;
  window.setTimeout(() => { toastRoot.innerHTML = ""; }, 3200);
}

function celebrate(message) {
  toast(message, "🎉");
  if (state.preferences.reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.className = "confetti-layer";
  for (let i = 0; i < 34; i++) {
    const bit = document.createElement("i");
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.animationDelay = `${Math.random() * 450}ms`;
    bit.style.setProperty("--spin", `${Math.random() * 500 - 250}deg`);
    layer.append(bit);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1900);
  if (state.preferences.sound) playChime();
}

function playChime() {
  try {
    soundCtx ||= new AudioContext();
    [523, 659, 784].forEach((frequency, i) => {
      const oscillator = soundCtx.createOscillator();
      const gain = soundCtx.createGain();
      oscillator.frequency.value = frequency;
      oscillator.type = "sine";
      gain.gain.setValueAtTime(0.001, soundCtx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.07, soundCtx.currentTime + i * 0.09 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, soundCtx.currentTime + i * 0.09 + 0.22);
      oscillator.connect(gain); gain.connect(soundCtx.destination);
      oscillator.start(soundCtx.currentTime + i * 0.09); oscillator.stop(soundCtx.currentTime + i * 0.09 + 0.24);
    });
  } catch { /* audio remains optional */ }
}

let achievementTimer;
let achievementMessages = [];
async function persist() {
  const gained = collectAchievements(state);
  await saveState(state);
  if (gained.length && state.preferences.achievementNotices !== false) {
    achievementMessages.push(...gained);
    clearTimeout(achievementTimer);
    achievementTimer = setTimeout(() => {
      const gained = achievementMessages.splice(0);
      const note = document.querySelector("#achievement-notice");
      note.textContent = gained.length === 1 ? tr("rewards.unlocked", gained[0].title) : tr("rewards.many", gained.length);
      achievementTimer = setTimeout(() => { note.textContent = ""; }, 4200);
    }, 250);
  }
}
function trackAchievement(type, value) {
  if (!rewardAccess.active() && recordAchievementEvent(state, type, value)) return track(persist());
}
function trackTheme(theme) {
  recordAchievementEvent(state, "ambiances", theme);
  recordAchievementEvent(state, "personnalisation");
}

function bindPageInteractions() {
  const notify=app.querySelector('[data-victory-notify]');
  if(notify)notify.onchange=async()=>{
    try{if(notify.checked&&await Notification.requestPermission()!=="granted"){notify.checked=false;toast(tr("notify.denied"));}}
    catch{notify.checked=false;toast(tr("notify.denied"));}
    localStorage.setItem("upa-victory-alerts",notify.checked?"yes":"no");
  };
  document.querySelector("[data-language]")?.addEventListener("change",e=>setPreference(e.target.value));
  document.querySelectorAll("[data-disclosure]").forEach(el=>el.addEventListener("toggle",()=>disclosures.set(el.dataset.disclosure,el.open)));
  document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", event => {
    event.preventDefault(); navigate(button.dataset.page);
  }));
  document.querySelectorAll("[data-energy]").forEach(button => button.addEventListener("click", async () => {
    const today = todayISO(); state.daily[today] ||= {}; state.daily[today].energy = Number(button.dataset.energy);
    const key = `energy:${today}`; if (addXP(state, 2, "daily check-in", key)) toast(tr("app.2_xp_pour_avoir_pris_un_instant_pour_toi"));
    await persist(); render();
  }));
  document.querySelectorAll("[data-mood]").forEach(button => button.addEventListener("click", async () => {
    const today = todayISO(); state.daily[today] ||= {}; state.daily[today].mood = button.dataset.mood;
    const key = `mood:${today}`; if (addXP(state, 2, "daily check-in", key)) toast(tr("app.2_xp_pour_ce_petit_point_avec_toi_meme"));
    await persist(); render();
  }));
  document.querySelector("#win-form")?.addEventListener("submit", async event => {
    event.preventDefault(); const fd = new FormData(event.currentTarget); const input = fd.get("win")?.toString().trim();
    if (!input) return;
    event.currentTarget.querySelector('[type="submit"]').disabled=true;
    const [relatedType, relatedId] = String(fd.get("related") || "").split(":");
    const today = todayISO(); state.daily[today] ||= {}; state.daily[today].wins ||= []; state.daily[today].wins.unshift({ text: input, relatedType: relatedId ? relatedType : "", relatedId: relatedId || "" });
    if (addXP(state, 5, "victory", newId("win"))) celebrate(tr("app.5_xp_une_victoire_de_plus_dans_ton_livre_d_or"));
    await persist(); render();
    if(localStorage.getItem("upa-victory-alerts")==="yes" && globalThis.Notification?.permission==="granted"){
      navigator.serviceWorker?.getRegistration().then(r=>r?.showNotification(tr("notify.win"),{body:tr("notify.body"),icon:new URL("shortcut-wins.png",document.baseURI).href,tag:"upa-victory"})).catch(()=>{});
    }
  });
  document.querySelectorAll("[data-remove-win]").forEach(button => button.addEventListener("click", async () => {
    const wins = state.daily[todayISO()]?.wins || []; wins.splice(Number(button.dataset.removeWin), 1); await persist(); render();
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
    state.preferences[input.dataset.setting] = input.checked;
    await persist(); input.defaultChecked=input.checked;
    if (input.dataset.setting === "darkMode") { render(); return; }
    toast(input.checked ? tr("app.preference_activee") : tr("app.preference_desactivee"));
  }));
  app.querySelector('[data-theme-setting][value="forest"]')?.addEventListener("click", () => {
    if (rewardAccess.pressForest()) render();
  });
  app.querySelectorAll("[data-open-reward]").forEach(button => button.addEventListener("click", () => {
    if (page === "rewards") rewardHost.open(button.dataset.openReward, levelFor(state.xp.total).level, rewardAccess.active(), {
      opened: () => trackAchievement("spirograph"),
      creation: signature => trackAchievement("rosaces", signature)
    });
  }));
  app.querySelectorAll("[data-preview-theme]").forEach(button => button.addEventListener("click", () => {
    if (page !== "rewards" || !rewardAccess.active()) return;
    const theme = themeRewards.find(item => item.id === button.dataset.previewTheme);
    if (!theme) return;
    showModal(modal(theme.name, `<div class="reward-theme-sample"><b>${tr("rewards.preview")}</b><p>${tr("rewards.themeNote")}</p></div>`, "", tr("rewards.close")));
    rewardThemePreview = theme.id;
    drawAppearance();
  }));
  app.querySelectorAll("[data-reward-jump]").forEach(button => button.onclick = () => {
    const target = document.getElementById(button.dataset.rewardJump);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"start"});
  });
  const badgeFilter = app.querySelector("[data-badge-filter]");
  badgeFilter?.addEventListener("change", () => {
    let count = 0;
    for (const card of app.querySelectorAll("[data-badge-status]")) {
      card.hidden = badgeFilter.value !== "all" && badgeFilter.value !== card.dataset.badgeStatus;
      if (!card.hidden) count++;
    }
    for (const group of app.querySelectorAll("[data-badge-family]")) group.hidden = !group.querySelector("[data-badge-status]:not([hidden])");
    const teaser = app.querySelector("[data-secret-teaser]");
    if (teaser) teaser.hidden = badgeFilter.value === "earned";
    app.querySelector("[data-badge-empty]").hidden = count !== 0 || Boolean(teaser && !teaser.hidden);
  });
  app.querySelector("[data-theme-select]")?.addEventListener("change",async event=>{
    const theme=themeRewards.find(t=>t.id===event.currentTarget.value);
    if(!theme||!themeAvailable(theme,state)||theme.id===state.preferences.theme)return;
    state.preferences.theme=theme.id;trackTheme(theme.id);applyAppearance(state.preferences);await persist();
  });
  document.querySelectorAll("[data-theme-setting]").forEach(input => input.addEventListener("change", async () => {
    const theme = themeRewards.find(item => item.id === input.value);
    if (!theme || !themeAvailable(theme,state) || theme.id === state.preferences.theme) return;
    state.preferences.theme = theme.id; trackTheme(theme.id); await persist(); render(); celebrate(`${tr("app.ambiance_1_activee", theme.name)}`);
  }));
  document.querySelector("#resonance-image-input")?.addEventListener("change", event => track(addResonanceImages(event)));
  document.querySelector("#weekly-objective-form")?.addEventListener("submit", saveWeeklyObjective);
  bindScheduleDragInteractions();
  document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => {
    if (button.dataset.action === "schedule-action" && suppressScheduleClick === button.dataset.id) { suppressScheduleClick = ""; return; }
    handleAction(button.dataset.action, button.dataset);
  }));
  bindReserveReorder();
}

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
      state.reserveOrder = ids; await persist(); render();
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
      const action = state.actions.find(item => item.id === drag.id);
      const canPlace = action && canPlaceInTimeSlot(state.actions, { ...action, plannedDate: slot.dataset.date, slot: slot.dataset.slot });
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

function bindModalInteractions() {
  modalRoot.querySelector("#avatar-form")?.addEventListener("submit",async event=>{
    event.preventDefault();
    const avatar = avatarFor({profile:{avatar:new FormData(event.currentTarget).get("avatar")}});
    if (avatar !== avatarFor(state)) recordAchievementEvent(state, "personnalisation");
    state.profile.avatar=avatar;
    await persist();closeModal();render();app.querySelector('[data-action="avatar"]')?.focus({preventScroll:true});
  });
  bindSymbolPicker(modalRoot);
  modalRoot.querySelector("#quick-action")?.addEventListener("submit", async event=>{
    event.preventDefault();
    const title=new FormData(event.currentTarget).get("title").trim(); if(!title)return;
    const action={id:newId("action"),title,status:"unassigned",effort:"S",stoneId:"",stepId:"",weekId:"",plannedDate:"",slot:""};
    state.actions.unshift(action); await persist();
    if(event.submitter?.value==="plan")openSchedule(action);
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
      const selectedAction = state.actions.find(item => item.id === modalRoot.querySelector('[name="id"]')?.value);
      const options = (state.steps || []).filter(step => step.stoneId === event.target.value).map(step => `<option value="${escapeHTML(step.id)}" ${selectedAction?.stepId === step.id ? "selected" : ""}>${escapeHTML(step.title)}</option>`).join("");
      stepSelect.innerHTML = `<option value="">${tr("app.rattacher_directement_a_l_identite")}</option>${options}`;
      if (!options) stepSelect.value = "";
    }
  });
  modalRoot.querySelector("#action-form")?.addEventListener("submit", saveActionForm);
  modalRoot.querySelector("#stone-form")?.addEventListener("submit", saveStoneForm);
  modalRoot.querySelector("#goal-form")?.addEventListener("submit",async e=>{
    e.preventDefault(); const f=new FormData(e.currentTarget), title=f.get('title').trim();
    if(!title)return formError(tr('board.result'));
    const g=state.goals.find(x=>x.id===f.get('id'));
    if(g)g.title=title;else state.goals.push({id:newId('goal'),pillarId:f.get('pillar'),title});
    await persist();closeModal();render();
  });
  modalRoot.querySelector("#step-form")?.addEventListener("submit", saveStepForm);
  modalRoot.querySelector("#pillar-form")?.addEventListener("submit", savePillarForm);
  modalRoot.querySelector("#vision-form")?.addEventListener("submit", saveVisionForm);
  modalRoot.querySelector("#story-form")?.addEventListener("submit", saveStoryForm);
  modalRoot.querySelector("#essentials-form")?.addEventListener("submit", saveEssentialsForm);
  modalRoot.querySelector("#resonance-form")?.addEventListener("submit", saveResonanceForm);
  modalRoot.querySelector("#guides-form")?.addEventListener("submit", saveGuidesForm);
  modalRoot.querySelector("#decision-form")?.addEventListener("submit", showDecisionResult);
  modalRoot.querySelector("#retro-form")?.addEventListener("submit", saveRetro);
  modalRoot.querySelector("#weekly-objective-form")?.addEventListener("submit", saveWeeklyObjective);
  modalRoot.querySelector("#schedule-action-form")?.addEventListener("submit", saveScheduleAction);
  modalRoot.querySelector("#blocker-form")?.addEventListener("submit", saveBlockerChoice);
  modalRoot.querySelector("#custom-tool-form")?.addEventListener("submit", saveCustomTool);
  modalRoot.querySelector("#habit-form")?.addEventListener("submit", saveHabitForm);
  modalRoot.querySelector("#challenge-form")?.addEventListener("submit", saveChallengeForm);
  modalRoot.querySelector("#capsule-form")?.addEventListener("submit", saveCapsuleForm);
  modalRoot.querySelectorAll("[data-stone-template]").forEach(button => button.addEventListener("click", () => fillStoneTemplate(button.dataset.stoneTemplate)));
}

async function handleAction(action, data = {}) {
  if (action === "quick-action") return showModal(quickCapture());
  if (action === "resume-week") return showModal(resumeForm(state));
  if (action === "archive-item") {
    if(!["stones","pillars","goals"].includes(data.kind))return;
    const item=state[data.kind].find(x=>x.id===data.id);if(!item)return;
    if(item.archivedAt)delete item.archivedAt;else item.archivedAt=todayISO();
    await persist();render();return;
  }
  if (action === "resume-reserve" || action === "resume-drop"){
    const record=previousActions(state).find(x=>x.id===data.id);if(!record)return;
    const next={...state,actions:state.actions.map(x=>x.id===record.id?{...x,status:action==="resume-drop"?"abandoned":(x.stoneId?"reserve":"unassigned"),weekId:"",plannedDate:"",slot:""}:x)};
    const error=editError(state,next);if(error)return formError(error);
    state=next;await persist();render();showModal(resumeForm(state));return;
  }
  if (action === "avatar") return showModal(avatarForm(state));
  if (action === "filter-pillar") {
    const trigger=app.querySelector(`[data-action="filter-pillar"][data-stone="${CSS.escape(data.stone)}"][data-id="${CSS.escape(data.id)}"]`);
    const value=trigger?.getAttribute("aria-pressed")==="true"?"":data.id;
    setPillarFilter(data.stone,value);render();
    app.querySelector(`[data-action="filter-pillar"][data-stone="${CSS.escape(data.stone)}"][data-id="${CSS.escape(data.id)}"]`)?.focus({preventScroll:true});return;
  }
  if (action === "close-modal") return closeModal();
  if (action === "new-action") return showModal(actionForm(state, null, data.stone || "", data.step || ""));
  if (action === "edit-action") return showModal(actionForm(state, state.actions.find(item => item.id === data.id)));
  if (action === "complete-action") return completeAction(data.id);
  if (action === "plan-action") return planAction(data.id);
  if (action === "plan-today") return planToday(data.id);
  if (action === "schedule-action") {
    const record = state.actions.find(item => item.id === data.id);
    if (record) return openSchedule(record);
  }
  if (action === "complete-week-action") return completeAction(data.id);
  if (action === "new-stone") return showModal(stoneForm());
  if (action === "edit-stone") return showModal(stoneForm(state.stones.find(item => item.id === data.id)));
  if(action==="new-goal"||action==="edit-goal"){const goal=state.goals.find(g=>g.id===data.id),p=state.pillars.find(p=>p.id===(goal?.pillarId||data.pillar));if(p)return showModal(goalForm(p,goal));}
  if (action === "new-step") return showModal(identityStepForm(state, data.stone, null, data.pillar, data.parent, data.goal));
  if (action === "edit-step") return showModal(identityStepForm(state, data.stone, state.steps.find(item => item.id === data.id)));
  if (action === "new-pillar") return showModal(pillarForm(state,data.stone));
  if (action === "edit-pillar") { const p=state.pillars.find(p=>p.id===data.id); if(p)return showModal(pillarForm(state,p.stoneId,p)); }
  if (action === "delete-step") return deleteStep(data.id);
  if (action === "focus-step") { const step=state.steps.find(s=>s.id===data.id);const identity=state.stones.find(s=>s.id===step?.stoneId);if(identity){identity.nextStepId=step.id;await persist();render();toast(tr("app.cette_etape_sera_mise_en_avant_sur_ta_carte"));}return; }
  if (action === "toggle-step") return toggleStep(data.id);
  if (action === "check-update") { await updates?.check(true); showUpdateStatus(); return; }
  if (action === "reserve-move") return moveReserveAction(data.id, Number(data.delta) || 0);
  if (action === "new-admin-stone") return createAdminStone();
  if (action === "blocked") return showModal(blockerForm(state.actions.find(item => item.id === data.id)));
  if (action === "dismiss-reminder") { state.daily[todayISO()] ||= {}; state.daily[todayISO()].dismissedReminder = true; persist().then(render); }
  if (action === "new-tool") return showModal(customToolForm());
  if (action === "remove-tool") return removeTool(data.id);
  if (action === "confirm-import" || action === "merge-import") return confirmImport(action === "merge-import");
  if (action === "install-app") return installApp();
  if (action === "edit-vision") return showModal(visionForm(state, "vision"));
  if (action === "edit-story") return showModal(visionForm(state, "story"));
  if (action === "edit-essentials") { resumeDecisionAfterEssentials = data.resumeDecision === "true"; if (resumeDecisionAfterEssentials) pendingDecisionProposal = modalRoot.querySelector('[name="proposal"]')?.value || ""; return showModal(visionForm(state, "essentials")); }
  if (action === "edit-resonance") return showModal(visionForm(state, "resonance"));
  if (action === "view-resonance-image") {
    const image = state.profile.resonanceImages?.find(item => item.id === data.id);
    if (image) return showModal(modal(tr("app.ce_qui_resonne"), `<div class="vision-lightbox"><img src="${escapeHTML(image.dataUrl)}" alt="${escapeHTML(image.name || tr("app.image_liee_a_ma_vision"))}"></div>`));
  }
  if (action === "edit-guides") return showModal(visionForm(state, "guides"));
  if (action === "decision") { trackAchievement("outil"); return showModal(decisionForm(state)); }
  if (action === "retro") return showModal(retroForm(state, data.week || ""));
  if (action === "split-action") return splitAction();
  if (action === "breathing") { trackAchievement("outil"); return startBreathing(); }
  if (action === "past-wins") { trackAchievement("outil"); trackAchievement("livre"); return showPastWins(); }
  if (action === "export") return exportData();
  if (action === "import") return importData();
  if (action === "reset") return resetData();
  if (action === "stone-detail") return showStoneDetail(data.id);
  if (action === "new-habit") return showModal(modal(tr("app.ajouter_une_habitude"), habitForm(data.stone ? {linkedStoneId:data.stone} : null, state), `<button type="submit" class="button button-primary wide" form="habit-form">${tr("app.ajouter_a_mon_suivi")}</button>`));
  if (action === "edit-habit") return showModal(modal(tr("app.modifier_mon_habitude"), habitForm(state.habits.find(item => item.id === data.id), state), `<button type="submit" class="button button-primary wide" form="habit-form">${tr("app.enregistrer")}</button><button type="button" class="button button-outline" data-action="archive-habit" data-id="${data.id}">${tr("app.archiver")}</button>`));
  if (action === "archive-habit") return archiveHabit(data.id);
  if (action === "habit-filter") { selectHabitFilter(data.id || ""); render(); }
  if (action === "habit-month") { changeHabitMonth(Number(data.offset) || 0); render(); }
  if (action === "habit-date") { selectHabitDate(data.date); render(); }
  if (action === "toggle-habit") return handleHabitToggle(data.id);
  if (action === "toggle-habit-history") return handleHabitHistoryToggle(data.id, data.date);
  if (action === "new-challenge") {
    if (state.challenges.filter(item => item.status === "active").length >= 1) return toast(tr("app.un_seul_defi_actif_a_la_fois_termine_le_ou_mets_le_de_c"), "🎯");
    return showModal(modal(tr("app.choisir_mon_defi"), challengeForm(state), `<button class="button button-primary wide" form="challenge-form">${tr("app.lancer_ce_defi")}</button>`));
  }
  if (action === "challenge-template") {
    if (state.challenges.filter(item => item.status === "active").length >= 1) return toast(tr("app.un_seul_defi_actif_a_la_fois"), "🎯");
    return showModal(modal(tr("app.personnaliser_mon_defi"), challengeForm(state, { title: data.title, description: data.description, targetDays: data.target }), `<button class="button button-primary wide" form="challenge-form">${tr("app.lancer_ce_defi")}</button>`));
  }
  if (action === "challenge-today") return handleChallengeDay(data.id);
  if (action === "stop-challenge") return handleStopChallenge(data.id);
  if (action === "new-capsule") return showModal(modal(tr("app.ajouter_une_capsule_video"), capsuleForm(), `<button class="button button-primary wide" form="capsule-form">${tr("app.ajouter_a_ma_collection")}</button>`));
  if (action === "edit-capsule") return showModal(modal(tr("app.modifier_la_capsule"), capsuleForm(state.capsules.find(item => item.id === data.id)), `<button class="button button-primary wide" form="capsule-form">${tr("app.enregistrer")}</button>`));
  if (action === "mark-capsule") return handleCapsuleWatched(data.id);
  if (action === "remove-capsule") return removeCapsule(data.id);
  if (action === "remove-resonance-image") return removeResonanceImage(data.id);
  if (action === "history-shift") { shiftHistoryDate(Number(data.days) || 0); render(); }
  if (action === "history-date") { selectHistoryDate(data.date); render(); }
  if (action === "edit-weekly-objective") return showModal(weeklyObjectiveForm(state));
  if (action === "weekly-objective") return showModal(weeklyObjectiveForm(state));
}

async function completeAction(id) {
  const action = state.actions.find(item => item.id === id);
  if (!action || action.status === "done") return;
  const blocked = blockers(state, action);
  if (blocked.length) { render(); return toast(`${tr("app.termine_d_abord_1", blocked.map(b=>escapeHTML(b.title)).join(" · "))}`, "🔒"); }
  const before = previousBadges();
  const previousLevel = levelFor(state.xp.total).level;
  action.status = "done"; action.completedAt = new Date().toISOString();
  const points = pointsForAction(action); addXP(state, points, "action", id);
  const currentLevel = levelFor(state.xp.total).level;
  const badge = newBadgeMessage(before);
  const newThemes = themeRewards.filter(theme => theme.level > previousLevel && theme.level <= currentLevel).map(theme => `${tr("app.ambiance_1_debloquee", theme.name)}`).join(" · ");
  const message = [currentLevel > previousLevel ? `${tr("app.niveau_1_atteint", currentLevel)}` : "", newThemes, milestoneFor(state, action), `${tr("app.1_xp", points)}`, badge].filter(Boolean).join(" · ");
  await persist(); render(); celebrate(message);
}

function previousBadges() { return new Set(badgesFor(state).filter(item => item.unlocked).map(item => item.id)); }

function newBadgeMessage(before) {
  const unlocked = badgesFor(state).filter(item => item.unlocked && !before.has(item.id));
  return unlocked.length ? `${tr("app.badge_obtenu_1", unlocked.map(item => item.title).join(", "))}` : "";
}

async function handleHabitToggle(id) {
  const before = previousBadges();
  const result = toggleHabit(state, id);
  if (!result.changed) return;
  const reward = result.rewards.reduce((sum, item) => sum + item.amount, 0);
  const badge = newBadgeMessage(before);
  await persist(); render();
  if (result.completed && reward) celebrate([`${tr("app.1_xp_2", reward, result.rewards.map(item => item.label).join(" + "))}`, badge].filter(Boolean).join(" · "));
  else if (result.completed) toast(tr("app.habitude_de_nouveau_cochee_les_xp_de_cette_date_avaient"), "🌱");
  else toast(tr("app.habitude_decochee_tes_xp_deja_gagnes_restent_acquis"), "🌿");
}

async function handleHabitHistoryToggle(id, date) {
  const result = toggleHabitHistory(state, id, date);
  if (result.locked) return toast(tr("app.seules_les_dates_passees_peuvent_etre_corrigees"), "📅");
  if (!result.changed) return;
  await persist(); render();
  toast(result.completed ? tr("app.habitude_ajoutee_a_cette_date_passee_aucun_xp_n_est_rec") : tr("app.validation_historique_retiree"), "🌱");
}

async function saveHabitForm(event) {
  event.preventDefault(); const fd = new FormData(event.currentTarget); const id = fd.get("id");
  const existing = state.habits.find(item => item.id === id);
  const record = { id: id || newId("habit"), title: fd.get("title").trim(), description: fd.get("description").trim(), ...symbolFields(fd,"emoji"), linkedStoneId: fd.get("linkedStoneId") || "", active: true, createdAt: existing?.createdAt || new Date().toISOString(), createdAtDate: existing?.createdAtDate || todayISO(), archivedAt: "" };
  if (existing) Object.assign(existing, record); else state.habits.unshift(record);
  await persist(); closeModal(); render(); celebrate(existing ? tr("app.habitude_mise_a_jour") : tr("app.nouvelle_habitude_ajoutee_1_xp_ou_2_si_elle_est_liee_a"));
}

async function saveWeeklyObjective(event) {
  event.preventDefault();
  const week = getCurrentWeek(state);
  week.objective = new FormData(event.currentTarget).get("objective").trim();
  await persist(); closeModal(); render(); toast(tr("app.le_cap_prioritaire_de_la_semaine_est_enregistre"), "🎯");
}

async function addResonanceImages(event) {
  const input = event.currentTarget;
  const files = [...(input.files || [])].filter(file => file.type.startsWith("image/"));
  try {
    for (const file of files) {
      const dataUrl = await resizeLocalImage(file);
      state.profile.resonanceImages ||= [];
      state.profile.resonanceImages.unshift({ id: newId("vision-image"), name: file.name, dataUrl, createdAt: new Date().toISOString() });
    }
    if (files.length) { await persist(); render(); toast(`${tr("app.1_image_2_ajoutee_3_a_ce_qui_resonne", files.length, files.length > 1 ? "s" : "", files.length > 1 ? "s" : "e")}`, "🖼️"); }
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
  state.profile.resonanceImages = state.profile.resonanceImages.filter(image => image.id !== id);
  await persist(); render(); toast(tr("app.image_retiree_de_ta_vision"), "🖼️");
}

async function archiveHabit(id) {
  const habit = state.habits.find(item => item.id === id);
  if (!habit) return;
  habit.active = false; habit.archivedAt = todayISO(); await persist(); closeModal(); render(); toast(tr("app.habitude_archivee_son_historique_reste_dans_ton_calendr"), "🌱");
}

async function saveChallengeForm(event) {
  event.preventDefault();
  if (state.challenges.filter(item => item.status === "active").length >= 1) return toast(tr("app.un_seul_defi_actif_a_la_fois"), "🎯");
  const fd = new FormData(event.currentTarget);
  const challenge = createChallenge(state, { title: fd.get("title"), description: fd.get("description"), targetDays: fd.get("targetDays"), linkedHabitId: fd.get("linkedHabitId"), linkedStoneId: fd.get("linkedStoneId") });
  await persist(); closeModal(); render(); celebrate(`${tr("app.defi_lance_1_a_ton_rythme", challenge.title)}`);
}

async function handleChallengeDay(id) {
  const before = previousBadges();
  const result = markChallengeDay(state, id);
  if (!result.changed) return toast(tr("app.cette_etape_n_est_pas_disponible_aujourd_hui"), "🗓️");
  const reward = result.rewards.reduce((sum, item) => sum + item.amount, 0);
  const badge = newBadgeMessage(before);
  await persist(); render();
  celebrate([result.completed ? `${tr("app.defi_accompli_1_xp", reward)}` : `${tr("app.un_jour_de_plus_1_xp", reward)}`, badge].filter(Boolean).join(" · "));
}

async function handleStopChallenge(id) {
  if (!stopChallenge(state, id)) return;
  await persist(); render(); toast(tr("app.defi_mis_de_cote_tu_pourras_en_choisir_un_autre_quand_t"), "🌿");
}

async function saveCapsuleForm(event) {
  event.preventDefault(); const fd = new FormData(event.currentTarget); const id = fd.get("id");
  const url = fd.get("url").trim();
  if (url) { try { if (new URL(url).protocol !== "https:") throw new Error(); } catch { toast(tr("app.saisis_un_lien_video_https_valide"), "🎬"); return; } }
  const existing = state.capsules.find(item => item.id === id);
  const record = { id: id || newId("capsule"), title: fd.get("title").trim(), description: fd.get("description").trim(), category: fd.get("category"), duration: fd.get("duration").trim(), url, watchedAt: existing?.watchedAt || "" };
  if (existing) Object.assign(existing, record); else state.capsules.unshift(record);
  await persist(); closeModal(); render(); toast(existing ? tr("app.capsule_mise_a_jour") : tr("app.capsule_ajoutee_a_ta_collection"), "🎬");
}

async function handleCapsuleWatched(id) {
  const before = previousBadges();
  if (!markCapsuleWatched(state, id)) return;
  const badge = newBadgeMessage(before);
  await persist(); render(); celebrate([tr("app.capsule_regardee_3_xp"), badge].filter(Boolean).join(" · "));
}

async function removeCapsule(id) {
  state.capsules = state.capsules.filter(item => item.id !== id); await persist(); render(); toast(tr("app.capsule_retiree_de_ta_collection"), "🎬");
}

function formError(message) {
  const form=modalRoot.querySelector('form');
  if(form){let el=form.querySelector('.form-error');if(!el){el=document.createElement('p');el.className="dependency-note form-error";el.setAttribute('role','alert');form.prepend(el);}el.textContent=message;el.scrollIntoView({block:'nearest'});}
  else toast(escapeHTML(message),'🔒');
}
function openSchedule(action) {
  const week=getCurrentWeek(state);
  const issue=scheduleIssue(state,{...action,weekId:week.id,plannedDate:week.end,slot:'evening'});
  if(issue?.prerequisiteId && (!state.actions.find(a=>a.id===issue.prerequisiteId)?.plannedDate || state.actions.find(a=>a.id===issue.prerequisiteId)?.weekId!==week.id)) {
    showModal(modal(tr("app.planifier_le_prealable"),`<p>${escapeHTML(issue.message)}</p><p>${tr("app.tu_pourras_ensuite_placer_1_apres_lui_dans_la_meme_sema", escapeHTML(action.title))}</p>`,`<button class="button button-primary" data-action="plan-action" data-id="${escapeHTML(issue.prerequisiteId)}">${tr("app.planifier_d_abord_l_action_prealable")}</button>`));return;
  }
  showModal(scheduleActionForm(state,action));
  if(issue)formError(issue.message);
}
async function planAction(id) {
  const action=state.actions.find(a=>a.id===id);if(!action)return;
  openSchedule(action);
}
async function planToday(id) {
  const action=state.actions.find(a=>a.id===id);if(action)openSchedule({...action,plannedDate:todayISO()});
}

async function scheduleActionInSlot(id, date, slot) {
  const action = state.actions.find(item => item.id === id);
  if (!action || action.status === "done") return false;
  const week = getCurrentWeek(state);
  if (!date || date < week.start || date > week.end || typeof slot !== "string") return false;
  if (!canPlaceInTimeSlot(state.actions, { ...action, plannedDate: date, slot })) {
    toast(tr("app.ce_creneau_contient_deja_une_action_de_taille_superieur"), "🧭");
    return false;
  }
  const candidate={...action,status:"weekly",weekId:week.id,plannedDate:date,slot};
  const next={...state,actions:state.actions.map(a=>a.id===id?candidate:a)};
  const issue=scheduleIssue(next,candidate);
  const error=issue?.message || editError(state,next);
  if(error){formError(error);return false;}
  action.status = "weekly";
  action.weekId = week.id;
  action.plannedDate = date;
  action.slot = slot;
  await persist();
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
  const existing = state.actions.find(item => item.id === id);
  const shouldSplit = Boolean(pendingAction?.split && !existing);
  const inWeek = fd.get("inWeek") === "yes";
  const week = getCurrentWeek(state); let stoneId = fd.get("stoneId") || null;
  const stepId = fd.get("stepId") || "";
  if (stepId) {
    const step = state.steps.find(item => item.id === stepId);
    if (!step) { toast(tr("app.cette_etape_n_existe_plus_choisis_une_identite_ou_une_a"), "🎯"); return; }
    stoneId = step.stoneId;
  }
  const slot = fd.get("slot") || "";
  const plannedDate = fd.get("plannedDate") || "";
  if (inWeek && slot && !plannedDate) { toast(tr("app.choisis_un_jour_pour_placer_ce_focus_dans_ta_journee"), "📅"); return; }
  if (inWeek && plannedDate && (plannedDate < week.start || plannedDate > week.end)) { toast(tr("app.choisis_un_jour_dans_cette_semaine"), "📅"); return; }
  if (inWeek && plannedDate && existing?.status !== "done") {
    if (!canPlaceInTimeSlot(state.actions, { id, effort: fd.get("effort") || "M", plannedDate, slot })) { toast(tr("app.ce_creneau_contient_deja_une_action_de_taille_superieur"), "🧭"); return; }
  }
  const record = { ...(existing || {}), dependsOnActionId:fd.get("dependsOnActionId") || "", id: existing?.id || newId("action"), title: fd.get("title").trim(), stoneId, stepId, effort: fd.get("effort") || "M", criteria: fd.get("criteria").trim(), slot: inWeek ? slot : "", plannedDate: inWeek ? plannedDate : "", status: inWeek ? "weekly" : (stoneId ? "reserve" : "unassigned"), weekId: inWeek ? week.id : "" };
  if(existing?.status === 'done') { record.status='done';record.weekId=existing.weekId;record.plannedDate=existing.plannedDate;record.slot=existing.slot; }
  const preview={...state,actions:existing?state.actions.map(a=>a.id===record.id?record:a):[...state.actions,record]};
  const error=editError(state,preview);if(error){formError(error);return;}
  if(record.status==='weekly'){const issue=scheduleIssue(preview,record);if(issue){formError(issue.message);return;}}
  if (existing) Object.assign(existing, record);
  else if (shouldSplit) {
    const lines = fd.get("criteria").split("\n").map(line => line.replace(/^\s*\d+[.)-]?\s*/, "").trim()).filter(Boolean).slice(0, 5);
    if (lines.length < 2) { toast(tr("app.ajoute_au_moins_deux_etapes_une_par_ligne"), "🪨"); return; }
    pendingAction = null;
    record.status = "split"; record.weekId = ""; record.slot = ""; state.actions.unshift(record);
    for (const title of lines) state.actions.unshift({ id: newId("action"), title, stoneId, stepId, effort: record.effort === "XXL" ? "M" : record.effort, criteria: "", slot: "", status: stoneId ? "reserve" : "unassigned", weekId: "", parentId: record.id, dependsOnActionId:record.dependsOnActionId || "" });
  } else { pendingAction = null; state.actions.unshift(record); }
  await persist(); closeModal(); render(); toast(shouldSplit ? tr("app.action_decoupee_en_etapes_plus_petites") : existing ? tr("app.micro_action_mise_a_jour") : tr("app.micro_action_ajoutee_a_ton_chemin"), "✨");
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
  const existing = state.stones.find(item => item.id === id);
  if (existing) Object.assign(existing, stone); else state.stones.unshift(stone);
  await persist(); closeModal(); render(); navigate(`identity/${encodeURIComponent(stone.id)}`); celebrate(existing ? tr("app.ton_identite_est_mise_a_jour") : tr("app.ton_identite_prend_forme_ajoute_maintenant_ses_piliers"));
}

async function savePillarForm(event) {
  event.preventDefault();const fd=new FormData(event.currentTarget);
  const id=fd.get('id')||newId('pillar');const existing=state.pillars.find(p=>p.id===id);
  const record={id,stoneId:fd.get('stoneId'),...symbolFields(fd),title:fd.get('title').trim(),description:fd.get('description').trim()};
  if(!record.title)return formError(tr("app.donne_un_nom_a_ce_pilier"));
  if(existing)Object.assign(existing,record);else state.pillars.push(record);
  disclosures.set(id,true);await persist();closeModal();render();toast(tr("app.pilier_enregistre"));
}
async function saveStepForm(event) {
  event.preventDefault();const fd=new FormData(event.currentTarget);const id=fd.get('id')||newId('step');
  const existing=state.steps.find(s=>s.id===id);
  const record={...existing,id,stoneId:fd.get('stoneId'),pillarId:fd.get('pillarId'),parentStepId:fd.get('parentStepId')||'',...symbolFields(fd),title:fd.get('title').trim(),description:fd.get('description').trim(),dependsOnStepId:fd.get('dependsOnStepId')||''};
  if(!record.title)return formError(tr("app.precise_le_resultat_a_atteindre"));
  const pillar=state.pillars.find(p=>p.id===record.pillarId&&p.stoneId===record.stoneId);if(!pillar)return formError(tr("app.choisis_un_pilier"));
  const parent=state.steps.find(s=>s.id===record.parentStepId);if(parent)record.pillarId=parent.pillarId;
  const goalId=parent?parent.goalId:fd.get("goalId");
  if(goalId&&!state.goals.some(g=>g.id===goalId&&g.pillarId===record.pillarId))return formError(tr('board.mismatch'));
  record.goalId=goalId||'';
  disclosures.set(record.goalId||'loose:'+record.pillarId,true);
  const next={...state,steps:existing?state.steps.map(s=>s.id===id?record:s.parentStepId===id?{...s,pillarId:record.pillarId,goalId:record.goalId}:s):[...state.steps,record]};
  const error=editError(state,next);if(error)return formError(error);
  state=next;disclosures.set(record.pillarId,true);disclosures.set(id,true);if(parent)disclosures.set(parent.id,true);
  await persist();closeModal();render();toast(existing?tr("app.etape_mise_a_jour"):tr("app.etape_ajoutee_tu_peux_maintenant_ajouter_ses_actions"));
}
async function toggleStep(id) {
  const step=state.steps.find(s=>s.id===id);if(!step||stepActions(state,id).length)return;
  const required=blockers(state,{stepId:id});
  if(required.length)return formError(`${tr("app.termine_d_abord_1", required.map(p=>p.title).join(' · '))}`);
  const next={...state,steps:state.steps.map(s=>s.id===id?{...s,completedAt:s.completedAt?'':new Date().toISOString()}:s)};
  const error=editError(state,next);if(error)return formError(error);
  state=next;await persist();render();
}
async function deleteStep(id) {
  const step=state.steps.find(s=>s.id===id);if(!step)return;
  if(state.steps.some(s=>s.dependsOnStepId===id))return formError(tr("app.une_autre_etape_attend_celle_ci_modifie_d_abord_sa_depe"));
  if(!confirm(tr("app.supprimer_cette_etape_ses_actions_seront_conservees_dan")))return;
  const next={...state,steps:state.steps.filter(s=>s.id!==id).map(s=>s.parentStepId===id?{...s,parentStepId:''}:s),actions:state.actions.map(a=>a.stepId===id?{...a,stepId:'',stoneId:step.stoneId}:a)};
  const error=editError(state,next);if(error)return formError(error);
  state=next;await persist();closeModal();render();toast(tr("app.etape_supprimee_tes_actions_sont_conservees"));
}

async function moveReserveAction(id, delta) {
  const list = state.actions.filter(action => ["reserve","unassigned"].includes(action.status));
  const order = (state.reserveOrder || []).filter(item => list.some(action => action.id === item));
  for (const action of list) if (!order.includes(action.id)) order.push(action.id);
  const index = order.indexOf(id); const target = index + delta;
  if (index < 0 || target < 0 || target >= order.length) return;
  [order[index], order[target]] = [order[target], order[index]];
  state.reserveOrder = order; await persist(); render();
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
  const exists = state.stones.find(isAdminSpace);
  if (exists) { toast(tr("app.cet_objectif_existe_deja"), "📁"); return; }
  state.stones.unshift({ id: newId("stone"), templateId:"admin", title: tr("app.gestion_admin_obligations_3"), icon: "📁", success: tr("app.mes_demarches_importantes_sont_traitees_et_mes_document"), anchor: tr("app.liberer_de_l_espace_mental"), due: "" });
  await persist(); render(); celebrate(tr("app.objectif_admin_cree_tu_peux_y_rattacher_tes_taches"));
}

async function saveCustomTool(event) {
  event.preventDefault(); const fd = new FormData(event.currentTarget);
  state.tools.unshift({ id: newId("tool"), title: fd.get("title").trim(), description: fd.get("description").trim(), category: fd.get("category"), emoji: fd.get("emoji").trim() || "✨", url: fd.get("url").trim() });
  await persist(); closeModal(); render(); toast(tr("app.outil_ajoute_a_ta_boite"), "🧰");
}

async function removeTool(id) {
  state.tools = state.tools.filter(item => item.id !== id); await persist(); render(); toast(tr("app.outil_retire_de_ta_boite"));
}

function splitRecord(action, source = "blocker") {
  action.status = "split"; action.weekId = ""; action.slot = ""; action.plannedDate = "";
  const childEffort = action.effort === "XXL" ? "L" : action.effort === "XL" ? "M" : "S";
  const children = [1, 2].map(number => ({
    id: newId("action"), title: `${tr("app.1_etape_2", action.title, number)}`, stoneId: action.stoneId, stepId: action.stepId || "",
    effort: childEffort, criteria: "", slot: "", plannedDate: "", status: "reserve", weekId: "", parentId: action.id,
    dependsOnActionId: action.dependsOnActionId || "", splitSource: source
  }));
  children[1].dependsOnActionId=children[0].id;
  state.actions.unshift(...children);
}

async function saveBlockerChoice(event) {
  event.preventDefault(); const fd = new FormData(event.currentTarget); const action = state.actions.find(item => item.id === fd.get("id"));
  if (!action) return;
  const before=structuredClone(state);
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
  const error=editError(before,state);if(error){state=before;formError(error+` ${tr("app.reorganise_d_abord_les_actions_qui_en_dependent")}`);return;}
  await persist(); closeModal(); render();
}

async function saveVisionForm(event) {
  event.preventDefault(); const fd = new FormData(event.currentTarget); state.profile.vision = fd.get("vision").trim(); state.profile.qualities=fd.get("qualities")?.trim()||""; const earned = addXP(state, 10, "vision", "first"); await persist(); closeModal(); render(); celebrate(earned ? tr("app.ta_boussole_est_posee_10_xp") : tr("app.ta_vision_est_mise_a_jour"));
}
async function saveStoryForm(event) { event.preventDefault(); state.profile.story = new FormData(event.currentTarget).get("story").trim(); await persist(); closeModal(); render(); toast(tr("app.ton_recit_est_garde_precieusement")); }
async function saveEssentialsForm(event) { event.preventDefault(); state.profile.essentials = new FormData(event.currentTarget).get("items").split("\n").map(x => x.trim()).filter(Boolean); await persist(); closeModal(); render(); toast(tr("app.tes_importants_sont_a_jour"), "🧭"); if (resumeDecisionAfterEssentials && state.profile.essentials.length) { resumeDecisionAfterEssentials = false; showModal(decisionForm(state, pendingDecisionProposal)); pendingDecisionProposal = ""; } }
async function saveResonanceForm(event) {
  event.preventDefault();
  const previous = new Set(state.profile.resonance || []);
  const words = new FormData(event.currentTarget).get("items").split("\n").map(x => x.trim()).filter(Boolean);
  const added = words.filter(word => !previous.has(word)).length;
  state.profile.resonance = words;
  await persist(); closeModal(); render();
  toast(added ? `${tr("app.1_mot_2_ajoute_3_a_ce_qui_resonne", added, added > 1 ? "s" : "", added > 1 ? "s" : "")}` : tr("app.tes_mots_reperes_sont_a_jour"));
}
async function saveGuidesForm(event) {
  event.preventDefault(); state.profile.guides = new FormData(event.currentTarget).get("items").split("\n").map(line => line.split("|").map(x => x.trim())).filter(parts => parts[1]).map(([emoji, name, qualities]) => ({ emoji: emoji || "✨", name, qualities: qualities || "" }));
  await persist(); closeModal(); render(); toast(tr("app.tes_figures_guides_sont_enregistrees"));
}

function splitAction() {
  const title = modalRoot.querySelector('[name="title"]')?.value || "";
  pendingAction = { split: true };
  modalRoot.querySelector('[name="effort"][value="L"]') && (modalRoot.querySelector('[name="effort"][value="L"]').checked = true);
  const criteria = modalRoot.querySelector('[name="criteria"]');
  if (criteria && !criteria.value) criteria.value = `${tr("app.1_premiere_etape_de_1_2_etape_suivante_3_finaliser_et_v", title)}`;
  modalRoot.querySelector("#xxl-note").innerHTML = tr("app.ajuste_ces_etapes_une_par_ligne_a_l_enregistrement_chac");
  if (criteria) criteria.placeholder = tr("app.une_etape_par_ligne");
  toast(tr("app.ajuste_les_etapes_puis_enregistre_pour_creer_les_micro"), "🪨");
}

function showDecisionResult(event) {
  event.preventDefault(); const fd = new FormData(event.currentTarget); const answers = state.profile.essentials.map((_, i) => fd.get(`value-${i}`));
  const yes = answers.filter(a => a === "yes").length; const allYes = yes === answers.length;
  const proposal = fd.get("proposal"); closeModal(); pendingDecisionProposal = "";
  showModal(modal(tr("app.ton_eclairage"), `<div class="decision-result ${allYes ? "aligned" : "pause"}"><div class="decision-result-icon">${allYes ? "🌿" : "🧭"}</div><h3>${allYes ? tr("app.un_oui_qui_semble_aligne") : tr("app.prends_un_instant_avant_de_repondre")}</h3><p>${tr("app.tu_as_choisi_1_reponse_s_oui_sur_2_pour", yes, answers.length)} <b>${escapeHTML(proposal)}</b>.</p><p>${allYes ? tr("app.si_tu_en_as_envie_tu_peux_avancer_en_confiance") : tr("app.tu_peux_demander_un_delai_ajuster_la_proposition_ou_la")}</p></div>`, `<button class="button button-primary wide" data-action="close-modal">${tr("app.je_garde_ca_en_tete")}</button>`));
}

async function saveRetro(event) {
  event.preventDefault(); const original=structuredClone(state); const fd = new FormData(event.currentTarget); const week = state.weeks.find(item => item.id === fd.get("weekId")) || getCurrentWeek(state); const summary = { mirror: fd.get("mirror").trim(), closedAt: new Date().toISOString(), decisions: {} };
  const before = previousBadges();
  const retroWin = fd.get("win")?.trim();
  if (retroWin) { state.daily[todayISO()] ||= {}; state.daily[todayISO()].wins ||= []; state.daily[todayISO()].wins.unshift(retroWin); addXP(state, 5, "retro victory", week.id); }
  for (const action of state.actions.filter(a => a.weekId === week.id && a.status !== "done")) {
    const decision = fd.get(`remaining-${action.id}`) || "reserve"; const reason = fd.get(`reason-${action.id}`) || ""; summary.decisions[action.id] = { decision, reason };
    action.blockerReason = reason;
    if (decision === "drop") { action.status = "abandoned"; action.weekId = ""; }
    else if (decision === "split") splitRecord(action, "retro");
    else { action.status = "reserve"; action.weekId = ""; action.slot = ""; action.blockerReason = reason; }
  }
  const dependencyProblem=editError(original,state);if(dependencyProblem){state=original;formError(dependencyProblem);return;}
  week.retro = summary; addXP(state, 15, "retro", week.id); const badge = newBadgeMessage(before); await persist(); closeModal(); navigate("week"); celebrate([tr("app.cap_cloture_15_xp_pour_avoir_pris_du_recul"), badge].filter(Boolean).join(" · "));
}

function showStoneDetail(id) { closeModal(); navigate(`identity/${encodeURIComponent(id)}`); }

function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }

function startBreathing() {
  closeModal();
  showModal(modal(tr("app.respiration_carree"), `<div class="breathing-exercise"><div class="breathing-orb" id="breathing-orb"><span id="breathing-instruction">${tr("app.pret_e")}</span></div><p id="breathing-count">${tr("app.4_cycles_environ_1_minute")}</p></div>`, `<button class="button button-primary wide" id="breathing-start">${tr("app.commencer")}</button>`));
  modalRoot.querySelector("#breathing-start")?.addEventListener("click", async event => {
    event.currentTarget.disabled = true; let count = 0;
    const instruction = modalRoot.querySelector("#breathing-instruction"); const orb = modalRoot.querySelector("#breathing-orb");
    const phases = [[tr("app.inspire"), "expand"], [tr("app.garde"), "hold"], [tr("app.expire"), "shrink"], [tr("app.pause"), "hold"]];
    for (let cycle = 0; cycle < 4; cycle++) for (const [text, css] of phases) {
      if (!modalRoot.contains(orb)) return;
      instruction.textContent = text; orb.dataset.phase = css;
      for (let second = 4; second > 0; second--) { modalRoot.querySelector("#breathing-count").textContent = `${tr("app.1_cycle_2_4", second, cycle + 1)}`; await new Promise(resolve => setTimeout(resolve, 1000)); }
      count++;
    }
    if (count) { addXP(state, 5, "breathing", todayISO()); await persist(); instruction.textContent = tr("app.bien_joue"); modalRoot.querySelector("#breathing-count").textContent = tr("app.5_xp_un_instant_pour_toi"); event.currentTarget.textContent = tr("app.terminer"); event.currentTarget.disabled = false; }
  });
}

function showPastWins() {
  const wins = Object.entries(state.daily).sort(([a], [b]) => b.localeCompare(a)).flatMap(([date, day]) => (day.wins || []).map(win => ({ date, win }))).slice(0, 12);
  showModal(modal(tr("app.mes_victoires"), wins.length ? `<div class="past-wins">${wins.map(item => { const win = typeof item.win === "string" ? { text: item.win } : (item.win || {}); const linked = win.relatedType === "stone" ? state.stones.find(stone => stone.id === win.relatedId) : win.relatedType === "action" ? state.actions.find(action => action.id === win.relatedId) : null; const date = new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "long" }).format(new Date(`${item.date}T12:00:00`)); return `<div class="win-item"><span>✦</span><div>${escapeHTML(win.text)}${linked ? `<small>${win.relatedType === "stone" ? symbolMark(linked,"icon","🎯") : "↳"} ${escapeHTML(linked.title)}</small>` : ""}<small>${date}</small></div></div>`; }).join("")}</div>` : `<div class="empty-card slim"><p>${tr("app.ton_livre_d_or_se_remplit_au_fil_de_tes_journees_note_u")}</p></div>`));
}

function exportData() {
  if (!rewardAccess.active() && recordAchievementEvent(state, "export")) track(persist());
  const blob = new Blob([JSON.stringify(exportObject(state), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `un-pas-apres-lautre-${todayISO()}.json`; a.click(); URL.revokeObjectURL(url); toast(tr("app.ta_sauvegarde_est_prete"), "⬇");
}

async function installApp() {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;window.upaInstallEvent=null;
  render();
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
      showModal(modal(tr("app.verifier_la_sauvegarde"), `<div class="import-preview"><span class="import-icon">⬆</span><p>${tr("app.cette_sauvegarde_contient")}</p><ul><li><b>${stoneCount}</b> ${tr("app.identite_s")}</li><li><b>${actionCount}</b> ${tr("app.micro_action_s")}</li><li><b>${escapeHTML(xpCount)}</b> ${tr("app.xp")}</li></ul><p class="warning-copy">${tr("app.cet_appareil_contient_1_identite_s_et_2_micro_action_s", state.stones.length, state.actions.length)}</p></div>`, `<button class="button button-outline" data-action="close-modal">${tr("app.annuler")}</button><button class="button button-primary" data-action="confirm-import">${tr("app.remplacer_et_importer")}</button><button class="button button-outline" data-action="merge-import">${tr("app.fusionner")}</button>`));
    } catch (error) { alert(error.message || tr("app.impossible_de_lire_cette_sauvegarde")); }
  });
  input.click();
}

async function confirmImport(merge) {
  if (!pendingImport) return;
  const source=pendingImport;const before=structuredClone(state);
  let next=source;
  if(merge){const preview=mergeSnapshots(before,source);next=preview.data;
    if(preview.conflicts.length){const side=prompt(`${tr("app.valeurs_differentes")} `+preview.conflicts.slice(0,12).join(', ')+tr("app.importPriority"),'1');if(!['1','2'].includes(side))return;if(side==='2')next=mergeSnapshots(before,source,'remote').data;}}
  if(!confirm(`${tr("app.appliquer")} `+(merge?tr("app.la_fusion"):tr("app.le_remplacement"))+` ${tr("app.resultat")} `+next.stones.length+` ${tr("app.identite_s_2")} `+next.actions.length+' micro-action(s).'))return;
  pendingImport=null;
  try{checkRestore(next);await flushAll();await backupRecord(scope(),before);if(dropboxMode()){if(!dropboxConnected())throw Error(tr("app.reconnecte_dropbox_pour_creer_la_copie_de_securite"));await safetyCopy(before);}
    if(JSON.stringify(before)!==JSON.stringify(state))throw Error(tr("app.les_donnees_ont_change_recommence_l_import"));
    collectAchievements(next,{historical:true});await saveState(next);state=next;closeModal();navigate("home",true);toast(tr("app.sauvegarde_importee"),"⬆");
  }catch(e){alert(e.message);}
}

function resetData() {
  if (!confirm(tr("app.cette_action_effacera_les_donnees_de_cet_espace_et_sync"))) return;
  state = createInitialState(); persist().then(() => { render(); closeModal(); navigate("home", true); });
}

function syncRoute() {
  const next = location.hash.slice(1) || "home";
  if (next === page) return;
  setRoute(next);
  closeModal();
  render();
  document.querySelector("#page-content")?.focus({preventScroll:true});
}
window.addEventListener("popstate", syncRoute);
window.addEventListener("hashchange", syncRoute);

function revokeRewardPreview() {
  if (!rewardAccess.reset()) return;
  closeModal();
  render();
  document.querySelector("#page-content")?.focus({preventScroll:true});
}
document.addEventListener("visibilitychange", () => { if (document.hidden) revokeRewardPreview(); });
window.addEventListener("pagehide", revokeRewardPreview);

window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); installPrompt = event; guide?.installChanged(); if(!hasDraft()) render(); });
window.addEventListener("appinstalled", () => { installPrompt = null; render(); toast(tr("app.un_pas_apres_l_autre_est_installe_sur_ton_appareil"), "📲"); });

function showUpdateStatus() { const el=document.querySelector("#update-check-status");if(el)el.textContent=updates?.status || ""; }

function hasDraft() {
  return [...document.querySelectorAll('#app input, #app textarea, #app select, #modal-root input, #modal-root textarea, #modal-root select')].some(el => {
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked !== el.defaultChecked;
    if (el.tagName === 'SELECT') { const defaults=[...el.options].findIndex(o=>o.defaultSelected); return el.selectedIndex !== Math.max(0,defaults) && !el.matches('[data-theme-setting],[data-theme-select],[data-language],[data-pillar-filter],[data-identity-select]'); }
    return el.id !== "journey-query" && el.value !== el.defaultValue;
  });
}
window.addEventListener('upa:save-error', event => alert(`${tr("app.enregistrement_local_impossible")} ` + event.detail.message + ` ${tr("app.exporte_une_sauvegarde_depuis_profil")}`));
window.addEventListener('storage', event => {
  if (event.key !== 'upa-active-user') return;
  const veil = document.createElement('div'); veil.className = 'account-veil';
  veil.innerHTML = `<section><h2>${tr("app.le_compte_a_change_dans_une_autre_fenetre")}</h2><p>${tr("app.recharge_cette_fenetre_pour_continuer_avec_le_bon_compt")}</p><button class="button" data-copy>${tr("app.exporter")}</button><button class="button" data-reload>${tr("app.recharger")}</button></section>`;
  veil.querySelector('[data-copy]').onclick=exportData; veil.querySelector('[data-reload]').onclick=()=>location.reload(); document.body.append(veil);
});
const achievementNotice = document.createElement("div");
achievementNotice.id = "achievement-notice";
achievementNotice.setAttribute("role", "status");
document.body.append(achievementNotice);
if (dropboxConnected()) recordAchievementEvent(state, "dropbox");
if (avatarFor(state) !== "👤" || state.preferences.theme !== "forest") recordAchievementEvent(state, "personnalisation");
if (state.xp.events.some(event => event?.reason === "breathing")) recordAchievementEvent(state, "outil");
collectAchievements(state, {historical:true});
recordOpening(state);
recordAchievementEvent(state, "ambiances", state.preferences.theme);
recordAchievementEvent(state, "espaces", page.startsWith("identity/") ? "cible" : page);
if (page === "wins") recordAchievementEvent(state, "livre");
track(persist());
guide=discovery({onAchievement:trackAchievement,navigate,getState:()=>state,page:()=>page,canInstall:()=>!!installPrompt,install:installApp,review:()=>handleAction("retro",{}),hasDraft});
updates=initUpdates({hasDraft,flush:flushAll,enabled:()=>state.preferences.autoUpdates !== false,onStatus:()=>showUpdateStatus()});
render();

dropboxUI=await initDropboxUI({onConnected:()=>trackAchievement("dropbox"),flush:flushAll,getState:()=>state,backup:()=>backupRecord(scope(),state),replace:async next=>{collectAchievements(next,{historical:true});await saveState(next);state=next;closeModal();render();}});


// Les relancements et raccourcis réutilisent la fenêtre sans perdre les saisies.
if ("launchQueue" in window) {
  window.launchQueue.setConsumer(({ targetURL }) => {
    if (!targetURL) return;
    const target = new URL(targetURL);
    const next = target.hash.slice(1) || "home";
    if (!["home", "habits", "week", "vision", "wins"].includes(next) || next === page) return;
    const hasDraft = modalRoot.children.length > 0 || [...document.querySelectorAll("input,textarea")].some(el => el.value !== el.defaultValue);
    if (hasDraft && !confirm(tr("app.ouvrir_cette_page_et_quitter_la_saisie_en_cours"))) return;
    closeModal();
    navigate(next);
  });
}
