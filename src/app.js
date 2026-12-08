import { collectAchievements, recordAchievementEvent, recordOpening } from "./rewards/achievements.js";
import { bindSearch } from "./journey.js";
import { modalController } from "./ui/modal-focus.js";
import { tr } from "./i18n.js";
import { dropboxConnected } from "./cloud/dropbox.js";
import { discovery } from "./ui/discovery.js";
import { setPillarFilter } from "./identity-views.js";
import { loadState, saveState } from "./data.js";
import { avatarFor, appShell } from "./views.js";
import { expireChallenges } from "./engagement.js";
import { backupRecord, flushWrites, scope } from "./local-store.js";
import { initDropboxUI } from "./cloud/dropbox-ui.js";
import { initUpdates } from "./pwa/updates.js";
import { createPlanningController } from "./app/planning.js";
import { createIdentitiesController } from "./app/identities.js";
import { createEngagementController } from "./app/engagement.js";
import { createBackupController } from "./app/backup.js";
import { createRewardsController } from "./app/rewards.js";
import { createInteractionsController } from "./app/interactions.js";

let guide;

let dropboxUI, updates;
const disclosures = new Map();
const operations = new Set();
function track(promise) { operations.add(promise); promise.then(()=>operations.delete(promise),()=>operations.delete(promise)); return promise; }
async function flushAll() { await Promise.all([...operations]); await flushWrites(); }
let state = await loadState();
if (expireChallenges(state)) await saveState(state);
let page = location.hash.slice(1) || "home";
let pendingAction = null;

let soundCtx = null;
let installPrompt = window.upaInstallEvent || null;
let resumeDecisionAfterEssentials = false;

let pendingDecisionProposal = "";

const app = document.querySelector("#app");
const modalRoot = document.querySelector("#modal-root");
const sheet = modalController(modalRoot,closeModal);
const toastRoot = document.querySelector("#toast-root");

const context = {
  app, celebrate, closeModal, disclosures, escapeHTML, flushAll, formError, installApp, modalRoot, navigate, render, showModal, showUpdateStatus, toast, track,
  get state() { return state; }, set state(value) { state = value; },
  get page() { return page; },
  get updates() { return updates; },
  get pendingAction() { return pendingAction; }, set pendingAction(value) { pendingAction = value; },
  get resumeDecisionAfterEssentials() { return resumeDecisionAfterEssentials; }, set resumeDecisionAfterEssentials(value) { resumeDecisionAfterEssentials = value; },
  get pendingDecisionProposal() { return pendingDecisionProposal; }, set pendingDecisionProposal(value) { pendingDecisionProposal = value; },
};
// Controllers share the current workspace through context; each owns its feature state.
for (const createController of [
  createPlanningController, createIdentitiesController, createEngagementController,
  createBackupController, createRewardsController, createInteractionsController
]) Object.assign(context, createController(context));
const { bindModalInteractions, bindPageInteractions, clearRewardModal, drawAppearance, exportData, handleAction, persist, revokeRewardPreview, rewardAccess, trackAchievement } = context;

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

function formError(message) {
  const form=modalRoot.querySelector('form');
  if(form){let el=form.querySelector('.form-error');if(!el){el=document.createElement('p');el.className="dependency-note form-error";el.setAttribute('role','alert');form.prepend(el);}el.textContent=message;el.scrollIntoView({block:'nearest'});}
  else toast(escapeHTML(message),'🔒');
}

function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }

async function installApp() {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;window.upaInstallEvent=null;
  render();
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
