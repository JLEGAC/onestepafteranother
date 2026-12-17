import { canNotifyVictory, victoryNotificationsEnabled } from "./pwa/victory-notifications.js";
import { collectionHome } from "./rewards/collection-view.js";
import {themeRewards, themeAvailable} from "./appearance.js";
import { previousActions, searchPage, archivePage } from "./journey.js";
import { attrText, language, languageSelect, tr, formatLocale } from "./i18n.js";
import { customSymbol, symbolMark, symbolPicker, symbolText } from "./ui/symbol-picker.js";
import { identityCards, identityIndex, identityDetail, identityForm, actionDependencyField } from "./identity-views.js";
import { identityTitle, blockers, orderedActions } from "./identity.js";
import { getCurrentWeek, mondayISO, stoneProgress, todayISO, weekEndISO } from "./data.js";
import { levelFor } from "./gamification.js";
import { activeHabits, habitStreak, isHabitDone, dateShift } from "./engagement.js";
import { renderCapsulesPage, renderChallengesPage, renderHabitHome, renderHabitsPage, renderRewardsPage } from "./engagement-views.js";

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const safeHref = value => { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : ""; } catch { return ""; } };
const effortMeta = { S: ["S", "⚡", tr("views.moins_de_15_min")], M: ["M", "🐾", tr("views.15_a_30_min")], L: ["L", "💪", tr("views.une_demi_journee_a_2_jours")], XL: ["XL", "🗻", tr("views.une_semaine")], XXL: ["XXL", "🪨", tr("views.un_rocher_a_decouper")] };
const slots = [["morning", "🌅", tr("views.matin")], ["noon", "☀️", tr("views.midi")], ["afternoon", "🌤️", tr("views.apres_midi")], ["evening", "🌙", tr("views.soir")]];

export function appShell(state, page, rewardPreview = false, returning = false) {
  const level = levelFor(state.xp.total);
  const tabs = [["home", "📊", tr("views.accueil")], ["vision", "🏝️", tr("views.vision")], ["cible", "🎯", tr("views.identites")], ["week", "🧭", tr("views.cap_hebdo")], ["habits", "🌱", tr("audit.habits")], ["more", "⋯", tr("audit.more")]];
  const activePage = page.startsWith("identity/") ? "cible" : page === "stones" ? "cible" : ["search","archive","tools","reserve"].includes(page) ? "more" : page;
  return `<header class="topbar"><a class="brand" href="#home" data-page="home" aria-label="${attrText("views.un_pas_apres_l_autre_accueil")}">${language==="en"?`<span class="brand-wordmark"><img src="./assets/icons/icon.svg" alt=""><span>One Step<br>at a Time</span></span>`:`<img src="${esc(new URL('../assets/images/logo.svg',import.meta.url).href)}" alt="">`}</a><div class="topbar-actions"><button class="xp-pill" data-page="progress"> <span aria-hidden="true">✨</span><span><b>${state.xp.total}</b> <small>${tr("views.xp")}</small></span><span class="level-mini">${tr("views.niv_1", level.level)}</span><span class="visually-hidden"> — ${tr("layout.progress")}</span></button><button class="header-icon" data-page="profile" aria-label="${attrText("views.profil")}">${esc(avatarFor(state))}</button><button class="header-icon" data-page="settings" aria-label="${attrText("layout.settings")}">⚙</button><button class="header-icon" data-page="history" aria-label="${attrText("views.ouvrir_l_historique")}">📅</button></div></header><button type="button" class="text-button sync-chip" data-sync hidden></button>
    <main id="page-content" tabindex="-1" class="page-content">${renderPage(state, page, rewardPreview, returning)}</main>
    <nav class="bottom-nav" aria-label="${attrText("views.navigation_principale")}">${tabs.map(([id, icon, label]) => `<button type="button" data-page="${id}" class="nav-item ${activePage === id ? "active" : ""}" aria-current="${activePage === id ? "page" : "false"}"><span>${icon}</span><small>${label}</small></button>`).join("")}</nav>`;
}

export function renderPage(state, page, rewardPreview = false, returning = false) {
  if (page.startsWith("identity/")) {
    try { return identityDetail(state, decodeURIComponent(page.slice(9))); } catch(error) { if(!(error instanceof URIError))throw error;return identityIndex(state); }
  }
  if (page === "search") return searchPage();
  if (page === "archive") return archivePage(state);
  if (page === "more") return `<h1>${tr("audit.more")}</h1><div class="journey-buttons">${[["tools","🧰",tr("views.outils")],["reserve","📥",tr("views.reserve")],["search","🔍",tr("audit.search")],["archive","🗄️",tr("audit.archive")]].map(([route,icon,label])=>`<button class="button button-outline" data-page="${route}"><span aria-hidden="true">${icon}</span> ${label}</button>`).join("")}</div>`;
  if (page === "week") return renderWeek(state);
  if (page === "stones" || page === "cible") return identityIndex(state);
  if (page === "tools") return renderTools(state);
  if (page === "vision") return renderVision(state);
  if (page === "profile") return renderProfile(state);
  if (page === "settings") return renderSettings(state);
  if (page === "progress") return renderProgress(state);
  if (page === "habits") return renderHabitsPage(state);
  if (page === "history") return renderHistoryPage(state);
  if (page === "reserve") return renderReservePage(state);
  if (page === "wins") return renderWinsPage(state);
  if (page === "challenges") return renderChallengesPage(state);
  if (page === "capsules") return renderCapsulesPage(state);
  if (page === "rewards") return renderRewardsPage(state, rewardPreview);
  return renderHome(state, returning);
}

function returnPanel(state) {
  const action = previousActions(state)[0] || state.actions.find(a => ["weekly", "reserve", "unassigned"].includes(a.status));
  return `<section class="rhythm-return"><h2>${tr("rhythm.welcome")}</h2><p>${tr("rhythm.welcomeNote")}</p>${action ? `<p><b>${esc(action.title)}</b></p>` : ""}<div class="journey-buttons">${action ? `<button class="button button-outline" data-action="plan-action" data-id="${esc(action.id)}">${tr("rhythm.resumeAction")}</button><button class="button button-outline" data-action="edit-action" data-id="${esc(action.id)}">${tr("rhythm.lighten")}</button>` : `<button class="button button-outline" data-action="quick-action">${tr("audit.quick")}</button>`}<button class="text-button" data-action="dismiss-return">${tr("views.plus_tard")}</button></div></section>`;
}

function renderHome(state, returning) {
  const week = getCurrentWeek(state);
  const today = todayISO();
  const daily = state.daily[today] || {};
  const focused = state.actions.filter(a => a.weekId === week.id && a.plannedDate === today && ["weekly", "done"].includes(a.status));
  const pinned = state.actions.find(a => a.id === daily.focusActionId && a.weekId === week.id && ["weekly", "done"].includes(a.status));
  if (pinned) { const i = focused.indexOf(pinned); if (i !== -1) focused.splice(i, 1); focused.unshift(pinned); }
  const vision = state.profile.vision || tr("views.ta_vision_commence_par_une_phrase");
  const pendingRetros = state.weeks.filter(item => item.id !== week.id && !item.retro).sort((a, b) => b.start.localeCompare(a.start));
  return `<section class="journey-home"><h1>${tr("audit.today")}</h1><div class="journey-buttons"><button class="button button-primary" data-action="quick-action">${tr("audit.quick")}</button>${previousActions(state).length?`<button class="button button-outline" data-action="resume-week">${tr("audit.resume")}</button>`:""}<button class="button button-outline" data-page="search"><span aria-hidden="true">🔍</span> ${tr("audit.search")}</button></div>${collectionHome(state.collection)}</section>${returning ? returnPanel(state) : ""}${state.preferences.gentleReminders && !daily.dismissedReminder && (!daily.energy || !daily.mood) ? `<div class="gentle-reminder"><span>🌤️</span><span>${tr("views.un_petit_point_avec_toi_meme_tu_peux_le_faire_quand_tu")}</span><button class="icon-button" data-action="dismiss-reminder" aria-label="${attrText("views.plus_tard")}">×</button></div>` : ""}${pendingRetros.length ? `<div class="gentle-reminder retro-reminder"><span>✨</span><span>${tr("views.un_bilan_de_semaine_t_attend_choisis_le_moment_qui_te_c")}</span><button type="button" class="text-button" data-action="retro" data-week="${esc(pendingRetros[0].id)}">${tr("views.le_faire")}</button></div>` : ""}<section class="checkin-card dashboard-checkin"><div class="dashboard-checkin-block"><div class="checkin-heading"><h2>${tr("views.batterie")}</h2><details class="checkin-help"><summary aria-label="${attrText("views.afficher_la_legende_de_la_batterie")}" title="${attrText("views.legende_de_la_batterie")}">ℹ️</summary><div class="checkin-legend">${[[25, tr("views.energie_basse")], [50, tr("views.energie_moyenne")], [75, tr("views.energie_haute")], [100, tr("views.energie_pleine")]].map(([value, label]) => `<span><b>${value}%</b> ${label}</span>`).join("")}</div></details></div><div class="energy-options">${[25, 50, 75, 100].map(n => `<button type="button" data-energy="${n}" class="energy-choice ${daily.energy === n ? "selected" : ""}" aria-label="${attrText("views.batterie_1", n)}">${n}%</button>`).join("")}</div></div><div class="dashboard-checkin-block"><div class="checkin-heading"><h2>${tr("views.humeur")}</h2><details class="checkin-help"><summary aria-label="${attrText("views.afficher_la_legende_de_l_humeur")}" title="${attrText("views.legende_de_l_humeur")}">ℹ️</summary><div class="checkin-legend">${[["🌪️", tr("views.rien_ne_va")], ["🌩️", tr("views.c_est_tres_complique")], ["🌦️", tr("views.c_est_dur_mais_y_a_du_positif")], ["🌤️", tr("views.les_emotions_sont_equilibrees")], ["🌞", tr("views.ca_va_a_merveille_je_me_sens_au_top")]].map(([emoji, label]) => `<span><b>${emoji}</b> ${label}</span>`).join("")}</div></details></div><div class="moods">${[["🌪️", tr("views.rien_ne_va")], ["🌩️", tr("views.c_est_tres_complique")], ["🌦️", tr("views.c_est_dur_mais_y_a_du_positif")], ["🌤️", tr("views.les_emotions_sont_equilibrees")], ["🌞", tr("views.ca_va_a_merveille_je_me_sens_au_top")]].map(([emoji, label]) => `<button type="button" data-mood="${emoji}" class="mood-choice ${daily.mood === emoji ? "selected" : ""}" aria-label="${label}">${emoji}</button>`).join("")}</div></div></section>
    <section class="vision-strip"><div class="vision-orb">✦</div><div><div class="eyebrow">${tr("views.ma_vision")}</div><p>« ${esc(vision)} »</p></div><button type="button" class="icon-button" data-page="vision" aria-label="${attrText("views.ouvrir_ma_vision")}">✎</button></section>
    ${renderHabitHome(state)}
    <section class="section"><div class="section-heading"><h2>${tr("views.focus_du_jour")}</h2><button type="button" class="text-button" data-page="week">${tr("views.voir_la_semaine_complete")}</button></div>${focused.length ? focused.map(a => actionCard(state, a, true)).join("") : `<div class="empty-card slim"><p>${tr("views.aucune_action_choisie_pour_aujourd_hui_tu_peux_garder_c")}</p></div>`}</section>
    <section class="section win-section"><div class="section-heading"><h2>${tr("views.mes_victoires")}</h2><button type="button" class="text-button" data-page="wins">${tr("views.voir_toutes_mes_victoires")}</button></div><form class="victory-form" id="win-form"><div class="inline-add"><input name="win" maxlength="180" placeholder="${attrText("views.de_quoi_es_tu_fier_e_aujourd_hui")}" aria-label="${attrText("views.ajouter_une_victoire")}" required></div><label class="victory-link-label">${tr("views.quelle_identite_cette_victoire_nourrit_elle")} <small>${tr("views.facultatif")}</small><select name="related"><option value="">${tr("views.je_ne_souhaite_pas_la_lier")}</option>${state.stones.map(stone => `<option value="stone:${esc(stone.id)}">${esc(symbolText(stone,"icon","🎯"))} ${esc(stone.title.replace(/^\p{Extended_Pictographic}(?:\uFE0F)?\s*/u, ""))}</option>`).join("")}</select></label><button type="submit" class="button button-primary">${tr("views.enregistrer_ma_victoire")}</button></form><div class="win-list">${(daily.wins || []).map((win, i) => renderVictoryItem(state, win, i)).join("")}</div></section>`;
}

export function actionCard(state, action, compact = false, inWeekList = false) {
  const stone = state.stones.find(s => s.id === action.stoneId) || state.stones.find(s => s.id === state.steps?.find(step => step.id === action.stepId)?.stoneId);
  const blocked = blockers(state, action);
  const step = state.steps.find(s=>s.id===action.stepId);
  const meta = effortMeta[action.effort] || effortMeta.M;
  const primaryButton = action.status === "unassigned"
    ? `<button class="button button-outline button-small" data-action="edit-action" data-id="${esc(action.id)}">${tr("views.rattacher_a_une_identite")}</button><button class="button button-soft button-small" data-action="plan-action" data-id="${esc(action.id)}">${tr("audit.plan")}</button>`
    : action.status === "reserve"
      ? `<button class="button button-soft button-small" data-action="plan-action" data-id="${esc(action.id)}">${tr("views.prevoir_cette_semaine")}</button><button class="button button-complete button-small" data-action="complete-action" data-id="${esc(action.id)}" ${blocked.length ? "disabled" : ""}>${tr("views.terminer")}</button>`
      : `<button class="button button-complete button-small" data-action="complete-action" data-id="${esc(action.id)}" ${blocked.length ? "disabled" : ""}>${tr("views.terminer")}</button>`;
  const pinned = state.daily[todayISO()]?.focusActionId === action.id && ["weekly","done"].includes(action.status);
  const pin = inWeekList && (action.status === "weekly" || (action.status === "done" && pinned)) ? `<button type="button" class="button button-outline button-small focus-toggle" data-action="pin-today" data-id="${esc(action.id)}" aria-pressed="${pinned}">${tr(pinned ? "rhythm.unpin" : "rhythm.pin")}</button>` : "";
  const plannedDay = action.plannedDate ? new Intl.DateTimeFormat(formatLocale, { weekday: "short", day: "numeric", month: "short" }).format(new Date(`${action.plannedDate}T12:00:00`)) : "";
  const scheduleHandle = inWeekList && action.status !== "done" ? `<button type="button" class="week-drag-handle" data-action="schedule-action" data-id="${esc(action.id)}" data-drag-action="${esc(action.id)}" aria-label="${attrText("views.deplacer_1_vers_un_creneau", esc(action.title))}" title="${attrText("views.glisser_vers_un_creneau_ou_selectionner_pour_choisir")}">⠿</button>` : "";
  return `<article class="action-card ${action.status === "done" ? "is-done" : ""} ${compact ? "compact" : ""} ${pinned ? "is-daily-focus" : ""}">${pinned ? `<span class="daily-focus-label">${tr("rhythm.today")}</span>` : ""}<div class="action-top"><span class="stone-label">${stone ? `${symbolMark(stone,"icon","🎯")} ${esc(stone.title)}` : tr("views.a_rattacher_a_une_identite")}</span><span class="effort-chip effort-${meta[0].toLowerCase()}">${meta[1]} ${meta[0]}</span>${scheduleHandle}</div><h3>${esc(action.title)}</h3>${pin}${action.cue ? `<p class="criteria">${tr("rhythm.cueLabel", esc(action.cue))}</p>` : ""}${step ? `<small class="context-badge">${symbolMark(step)} ${esc(step.title)}</small>` : ""}${blocked.length && action.status !== "done" ? `<p class="dependency-note">${tr("views.termine_d_abord_1", blocked.map(b=>esc(b.title)).join(" · "))}</p>` : ""}${action.criteria ? `<p class="criteria"><span>✓</span> ${tr("views.fait_quand_1", esc(action.criteria))}</p>` : ""}${action.status === "done" ? `<div class="done-ribbon">${pinned ? tr("rhythm.focusDone", esc(action.title)) : tr("views.bravo_ce_pas_est_accompli")}</div><button class="text-button" data-action="edit-action" data-id="${esc(action.id)}">${tr("views.modifier_l_action")}</button>` : `<div class="action-footer">${action.slot || plannedDay ? `<span class="slot-tag">${plannedDay ? `📅 ${plannedDay} · ` : ""}${action.slot ? `${slots.find(s => s[0] === action.slot)?.[1] || ""} ${slots.find(s => s[0] === action.slot)?.[2] || ""}` : ""}</span>` : `<span class="reserve-tag">${action.status === "unassigned" ? tr("views.a_rattacher") : action.status === "weekly" ? tr("views.dans_mon_cap") : tr("views.dans_ma_reserve")}</span>`}<div class="action-buttons">${primaryButton}${action.status === "weekly" ? `<button class="block-button" data-action="schedule-action" data-id="${esc(action.id)}">${tr("views.modifier_le_creneau")}</button>` : ""}${action.status === "weekly" && !action.plannedDate ? `<button class="block-button" data-action="plan-today" data-id="${esc(action.id)}">${tr("views.aujourd_hui")}</button>` : ""}${action.status === "weekly" ? `<button class="block-button" data-action="blocked" data-id="${esc(action.id)}">${tr("views.je_bloque")}</button>` : ""}<button class="more-button" data-action="edit-action" data-id="${esc(action.id)}" aria-label="${attrText("views.modifier_l_action")}">${tr("views.modifier")}</button></div></div>`}</article>`;
}

function renderWeek(state) {
  const week = getCurrentWeek(state);
  const actions = orderedActions(state, state.actions.filter(a => a.weekId === week.id));
  const done = actions.filter(a => a.status === "done").length;
  const percent = actions.length ? Math.round(done / actions.length * 100) : 0;
  const fmt = date => new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "long" }).format(new Date(`${date}T12:00:00`));
  const unassigned = state.actions.filter(a => a.status === "unassigned");
  const weekNumber = isoWeekNumber(week.start);
  const days = Array.from({ length: 7 }, (_, index) => dateShift(week.start, index));
  return `<div class="page-title-row"><div><h1>${tr("views.cap_hebdo")} <small class="week-number">${tr("views.semaine_1", weekNumber)}</small></h1></div></div>
    <section class="week-objective"><div class="week-objective-icon">🎯 ➜</div><div><div class="eyebrow">${tr("views.objectif_de_la_semaine")}</div><p>${esc(week.objective || tr("views.quel_cap_prioritaire_veux_tu_garder_cette_semaine"))}</p></div><button type="button" class="icon-button" data-action="edit-weekly-objective" aria-label="${attrText("views.definir_l_objectif_de_la_semaine")}">✎</button></section>
    <section class="week-progress"><div class="week-dates">${tr("views.semaine_du_1_au_2", fmt(week.start), fmt(week.end))}</div><div class="progress-label"><span>${tr("views.1_2_actions_accomplies", done, actions.length)}</span><b>${percent}%</b></div><div class="progress-track"><span style="width:${percent}%"></span></div></section>
    <section class="section"><div class="section-heading"><div class="week-actions-heading"><h2>${tr("views.mes_actions_de_la_semaine")}</h2><span class="count-badge">${actions.length}</span></div><button type="button" class="text-button" data-action="new-action">${tr("views.ajouter_une_action_2")}</button></div>${actions.length ? actions.map(a => actionCard(state, a, false, true)).join("") : `<div class="empty-card slim"><span class="empty-icon">🎯</span><h3>${tr("views.ton_cap_est_encore_ouvert")}</h3><p>${tr("views.choisis_une_action_dans_une_identite_ou_cree_une_nouvel")}</p><button type="button" class="button button-primary" data-action="new-action">${tr("views.ajouter_une_action")} <span>↗</span></button></div>`}</section>
    ${previousActions(state).length ? `<p><button class="button button-outline" data-action="resume-week">${tr("audit.resume")}</button></p>` : ""}
    ${renderWeekCalendar(state, days)}
    ${unassigned.length ? `<section class="section"><div class="section-heading"><div><div class="eyebrow">${tr("views.inbox")}</div><h2>${tr("views.a_rattacher")}</h2></div><span class="count-badge muted">${unassigned.length}</span></div><p class="section-copy">${tr("audit.inboxHelp")}</p>${unassigned.map(a => actionCard(state, a)).join("")}</section>` : ""}
    `;
}

function renderWeekCalendar(state, days) {
  const labels = [tr("views.lundi"), tr("views.mardi"), tr("views.mercredi"), tr("views.jeudi"), tr("views.vendredi"), tr("views.samedi"), tr("views.dimanche")];
  const timeSlots = [["morning", tr("views.matin_2")], ["noon", tr("views.midi_2")], ["afternoon", tr("views.apres_midi_2")], ["evening", tr("views.soir_2")]];
  const renderSlot = (date, label, slot) => {
    const items = orderedActions(state, state.actions.filter(action => action.plannedDate === date && (action.slot || "") === slot && action.status !== "abandoned" && action.status !== "split"));
    return `<section class="week-time-slot ${slot ? "timed-slot" : "all-day-slot"}" data-week-slot="true" data-date="${date}" data-slot="${slot}" tabindex="0" aria-label="${label}"><b>${label}</b>${items.map(action => `<label class="week-slot-action ${action.status === "done" ? "is-done" : ""}"><input type="checkbox" data-action="complete-week-action" data-id="${esc(action.id)}" ${action.status === "done" ? "checked disabled" : blockers(state,action).length ? "disabled" : ""} aria-label="${attrText("views.marquer_1_comme_faite", esc(action.title))}"><span>${esc(action.title)}<small class="context-badge">${esc(state.stones.find(s=>s.id===action.stoneId)?.title || "")}</small>${blockers(state,action).length ? `<small>${tr("views.apres_1", blockers(state,action).map(b=>esc(b.title)).join(" · "))}</small>` : ""}</span></label>`).join("") || `<small class="slot-empty">${tr("views.deposer_ici")}</small>`}</section>`;
  };
  return `<section class="section"><div class="section-heading"><div><h2>${tr("views.mes_blocs_de_temps")}</h2></div></div><p class="form-hint">${tr("views.glisse_une_action_vers_un_creneau_sur_telephone_appuie")}</p><div class="week-calendar-viewport"><div class="week-calendar-track">${days.map((date, index) => {
    const activeSlots = timeSlots.filter(([slot]) => state.actions.some(action => action.plannedDate === date && action.slot === slot && action.status !== "abandoned" && action.status !== "split"));
    const timedSlotHtml = activeSlots.map(([slot, label]) => renderSlot(date, label, slot)).join("");
    return `<article class="week-day-column"><h3>${labels[index]} <small>${date.slice(-2)}</small></h3>${renderSlot(date, tr("views.toute_la_journee"), "")}${timedSlotHtml}</article>`;
  }).join("")}</div></div></section>`;
}

function isoWeekNumber(dateText) {
  const date = new Date(`${dateText}T12:00:00`);
  date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
  const firstThursday = new Date(date.getFullYear(), 0, 4);
  return 1 + Math.round(((date - firstThursday) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}

function renderReservePage(state) {
  const actions = state.actions.filter(action => ["reserve","unassigned"].includes(action.status));
  const rank = new Map((state.reserveOrder || []).map((id, index) => [id, index]));
  actions.sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9));
  return `<div class="page-title-row"><div><h1>${tr("views.reserve")}</h1></div></div>
    <section class="section"><div class="section-heading"><h2>${tr("views.mes_actions_en_reserve")}</h2><span class="count-badge">${actions.length}</span></div>${actions.length ? `<p class="form-hint">${tr("views.fais_glisser_une_action_pour_changer_sa_priorite_les_fl")}</p><div class="reserve-list">${actions.map((action, index) => `<div class="reserve-row" draggable="true" data-reserve-id="${esc(action.id)}"><span class="reserve-grip" aria-hidden="true">⠿</span><div class="reserve-position"><button type="button" class="icon-button" data-action="reserve-move" data-id="${esc(action.id)}" data-delta="-1" aria-label="${attrText("views.monter_1", esc(action.title))}" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" class="icon-button" data-action="reserve-move" data-id="${esc(action.id)}" data-delta="1" aria-label="${attrText("views.descendre_1", esc(action.title))}" ${index === actions.length - 1 ? "disabled" : ""}>↓</button></div>${actionCard(state, action)}</div>`).join("")}</div>` : `<div class="empty-card slim"><p>${tr("views.aucune_action_dans_ta_reserve_pour_le_moment")}</p></div>`}</section>`;
}


function renderVision(state) {
  const profile = state.profile;
  return `<div class="page-title-row"><div><h1>${tr("views.ma_vision_2")}</h1></div><button class="icon-button larger" data-action="edit-vision" aria-label="${attrText("views.modifier_ma_vision")}">✎</button></div>
    <section class="vision-quote-card"><span class="quote-mark">“</span><p>${esc(profile.vision || tr("views.ta_phrase_courte_de_vision_apparaitra_ici"))}</p><small>${tr("views.ma_vision_en_quelques_mots")}</small></section>
    <section class="vision-values"><button class="text-button" data-action="edit-resonance">${tr('board.values')} ✎</button> ${profile.resonance.map(esc).join(' · ')}${profile.qualities?`<p><b>${tr("board.qualities")}</b> · ${esc(profile.qualities)}</p>`:""}</section>
    <section class="section"><div class="section-heading"><h2>${identityTitle(state)}</h2><button class="text-button" data-action="new-stone">${tr("views.ajouter_une_identite")}</button></div>${identityCards(state)}</section>
    <section class="section"><div class="section-heading"><h2>${tr("views.mes_importants")}</h2><button class="text-button" data-action="edit-essentials">${tr("views.modifier")}</button></div>${profile.essentials.length ? `<div class="essential-list">${profile.essentials.map((item, i) => `<div class="essential-item"><span class="essential-number">0${i + 1}</span><span>${esc(item)}</span><span class="essential-spark">✦</span></div>`).join("")}</div>` : `<div class="empty-card slim"><p>${tr("views.ajoute_les_choses_qui_te_donnent_de_l_energie_et_t_aide")}</p><button class="button button-soft" data-action="edit-essentials">${tr("views.ajouter_mes_importants")}</button></div>`}</section>
    <section class="section"><div class="section-heading"><h2>${tr("views.la_vie_que_je_veux_batir")}</h2><button class="icon-button" data-action="edit-story" aria-label="${attrText("views.modifier_mon_recit")}">✎</button></div><div class="story-card">${profile.story ? `<p>${esc(profile.story).replace(/\n/g, "<br>")}</p>` : `<p class="muted-copy">${tr("views.quelques_lignes_pour_imaginer_les_journees_que_tu_rever")}</p>`}<button class="text-button" data-action="edit-story">${profile.story ? tr("views.enrichir_mon_recit") : tr("views.commencer_mon_recit")} →</button></div></section>
    <section class="section"><div class="section-heading"><h2>${tr("views.ce_qui_resonne")}</h2><button type="button" class="text-button" data-action="edit-resonance">${tr("views.modifier")}</button></div><div class="vision-media-actions"><button type="button" class="button button-outline" data-action="edit-resonance">${tr("views.ajouter_des_mots")}</button><label class="button button-outline">${tr("views.ajouter_des_images")}<input id="resonance-image-input" type="file" accept="image/*" multiple hidden></label></div><div class="word-cloud">${profile.resonance.length ? profile.resonance.map((word, i) => `<span class="word-chip word-${i % 4}">${esc(word)}</span>`).join("") : `<span class="muted-copy">${tr("views.les_mots_qui_te_ressemblent_ou_t_aident_a_avancer")}</span>`}</div>${profile.resonanceImages?.length ? `<div class="vision-image-grid">${profile.resonanceImages.map(image => `<figure><button type="button" class="vision-image-open" data-action="view-resonance-image" data-id="${esc(image.id)}" aria-label="${attrText("views.afficher_1_en_grand", esc(image.name || tr("views.cette_image")))}"><img src="${image.dataUrl}" alt="${esc(image.name || tr("views.image_liee_a_ma_vision"))}" loading="lazy"></button><button type="button" class="remove-win" data-action="remove-resonance-image" data-id="${esc(image.id)}" aria-label="${attrText("views.retirer_cette_image")}">×</button></figure>`).join("")}</div>` : ""}</section>`;
}

function renderVictoryItem(state, value, index = null, date = "") {
  const win = typeof value === "string" ? { text: value } : (value || {});
  const linked = win.relatedType === "stone"
    ? state.stones.find(stone => stone.id === win.relatedId)
    : win.relatedType === "action" ? state.actions.find(action => action.id === win.relatedId) : null;
  const label = linked ? `${symbolMark(linked,"icon","🎯")} ${esc(linked.title)}` : "";
  const formattedDate = date ? new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T12:00:00`)) : "";
  return `<div class="win-item"><span>✦</span><span class="win-copy">${esc(win.text || "")}${label ? `<small class="victory-related">${label}</small>` : ""}${formattedDate ? `<small>${esc(formattedDate)}</small>` : ""}</span>${index !== null ? `<button type="button" class="remove-win" data-remove-win="${index}" aria-label="${attrText("views.supprimer_cette_victoire")}">×</button>` : ""}</div>`;
}

let selectedHistoryDate = todayISO();

export function shiftHistoryDate(days) {
  selectedHistoryDate = dateShift(selectedHistoryDate, days);
  if (selectedHistoryDate > todayISO()) selectedHistoryDate = todayISO();
}

export function selectHistoryDate(date) {
  if (date <= todayISO()) selectedHistoryDate = date;
}

function renderHistoryPage(state) {
  const date = selectedHistoryDate;
  const start = mondayISO(new Date(`${date}T12:00:00`));
  const end = weekEndISO(start);
  const dates = Array.from({ length: 7 }, (_, index) => dateShift(start, index));
  const day = state.daily[date] || {};
  const actions = state.actions.filter(action => action.plannedDate === date || action.completedAt?.slice(0, 10) === date);
  const habits = state.habits.filter(habit => {
    const created = habit.createdAtDate || habit.createdAt?.slice(0, 10) || "0000-00-00";
    return created <= date && (!habit.archivedAt || date <= habit.archivedAt);
  });
  const wins = day.wins || [];
  const weekActions = state.actions.filter(action => (action.plannedDate >= start && action.plannedDate <= end) || (action.completedAt?.slice(0, 10) >= start && action.completedAt?.slice(0, 10) <= end));
  const selectedLabel = new Intl.DateTimeFormat(formatLocale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T12:00:00`));
  const weekLabel = `${new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "short" }).format(new Date(`${start}T12:00:00`))} – ${new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "short" }).format(new Date(`${end}T12:00:00`))}`;
  return `<div class="page-title-row"><div><h1>${tr("views.historique")}</h1></div></div>
    <section class="history-week-card"><div class="history-week-heading"><button type="button" class="icon-button" data-action="history-shift" data-days="-7" aria-label="${attrText("views.semaine_precedente")}">‹</button><b>${tr("views.semaine_du_1", esc(weekLabel))}</b><button type="button" class="icon-button" data-action="history-shift" data-days="7" aria-label="${attrText("views.semaine_suivante")}" ${end >= todayISO() ? "disabled" : ""}>›</button></div><div class="history-week-days">${dates.map(dayDate => { const label = new Intl.DateTimeFormat(formatLocale, { weekday: "short" }).format(new Date(`${dayDate}T12:00:00`)); const number = Number(dayDate.slice(-2)); return `<button type="button" data-action="history-date" data-date="${dayDate}" class="history-date ${dayDate === date ? "selected" : ""}" ${dayDate > todayISO() ? "disabled" : ""}><small>${label}</small><b>${number}</b></button>`; }).join("")}</div><div class="history-week-summary">${tr("views.1_action_s_terminee_s_2_planifiee_s_ou_realisee_s", weekActions.filter(action => action.status === "done").length, weekActions.length)}</div></section>
    <div class="history-day-heading"><button type="button" class="icon-button" data-action="history-shift" data-days="-1" aria-label="${attrText("views.jour_precedent")}">‹</button><h2>${esc(selectedLabel)}</h2><button type="button" class="icon-button" data-action="history-shift" data-days="1" aria-label="${attrText("views.jour_suivant")}" ${date >= todayISO() ? "disabled" : ""}>›</button></div>
    <section class="section history-grid"><article class="history-card"><h3>${tr("views.mon_point_du_jour")}</h3><p>${tr("views.batterie_1_2", day.energy ? `${day.energy} %` : tr("views.non_renseignee"))}</p><p>${tr("views.humeur_1", day.mood ? `${esc(day.mood)} ${esc(({"🌪️":tr("views.rien_ne_va"),"🌪":tr("views.rien_ne_va"),"🌩️":tr("views.c_est_tres_complique"),"🌩":tr("views.c_est_tres_complique"),"🌦️":tr("views.c_est_dur_mais_y_a_du_positif"),"🌦":tr("views.c_est_dur_mais_y_a_du_positif"),"🌤️":tr("views.les_emotions_sont_equilibrees"),"🌤":tr("views.les_emotions_sont_equilibrees"),"🌞":tr("views.ca_va_a_merveille_je_me_sens_au_top")})[day.mood] || "")}` : tr("views.non_renseignee"))}</p></article><article class="history-card"><h3>${tr("views.mes_habitudes")}</h3>${habits.length ? habits.map(habit => `<p>${isHabitDone(state, habit.id, date) ? "🟢" : "⚪"} ${esc(habit.title)}</p>`).join("") : `<p>${tr("views.aucune_habitude_pour_cette_date")}</p>`}</article></section>
    <section class="section"><div class="section-heading"><h2>${tr("views.mes_actions")}</h2><span class="count-badge">${actions.length}</span></div>${actions.length ? actions.map(action => `<article class="history-action ${action.status === "done" ? "is-done" : ""}"><b>${action.status === "done" ? "✓" : "○"} ${esc(action.title)}</b><small>${esc(state.stones.find(stone => stone.id === action.stoneId)?.title || tr("views.sans_identite"))} · ${action.status === "done" ? tr("views.terminee") : tr("views.prevue")}</small></article>`).join("") : `<div class="empty-card slim"><p>${tr("views.aucune_action_prevue_ou_terminee_ce_jour_la")}</p></div>`}</section>
    <section class="section"><div class="section-heading"><h2>${tr("views.mes_victoires")}</h2><button type="button" class="text-button" data-page="wins">${tr("views.tout_voir")}</button></div>${wins.length ? wins.map(win => renderVictoryItem(state, win)).join("") : `<p class="muted-copy">${tr("views.aucune_victoire_notee_ce_jour_la")}</p>`}</section>`;
}

function renderWinsPage(state) {
  const allWins = Object.entries(state.daily).flatMap(([date, day]) => (day.wins || []).map(win => ({ date, win }))).sort((a, b) => b.date.localeCompare(a.date));
  const memories = state.weeks.filter(w => w.retro?.souvenir).sort((a,b) => b.start.localeCompare(a.start));
  const memoryList = memories.length ? `<section class="section"><h2>${tr("rhythm.souvenir")}</h2>${memories.map(w => {
    const memo = w.retro.souvenir;
    const date = new Intl.DateTimeFormat(formatLocale, { dateStyle: "long" }).format(new Date(w.start + "T12:00:00"));
    const titles = Array.isArray(memo.actionTitles) ? memo.actionTitles : [];
    return `<article class="rhythm-souvenir"><h3>${esc(date)}</h3><p>${tr("rhythm.souvenirCount", Number(memo.completed) || 0)}${memo.win ? ` · ${esc(memo.win)}` : ""}</p>${titles.length ? `<ul>${titles.map(title => `<li>${esc(title)}</li>`).join("")}</ul>` : ""}</article>`;
  }).join("")}</section>` : "";
  return `<div class="page-title-row"><div><h1>${tr("views.mes_victoires")}</h1></div><span class="count-badge">${allWins.length}</span></div>${memoryList}${allWins.length ? allWins.map(item => renderVictoryItem(state, item.win, null, item.date)).join("") : memories.length ? "" : `<div class="empty-card"><span class="empty-icon">🏆</span><h3>${tr("views.ton_livre_d_or_commence_ici")}</h3><p>${tr("views.une_fierte_un_choix_ou_un_moment_important_peut_devenir")}</p><button type="button" class="button button-primary" data-page="home">${tr("views.ajouter_ma_premiere_victoire")}</button></div>`}<button type="button" class="button button-outline wide" data-page="home">${tr("views.retour_a_l_accueil")}</button>`;
}

function renderTools(state) {
  const level = levelFor(state.xp.total);
  return `<div class="page-title-row"><div><h1>${tr("views.boite_a_outils")}</h1></div><div class="tool-points">✨ ${state.xp.total}</div></div>
    <section class="section"><div class="eyebrow">${tr("views.de_quoi_as_tu_besoin")}</div><div class="need-grid"><button class="need-chip" data-tool-filter="serenity">${tr("views.serenite")}</button><button class="need-chip" data-tool-filter="focus">${tr("views.focus")}</button><button class="need-chip" data-tool-filter="inspiration">${tr("views.inspiration")}</button><button class="need-chip" data-tool-filter="boost">${tr("views.coup_de_boost")}</button></div></section>
    <section class="section"><div class="section-heading"><div><h2>${tr("views.a_portee_de_main")}</h2></div><button class="text-button" data-action="new-tool">${tr("views.ajouter")}</button></div><div class="tool-card" data-categories="serenity"><div class="tool-icon green">🌿</div><div class="tool-copy"><h3>${tr("views.respiration_carree")}</h3><p>${tr("views.4_secondes_pour_inspirer_garder_expirer_et_faire_une_pa")}</p><button class="button button-soft" data-action="breathing">${tr("views.lancer_l_exercice")} <span>↗</span></button></div></div><div class="tool-card" data-categories="focus inspiration"><div class="tool-icon gold">🎯</div><div class="tool-copy"><h3>${tr("views.eclairer_un_choix")}</h3><p>${tr("views.prends_une_decision_en_la_confrontant_a_ce_qui_est_impo")}</p><button class="button button-soft" data-action="decision">${tr("views.ouvrir_l_outil")} <span>↗</span></button></div></div><div class="tool-card" data-categories="boost"><div class="tool-icon coral">🔋</div><div class="tool-copy"><h3>${tr("views.rappelle_toi_tes_victoires")}</h3><p>${tr("views.relis_un_pas_deja_accompli_pour_retrouver_ton_elan")}</p><button class="button button-soft" data-action="past-wins">${tr("views.retrouver_mes_victoires")} <span>↗</span></button></div></div>${(state.tools || []).map(tool => `<div class="tool-card custom-tool" data-categories="${esc(tool.category || "inspiration")}"><div class="tool-icon lilac">${{serenity:"🌿",focus:"🎯",inspiration:"💖",boost:"🔋"}[tool.category] || "✦"}</div><div class="tool-copy"><h3>${esc(tool.title)}</h3><p>${esc(tool.description)}</p>${safeHref(tool.url) ? `<a class="button button-soft" href="${esc(safeHref(tool.url))}" target="_blank" rel="noopener">${tr("views.ouvrir_la_ressource")}</a>` : ""}</div><button class="remove-win" data-action="remove-tool" data-id="${esc(tool.id)}" aria-label="${attrText("views.supprimer_l_outil")}">×</button></div>`).join("")}</section>
    <section class="section"><div class="section-heading"><div><h2>${tr("views.grandir_a_mon_rythme")}</h2></div></div><div class="feature-links"><button data-page="habits"><span>🌱</span><b>${tr("views.suivi_des_habitudes")}</b><small>${tr("views.1_active_s_calendrier_et_series", state.habits.filter(item => item.active !== false).length)}</small><i>→</i></button><button data-page="challenges"><span>🎯</span><b>${tr("views.defis_du_cap")}</b><small>${tr("views.1_en_cours_sans_penalite", state.challenges.filter(item => item.status === "active").length)}</small><i>→</i></button><button data-page="capsules"><span>🎬</span><b>${tr("views.capsules_video")}</b><small>${tr("views.1_dans_ma_collection", state.capsules.length)}</small><i>→</i></button><button data-page="rewards"><span>🏆</span><b>${tr("views.mes_recompenses")}</b><small>${tr("views.badges_et_ambiances_debloquees")}</small><i>→</i></button></div></section>
    <section class="xp-card"><div class="xp-orbit">✦</div><div><div class="eyebrow">${tr("views.ton_elan")}</div><h2>${tr("views.niveau_1_2", level.level, level.title)}</h2><p>${tr("views.1_100_xp_vers_le_prochain_niveau", level.into)}</p><div class="level-track"><span style="width:${level.into}%"></span></div></div></section>`;
}

const avatars = ["👤","🌱","🌿","🍀","🌻","🦊","🐦","🐢","🦋","🌙","⭐","🌊"];
export const avatarFor = state => customSymbol(state.profile.avatar) || avatars[0];
export function avatarForm(state) {
  return modal(tr("layout.avatar"),`<form id="avatar-form">${symbolPicker({avatar:avatarFor(state)}, "avatar", avatars[0], avatars)}</form>`,`<button class="button button-primary" type="submit" form="avatar-form">${tr("views.enregistrer")}</button>`);
}

function progressionCard(state) {
  const level = levelFor(state.xp.total);
  return `<section class="xp-profile-card"><div class="big-xp">✨ ${state.xp.total}</div><div class="eyebrow">${tr("views.points_d_elan")}</div><p>${tr("views.chaque_pas_nourrit_ta_progression_et_debloque_des_optio")}</p><div class="level-track" aria-hidden="true"><span style="width:${level.into}%"></span></div><b>${tr("views.niveau_1_2", level.level, level.title)}</b><button type="button" class="button button-soft rewards-link" data-page="rewards">${tr("views.voir_mes_badges_et_recompenses")}</button></section>`;
}

function renderProgress(state) {
  return `<div class="page-title-row"><h1>${tr("layout.progress")}</h1></div>${progressionCard(state)}`;
}

function renderProfile(state) {
  return `<div class="page-title-row"><h1>${tr("views.profil")}</h1><button type="button" class="button button-outline profile-avatar" data-action="avatar"><span aria-hidden="true">${esc(avatarFor(state))}</span>${tr("layout.avatar")}</button></div>
    ${progressionCard(state)}
    ${personalPreferences(state)}
    <section class="section profile-links"><a href="./presentation${language==="fr"?"":"."+esc(language)}.html">${tr("views.a_propos")}</a> · <a href="./confidentialite${language==="fr"?"":"."+esc(language)}.html">${tr("views.confidentialite")}</a></section>`;
}

function personalPreferences(state) {
  return `<section class="section"><div class="section-heading"><div><div class="eyebrow">${tr("views.mes_preferences")}</div><h2>${tr("views.a_mon_rythme")}</h2></div></div>${languageSelect()}<label class="preference-row"><b>${tr("audit.theme")}</b><select data-theme-select>${themeRewards.filter(t=>themeAvailable(t,state)).map(t=>`<option value="${t.id}" ${t.id===state.preferences.theme?"selected":""}>${esc(t.name)}</option>`).join("")}</select></label>${canNotifyVictory()?`<div class="victory-notification-options"><label class="preference-row"><span><b>${tr("notify.title")}</b><small>${tr("notify.hint")}</small></span><input type="checkbox" data-victory-notify ${victoryNotificationsEnabled()?"checked":""}></label><button type="button" class="button button-outline" data-victory-notify-test ${victoryNotificationsEnabled()?"":"hidden"}>${tr("notify.test")}</button><p class="form-hint" data-victory-notify-status role="status"></p></div>`:""}<label class="preference-row"><span><b>${tr("views.petit_rappel_dans_l_application")}</b><small>${tr("views.afficher_un_rappel_doux_au_prochain_passage_si_je_n_ai")}</small></span><input type="checkbox" data-setting="gentleReminders" ${state.preferences.gentleReminders ? "checked" : ""}></label><label class="preference-row"><span><b>${tr("views.theme_sombre")}</b><small>${tr("views.choisir_une_apparence_plus_douce_dans_les_environnement")}</small></span><input type="checkbox" data-setting="darkMode" ${state.preferences.darkMode ? "checked" : ""}></label><label class="preference-row"><span><b>${tr("views.son_de_celebration")}</b><small>${tr("views.une_courte_note_quand_un_pas_est_accompli")}</small></span><input type="checkbox" data-setting="sound" ${state.preferences.sound ? "checked" : ""}></label><label class="preference-row"><span><b>${tr("rewards.notices")}</b></span><input type="checkbox" data-setting="achievementNotices" ${state.preferences.achievementNotices !== false ? "checked" : ""}></label></section>`;
}

function renderSettings(state) {
  return `<div class="page-title-row"><div><h1>${tr("layout.settings")}</h1></div><span class="profile-orb" aria-hidden="true">⚙</span></div><section id="provider-settings" class="section"></section><section id="dropbox-account" class="section cloud-account"></section>
    <section class="section"><div class="section-heading"><div><div class="eyebrow">${tr("views.mes_donnees")}</div><h2>${tr("views.a_toi_de_les_garder")}</h2></div></div><div class="backup-actions"><button type="button" class="backup-icon-button" data-action="export" aria-label="${attrText("views.exporter_ma_sauvegarde")}" title="${attrText("views.exporter_ma_sauvegarde")}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4h15l6 6v17H5z M20 4v6h6 M10 19h13 M19 15l4 4-4 4"/></svg></button><button type="button" class="backup-icon-button" data-action="import" aria-label="${attrText("views.importer_une_sauvegarde")}" title="${attrText("views.importer_une_sauvegarde")}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4h15l6 6v17H5z M20 4v6h6 M10 19h13 M14 15l-4 4 4 4"/></svg></button></div><button class="button button-outline" data-action="restore-local-backup">${tr("projectAI.restore")}</button><div class="local-note"><span>🔒</span><span>${tr("views.une_copie_reste_sur_cet_appareil_connecte_toi_dans_mon")}</span></div><p class="install-help">${tr("views.installation_android_menu_du_navigateur_installer_iphon")}</p></section>
    <section class="section update-settings"><h2>${tr("views.mises_a_jour")}</h2><label class="preference-row"><span><b>${tr("views.verifier_automatiquement_les_mises_a_jour_a_l_ouverture")}</b><small>${tr("views.la_verification_automatique_ne_t_impose_pas_d_installer")}</small></span><input type="checkbox" data-setting="autoUpdates" ${state.preferences.autoUpdates !== false ? "checked" : ""}></label><button class="button button-outline" data-action="check-update">${tr("views.verifier_maintenant")}</button><p id="update-check-status" role="status" aria-live="polite"></p><p class="form-hint">${tr("views.le_navigateur_peut_aussi_rechercher_une_mise_a_jour_de")}</p></section>
    <section class="section"><button class="danger-link" data-action="reset">${tr("views.effacer_toutes_mes_donnees")}</button></section>`;
}

export function modal(title, body, footer = "", dismissLabel = tr("views.annuler")) {
  return `<dialog class="modal-backdrop" aria-labelledby="modal-title"><section class="modal-card" tabindex="-1"><div class="modal-head"><button type="button" class="text-button" data-action="close-modal">${esc(dismissLabel)}</button><h2 id="modal-title">${esc(title)}</h2><span></span></div><div class="modal-body">${body}</div>${footer ? `<div class="modal-foot">${footer}</div>` : ""}</section></dialog>`;
}

export function weeklyObjectiveForm(state) {
  const week = getCurrentWeek(state);
  const body = `<form id="weekly-objective-form"><label>${tr("views.mon_objectif_prioritaire_cette_semaine")}<textarea name="objective" rows="3" maxlength="180" placeholder="${attrText("views.ex_montrer_une_premiere_version_de_l_appli")}">${esc(week.objective || "")}</textarea></label><p class="form-hint">${tr("views.un_cap_simple_t_aide_a_choisir_les_actions_qui_comptent")}</p></form>`;
  return modal(tr("views.mon_objectif_de_la_semaine"), body, `<button type="submit" class="button button-primary wide" form="weekly-objective-form">${tr("views.enregistrer_mon_cap")}</button>`);
}

export function scheduleActionForm(state, action) {
  const week = getCurrentWeek(state);
  const days = Array.from({ length: 7 }, (_, index) => dateShift(week.start, index));
  const dayOptions = days.map(date => {
    const label = new Intl.DateTimeFormat(formatLocale, { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T12:00:00`));
    return `<option value="${date}" ${action.plannedDate === date ? "selected" : ""}>${esc(label)}</option>`;
  }).join("");
  const slotOptions = slots.map(([id, icon, label]) => `<option value="${id}" ${action.slot === id ? "selected" : ""}>${icon} ${label}</option>`).join("");
  const body = `<form id="schedule-action-form"><input type="hidden" name="id" value="${esc(action.id)}"><p class="form-hint">${esc(action.title)}</p><label>${tr("views.jour")}<select name="date" required><option value="" disabled ${days.includes(action.plannedDate) ? "" : "selected"}>${tr("views.choisir_un_jour")}</option>${dayOptions}</select></label><label>${tr("views.moment")}<select name="slot"><option value="" ${action.slot ? "" : "selected"}>${tr("views.toute_la_journee")}</option>${slotOptions}</select></label><p class="form-hint">${tr("views.tu_peux_aussi_glisser_l_action_vers_un_creneau_du_plann")}</p></form>`;
  return modal(tr("views.choisir_un_creneau"), body, `<button type="submit" class="button button-primary wide" form="schedule-action-form">${tr("views.placer_l_action")}</button>`);
}

export function actionForm(state, action = null, preselectedStone = "", preselectedStep = "") {
  const selected = action?.stoneId || preselectedStone;
  const stoneOptions = state.stones.map(s => `<option value="${s.id}" ${selected === s.id ? "selected" : ""}>${esc(symbolText(s,"icon","🎯"))} ${esc(s.title.replace(/^\p{Extended_Pictographic}(?:\uFE0F)?\s*/u, ""))}</option>`).join("");
  const selectedStep = action?.stepId || preselectedStep;
  const stepOptions = (state.steps || []).filter(step => step.stoneId === selected).map(step => `<option value="${esc(step.id)}" ${selectedStep === step.id ? "selected" : ""}>${esc(step.title)}</option>`).join("");
  const week = getCurrentWeek(state);
  const body = `<form id="action-form"><p class="form-hint">${tr("views.une_petite_action_precise_et_terminable_environ_15_minu")}</p><label>${tr("views.intitule_concret")}<input name="title" required maxlength="120" placeholder="${attrText("views.ex_ecrire_300_mots_d_introduction")}" value="${esc(action?.title || "")}"></label><label>${tr("views.identite")} <select name="stoneId"><option value="">${tr("views.a_rattacher_plus_tard")}</option>${stoneOptions}</select></label><label>${tr("views.etape")} <small>${tr("views.facultatif")}</small><select name="stepId"><option value="">${tr("views.rattacher_directement_a_l_identite")}</option>${stepOptions}</select></label><p class="form-hint">${tr("views.tu_peux_rattacher_l_action_a_l_identite_ou_a_l_une_de_s")}</p>${actionDependencyField(state, action)}<fieldset><legend>${tr("views.taille_d_effort")}</legend><div class="effort-options">${Object.entries(effortMeta).map(([key, meta]) => `<label class="effort-option"><input type="radio" name="effort" value="${key}" ${((action?.effort || "S") === key) ? "checked" : ""}><span class="effort-choice"><b>${meta[1]} ${key}</b><small>${meta[2]}</small></span></label>`).join("")}</div><div class="xxl-note" id="xxl-note" hidden>${tr("views.c_est_un_rocher_decoupons_le_en_quelques_actions_plus_l")} <button type="button" class="text-button" data-action="split-action">${tr("views.decouper_cette_action")}</button></div></fieldset><label>${tr("views.critere_de_reussite")} <textarea name="criteria" rows="2" placeholder="${attrText("views.comment_sauras_tu_que_c_est_fait")}">${esc(action?.criteria || "")}</textarea></label><fieldset><legend>${tr("views.dans_mon_cap_hebdo")}</legend><div class="segmented"><label><input type="radio" name="inWeek" value="yes" ${action?.weekId === week.id ? "checked" : ""}><span>${tr("views.oui_cette_semaine")}</span></label><label><input type="radio" name="inWeek" value="no" ${!action || action.weekId !== week.id ? "checked" : ""}><span>${tr("views.non_dans_ma_reserve")}</span></label></div></fieldset><label>${tr("views.jour_prevu")} <small>${tr("views.facultatif")}</small><input name="plannedDate" type="date" min="${week.start}" max="${week.end}" value="${esc(action?.plannedDate || "")}"></label><fieldset><legend>${tr("views.bloc_de_journee")} <small>${tr("views.facultatif")}</small></legend><div class="slot-options"><label><input type="radio" name="slot" value="" ${!action?.slot ? "checked" : ""}><span>◌<small>${tr("views.toute_la_journee")}</small></span></label>${slots.map(([key, icon, name]) => `<label><input type="radio" name="slot" value="${key}" ${action?.slot === key ? "checked" : ""}><span>${icon}<small>${name}</small></span></label>`).join("")}</div></fieldset><input type="hidden" name="id" value="${action?.id || ""}"><label>${tr("rhythm.cue")}<input name="cue" maxlength="120" value="${esc(action?.cue || "")}" placeholder="${attrText("rhythm.cueExample")}"></label></form>`;
  return modal(action ? tr("views.modifier_la_micro_action") : tr("views.creer_une_micro_action"), body, `<button class="button button-primary wide" form="action-form">${action ? tr("views.enregistrer") : tr("views.poser_cette_action")}</button>`);
}

export const stoneForm = identityForm;

export function stepForm(stoneId, step = null) {
  const body = `<form id="step-form"><input type="hidden" name="stoneId" value="${esc(stoneId)}"><input type="hidden" name="id" value="${esc(step?.id || "")}"><label>${tr("views.nom_de_l_etape")}<input name="title" required maxlength="80" placeholder="${attrText("views.ex_preparer_le_plan")}" value="${esc(step?.title || "")}"></label></form>`;
  return modal(step ? tr("views.modifier_l_etape") : tr("views.ajouter_une_etape"), body, `<button class="button button-primary wide" form="step-form">${step ? tr("views.enregistrer") : tr("views.ajouter_l_etape")}</button>`);
}

export function visionForm(state, mode = "vision") {
  const p = state.profile;
  let body = "";
  let title = tr("views.ma_vision_2");
  if (mode === "vision") body = `<form id="vision-form"><label>${tr("views.ma_vision_en_une_phrase_courte")}<input name="vision" required maxlength="180" placeholder="${attrText("views.ex_creer_dans_la_joie_preserver_ma_paix_d_esprit_et_ray")}" value="${esc(p.vision)}"></label><label>${tr("board.qualities")} <small>${tr("identity_views.facultatif")}</small><textarea name="qualities" rows="2" maxlength="240">${esc(p.qualities)}</textarea></label><p class="form-hint">${tr("views.cette_phrase_est_le_point_de_depart_tu_pourras_complete")}</p></form>`;
  if (mode === "story") { title = tr("views.mon_recit_de_vie_ideal"); body = `<form id="story-form"><label>${tr("views.quelques_lignes_pour_imaginer_ta_vie")}<textarea name="story" rows="8" placeholder="${attrText("views.mes_journees_commencent_dans_le_calme")}">${esc(p.story)}</textarea></label></form>`; }
  if (mode === "essentials") { title = tr("views.mes_importants"); body = `<form id="essentials-form"><p class="form-hint">${tr("views.ce_sont_les_choses_qui_te_donnent_de_l_energie_et_te_pe")}</p><label>${tr("views.ce_que_je_veux_preserver_ou_faire_grandir")}<textarea name="items" rows="6" placeholder="${attrText("views.authenticite_moi_sans_limite_10_profondeur_intensite_pr")}">${esc(p.essentials.join("\n"))}</textarea></label></form>`; }
  if (mode === "resonance") { title = tr("views.mes_mots_reperes"); body = `<form id="resonance-form"><label>${tr("views.un_mot_ou_une_valeur_par_ligne")}<textarea name="items" rows="5" placeholder="${attrText("views.liberte_10_douceur_10_creativite")}">${esc(p.resonance.join("\n"))}</textarea></label></form>`; }
  if (mode === "guides") { title = tr("views.mes_figures_guides"); body = `<form id="guides-form"><p class="form-hint">${tr("views.une_figure_par_ligne_au_format_emoji_nom_energie_ou_qua")}</p><label>${tr("views.mes_inspirations")}<textarea name="items" rows="6" placeholder="${attrText("views.l_audacieuse_confiance_elan_10_la_sereine_calme_enracin")}">${esc(p.guides.map(g => `${g.emoji} | ${g.name} | ${g.qualities}`).join("\n"))}</textarea></label></form>`; }
  return modal(title, body, `<button class="button button-primary wide" form="${mode}-form">${tr("views.enregistrer")}</button>`);
}

export function decisionForm(state, proposal = "") {
  const essentials = state.profile.essentials;
  const body = `<form id="decision-form"><label>${tr("views.quelle_proposition_hesites_tu_a_accepter")}<input name="proposal" required maxlength="180" placeholder="${attrText("views.ex_animer_un_atelier_samedi_matin")}" value="${esc(proposal)}"></label>${essentials.length ? `<div class="decision-values"><p>${tr("views.passe_la_au_crible_de_ce_qui_est_important_pour_toi")}</p>${essentials.map((item, i) => `<fieldset><legend>${tr("views.1_est_ce_aligne_avec_2", i + 1, esc(item))}</legend><div class="segmented"><label><input type="radio" name="value-${i}" value="yes" required><span>${tr("views.oui")}</span></label><label><input type="radio" name="value-${i}" value="mixed"><span>${tr("views.non_mitige")}</span></label></div></fieldset>`).join("")}</div>` : `<div class="empty-card slim"><p>${tr("views.pour_eclairer_ce_choix_note_d_abord_une_ou_deux_choses")}</p><button type="button" class="button button-soft" data-action="edit-essentials" data-resume-decision="true">${tr("views.ajouter_mes_importants_2")}</button></div>`}</form>`;
  return modal(tr("views.eclairer_un_choix"), body, `<button class="button button-primary wide" form="decision-form" ${essentials.length ? "" : "disabled"}>${tr("views.voir_ce_qui_resonne")}</button>`);
}

export function retroForm(state, weekId = "") {
  const week = state.weeks.find(item => item.id === weekId) || getCurrentWeek(state);
  const actions = state.actions.filter(a => a.weekId === week.id && a.status !== "done");
  const wins = Object.entries(state.daily).filter(([date, d]) => date >= week.start && date <= week.end).flatMap(([, d]) => d.wins || []);
  const completed = state.actions.filter(a => a.weekId === week.id && a.status === "done").length;
  const prompt = completed ? tr("views.qu_est_ce_qui_t_a_aide_a_avancer_cette_semaine") : tr("views.meme_une_semaine_sans_action_terminee_peut_t_apprendre");
  const body = `<form id="retro-form"><input type="hidden" name="weekId" value="${esc(week.id)}"><div class="retro-celebrate"><span>🎉</span><h3>${completed ? tr("views.regarde_le_chemin_parcouru") : tr("views.merci_d_avoir_pris_ce_temps")}</h3><p>${tr("views.1_micro_action_s_terminee_s_2_xp_cumules", completed, state.xp.total)}</p></div>${wins.length ? `<div class="retro-wins"><b>${tr("views.deja_note_dans_ton_livre_d_or")}</b>${wins.slice(0, 4).map(win => `<p>✦ ${esc(typeof win === "string" ? win : win?.text || "")}</p>`).join("")}</div>` : ""}<label>${tr("views.une_victoire_oubliee")}<textarea name="win" rows="2" placeholder="${attrText("views.un_moment_une_avancee_un_choix")}"></textarea></label><label>${prompt}<textarea name="mirror" rows="3" placeholder="${attrText("views.quelques_mots_sans_chercher_la_bonne_reponse")}">${esc(week.retro?.mirror || "")}</textarea></label>${actions.length ? `<div class="retro-remaining"><b>${tr("views.que_souhaites_tu_faire_des_actions_restantes")}</b>${actions.map(a => `<div class="remaining-row"><span>${esc(a.title)}</span><select name="remaining-${a.id}"><option value="reserve">${tr("views.reporter_dans_ma_reserve")}</option><option value="split">${tr("views.decouper_en_actions_plus_petites")}</option><option value="drop">${tr("views.abandonner")}</option></select><select name="reason-${a.id}" aria-label="${attrText("views.raison_du_report")}"><option value="">${tr("views.raison_facultatif")}</option><option value="blocked">${tr("views.j_ai_ete_bloque_e")}</option><option value="too-big">${tr("views.action_trop_grande")}</option><option value="less-important">${tr("views.moins_prioritaire")}</option><option value="unexpected">${tr("views.imprevu")}</option></select></div>`).join("")}</div>` : `<p class="form-hint">${tr("views.aucune_action_ne_reste_en_suspens_savoure_cette_avancee")}</p>`}<label class="inline-toggle"><input type="checkbox" name="saveSouvenir" ${week.retro?.souvenir?"checked":""}> ${tr("rhythm.souvenirSave")}</label></form>`;
  return modal(tr("views.retrospective_du_cap_hebdo"), body, `<button type="submit" class="button button-primary wide" form="retro-form">${tr("views.cloturer_ma_semaine")}</button>`);
}

export function blockerForm(action) {
  const body = `<form id="blocker-form"><div class="blocker-intro"><span>🧭</span><p>${tr("views.un_blocage_est_une_information_pas_un_echec_qu_est_ce_q")}</p></div><label>${tr("views.qu_est_ce_qui_coince")} <small>${tr("views.facultatif")}</small><textarea name="reason" rows="2" placeholder="${attrText("views.manque_de_temps_besoin_d_aide_etape_floue")}">${esc(action.blockerReason || "")}</textarea></label><input type="hidden" name="id" value="${esc(action.id)}"><div class="blocker-choices"><button type="submit" name="choice" value="reduce">${tr("views.reduire_l_effort")}</button><button type="submit" name="choice" value="split">${tr("views.decouper_l_action")}</button><button type="submit" name="choice" value="help">${tr("views.garder_dans_mon_cap")}</button><button type="submit" name="choice" value="reserve">${tr("views.reporter_dans_ma_reserve")}</button></div></form>`;
  return modal(tr("views.on_ajuste_le_pas"), body);
}

export function customToolForm() {
  const body = `<form id="custom-tool-form"><label>${tr("views.nom_de_l_outil")}<input name="title" required maxlength="70" placeholder="${attrText("views.ex_marcher_5_minutes")}"></label><label>${tr("views.comment_l_utiliser")}<textarea name="description" required rows="3" placeholder="${attrText("views.une_consigne_courte_une_phrase_qui_aide")}"></textarea></label><label>${tr("views.categorie")}<select name="category"><option value="serenity">${tr("views.serenite_2")}</option><option value="focus">${tr("views.focus_2")}</option><option value="inspiration">${tr("views.inspiration_2")}</option><option value="boost">${tr("views.coup_de_boost_2")}</option></select></label><label>${tr("views.emoji")}<input name="emoji" maxlength="4" value="✨"></label><label>${tr("views.lien_facultatif")}<input name="url" type="url" placeholder="${attrText("views.https")}"></label></form>`;
  return modal(tr("views.ajouter_un_outil_minute"), body, `<button class="button button-primary wide" form="custom-tool-form">${tr("views.ajouter_a_ma_boite")}</button>`);
}
