import { collectionBody } from "./rewards/collection-view.js";
import { rewardOverview, renderRewardOverview } from "./rewards/overview.js";
import { habitPaused, habitTarget } from "./habit-rhythm.js";
import { achievementCards } from "./rewards/achievements.js";
import { themeAvailable } from "./appearance.js";
import { attrText, tr, formatLocale } from "./i18n.js";
import { symbolPicker, symbolMark, symbolText } from "./ui/symbol-picker.js";
import { listRewards } from "./rewards/rewards.js";
import { badgesFor, themeRewards, levelFor } from "./gamification.js";
import { activeHabits, dateShift, habitDaySummary, habitStreak, isHabitDone, monthGrid, isoFromMonthDay, challengeProgress } from "./engagement.js";
import { mondayISO, todayISO } from "./data.js";

const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const categories = { serenity: ["🌿", tr("engagement_views.serenite")], focus: ["🎯", tr("engagement_views.focus")], inspiration: ["💖", tr("engagement_views.inspiration")], boost: ["🔋", tr("engagement_views.coup_de_boost")] };
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedHabitId = "";
let selectedHabitDate = todayISO();

export function changeHabitMonth(offset) {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1);
}

export function selectHabitFilter(id = "") { selectedHabitId = id; }
export function selectHabitDate(date) { selectedHabitDate = date; }

function habitCell(state, day, selected) {
  if (!day) return `<span class="habit-day-cell empty"></span>`;
  const date = isoFromMonthDay(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
  const today = date === todayISO();
  if (date > todayISO()) return `<span class="habit-day-cell future${today ? " is-today" : ""}">${day}</span>`;
  if (selected) {
    const done = isHabitDone(state, selected, date);
    return `<button class="habit-day-cell ${done ? "h100" : "h0"}${today ? " is-today" : ""}${selectedHabitDate === date ? " is-selected" : ""}" data-action="habit-date" data-date="${date}" aria-label="${day} : ${done ? tr("engagement_views.habitude_tenue") : tr("engagement_views.non_renseigne")}">${day}</button>`;
  }
  const summary = habitDaySummary(state, date);
  const tone = summary.total === 0 || summary.done === 0 ? "h0" : summary.percent === 100 ? "h100" : summary.percent >= 50 ? "h50" : "h1";
  return `<button class="habit-day-cell ${tone}${today ? " is-today" : ""}${selectedHabitDate === date ? " is-selected" : ""}" data-action="habit-date" data-date="${date}" title="${attrText("engagement_views.1_2_habitudes", summary.done, summary.total)}">${day}</button>`;
}

function habitRhythm(state,habit) {
  const week=mondayISO();
  const count=Object.entries(state.habitLogs||{}).filter(([date,items])=>date>=week&&date<=todayISO()&&items?.[habit.id]).length;
  const paused=habitPaused(habit,todayISO());
  return `<small class="habit-rhythm">${tr("rhythm.weekly",count,habitTarget(habit))}${paused?` · ${tr("rhythm.paused")}`:""}</small>`;
}

export function renderHabitsPage(state) {
  const habits = activeHabits(state);
  const summary = habitDaySummary(state, todayISO());
  const filter = habits.some(habit => habit.id === selectedHabitId) ? selectedHabitId : "";
  selectedHabitId = filter;
  const currentHabit = habits.find(habit => habit.id === filter);
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const monthName = new Intl.DateTimeFormat(formatLocale, { month: "long", year: "numeric" }).format(calendarMonth);
  const cells = monthGrid(year, month);
  const filteredLogs = currentHabit ? Object.entries(state.habitLogs).filter(([, day]) => day[currentHabit.id]).length : 0;
  const streak = currentHabit ? habitStreak(state, currentHabit.id) : 0;
  const totalPoints = state.xp.events.filter(item => ["habit", "habit-grand-slam", "habit-streak"].includes(item.reason)).reduce((sum, item) => sum + item.amount, 0);
  const selectedSummary = habitDaySummary(state, selectedHabitDate);
  const selectedHabits = (currentHabit ? [currentHabit] : habits).filter(habit => {
    const created = habit.createdAtDate || habit.createdAt?.slice(0, 10) || "0000-00-00";
    const archived = habit.archivedAt || "9999-99-99";
    return created <= selectedHabitDate && selectedHabitDate <= archived;
  });
  const dateEvents = state.xp.events.filter(item => item.reason === "habit" && item.key.endsWith(`:${selectedHabitDate}`));
  const basePoints = dateEvents.reduce((sum, item) => sum + item.amount, 0);
  const streakBonus = state.xp.events.filter(item => item.reason === "habit-streak" && item.key.split(":").at(-2) === selectedHabitDate).reduce((sum, item) => sum + item.amount, 0);
  const grandSlam = state.xp.events.find(item => item.reason === "habit-grand-slam" && item.key === selectedHabitDate);
  const detailDate = new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "long" }).format(new Date(`${selectedHabitDate}T12:00:00`));
  return `<div class="page-title-row"><div><h1>${tr("engagement_views.habitudes")}</h1></div><button class="round-add" data-action="new-habit" aria-label="${attrText("engagement_views.ajouter_une_habitude")}">+</button></div>
    <section class="habit-today-card"><div><div class="eyebrow">${tr("engagement_views.aujourd_hui")}</div><h2>${tr("engagement_views.1_2_habitudes", summary.done, summary.total)}</h2></div><strong>${tr("engagement_views.1_xp", state.xp.total)}</strong><div class="progress-track"><span style="width:${summary.percent}%"></span></div><small>${tr("engagement_views.1_xp_par_habitude_1_si_liee_a_une_identite_grand_chelem")}</small><small>${tr("engagement_views.une_serie_individuelle_rapporte_30_xp_au_21e_jour_et_60")}</small></section>
    <section class="section"><div class="section-heading"><div><div class="eyebrow">${tr("engagement_views.mes_habitudes")}</div><h2>${tr("engagement_views.mon_rythme_mes_reperes")}</h2></div><span class="count-badge">${habits.length}</span></div>
    ${habits.length ? habits.map(habit => `<article class="habit-row"><button class="habit-check ${isHabitDone(state, habit.id) ? "checked" : ""}" data-action="toggle-habit" data-id="${esc(habit.id)}" ${habitPaused(habit,todayISO())?"disabled":""} aria-label="${isHabitDone(state, habit.id) ? tr("engagement_views.decocher") : tr("engagement_views.valider")} ${esc(habit.title)}">${isHabitDone(state, habit.id) ? "✓" : ""}</button><button class="habit-row-copy" data-action="habit-filter" data-id="${esc(habit.id)}"><b>${habitSymbol(state,habit)} ${esc(habit.title)}</b>${habit.linkedStoneId ? `<small class="context-badge">${esc(state.stones.find(s=>s.id===habit.linkedStoneId)?.title || "")}</small>` : ""}<small>${tr("engagement_views.1_2_3_j", esc(habit.description || ""), habit.description ? " · " : "", habitStreak(state, habit.id))}</small>${habitRhythm(state,habit)}</button><button class="more-button" data-action="edit-habit" data-id="${esc(habit.id)}" aria-label="${attrText("engagement_views.modifier")}">···</button></article>`).join("") : `<div class="empty-card slim"><h3>${tr("engagement_views.choisis_un_petit_rituel")}</h3><p>${tr("engagement_views.une_habitude_peut_soutenir_une_identite_ou_simplement_t")}</p><button class="button button-primary" data-action="new-habit">${tr("engagement_views.ajouter_ma_premiere_habitude")}</button></div>`}</section>
    <section class="section habit-calendar-section"><div class="section-heading"><div><div class="eyebrow">${tr("engagement_views.ton_histoire_en_couleurs")}</div><h2>${tr("engagement_views.calendrier")}</h2></div></div>
      <div class="habit-filters"><button class="need-chip ${!filter ? "selected" : ""}" data-action="habit-filter" data-id="">${tr("engagement_views.toutes")}</button>${habits.map(habit => `<button class="need-chip ${filter === habit.id ? "selected" : ""}" data-action="habit-filter" data-id="${esc(habit.id)}">${habitSymbol(state,habit)} ${esc(habit.title)}</button>`).join("")}</div>
      <div class="calendar-heading"><button class="icon-button" data-action="habit-month" data-offset="-1" aria-label="${attrText("engagement_views.mois_precedent")}">‹</button><b>${esc(monthName)}</b><button class="icon-button" data-action="habit-month" data-offset="1" aria-label="${attrText("engagement_views.mois_suivant")}">›</button></div>
      <div class="habit-calendar"><div class="weekday">L</div><div class="weekday">M</div><div class="weekday">M</div><div class="weekday">${tr("engagement_views.j")}</div><div class="weekday">${tr("engagement_views.v")}</div><div class="weekday">S</div><div class="weekday">${tr("engagement_views.d")}</div>${cells.map(day => habitCell(state, day, filter)).join("")}</div>
      <div class="habit-legend"><span><i class="h0"></i> ${tr("engagement_views.vide")}</span><span><i class="h1"></i> ${tr("engagement_views.quelques_habitudes")}</span><span><i class="h50"></i> ≥ 50 %</span><span><i class="h100"></i> 100 %</span></div>
      <div class="habit-day-detail"><b>${tr("engagement_views.detail_du_1", esc(detailDate))}</b><span>${tr("engagement_views.habitudes_1_2", currentHabit ? (isHabitDone(state, currentHabit.id, selectedHabitDate) ? "1/1" : "0/1") : `${selectedSummary.done}/${selectedSummary.total}`, currentHabit ? (isHabitDone(state, currentHabit.id, selectedHabitDate) ? "100" : "0") : selectedSummary.percent)}</span>${selectedHabits.map(habit => {
        const done = isHabitDone(state, habit.id, selectedHabitDate);
        if (habitPaused(habit,selectedHabitDate)) return `<small>${done ? "✓ " : ""}${esc(habit.title)} · ${tr("rhythm.paused")}</small>`;
        if (selectedHabitDate < todayISO()) return `<div class="history-habit-row"><small>${done ? "✓" : "○"} ${esc(habit.title)}</small><button type="button" class="button button-small ${done ? "button-complete" : "button-outline"}" data-action="toggle-habit-history" data-id="${esc(habit.id)}" data-date="${esc(selectedHabitDate)}">${done ? tr("engagement_views.retirer") : tr("engagement_views.ajouter")}</button></div>`;
        return `<small>${done ? "✓" : "○"} ${esc(habit.title)}</small>`;
      }).join("") || `<small>${tr("engagement_views.aucune_habitude_active_a_cette_date")}</small>`}<span>${tr("engagement_views.points_des_habitudes_1_xp", basePoints)}</span>${grandSlam ? `<span>${tr("engagement_views.bonus_grand_chelem_1_xp", grandSlam.amount)}</span>` : ""}${streakBonus ? `<span>${tr("engagement_views.bonus_de_serie_1_xp", streakBonus)}</span>` : ""}</div>
      ${currentHabit ? `<div class="habit-streak-card"><div><span>🔥</span><b>${tr("engagement_views.1_jour_2_de_suite", streak, streak > 1 ? "s" : "")}</b></div><p>${tr("engagement_views.1_jours_coches_dans_l_historique_2_xp_gagnes_avec_tes_h", filteredLogs, totalPoints)}</p><small>${tr("engagement_views.le_x2_s_applique_aux_habitudes_liees_a_une_identite_bon")}</small></div>` : `<p class="form-hint">${tr("engagement_views.tu_peux_completer_ou_corriger_librement_l_historique_de")}</p>`}
    </section>
    <button class="button button-outline wide" data-page="cible">${tr("engagement_views.retour_a_mes_identites")}</button>`;
}

export function renderHabitHome(state) {
  const habits = activeHabits(state);
  if (!habits.length) return `<section class="section habit-home-card"><div class="section-heading"><h2>${tr("engagement_views.mes_habitudes_2")}</h2><button type="button" class="text-button" data-page="habits">${tr("engagement_views.configurer")}</button></div><div class="empty-card slim"><p>${tr("engagement_views.choisis_une_habitude_pour_celebrer_les_gestes_qui_te_fo")}</p><button type="button" class="button button-soft" data-action="new-habit">${tr("engagement_views.ajouter_une_habitude_2")}</button></div></section>`;
  const start = mondayISO(new Date());
  const weekdays = ["L", "M", "M", tr("engagement_views.j"), tr("engagement_views.v"), "S", tr("engagement_views.d")];
  return `<section class="section habit-home-card"><div class="section-heading"><h2>${tr("engagement_views.mes_habitudes_2")}</h2><button type="button" class="text-button" data-page="habits">${tr("engagement_views.voir_mes_habitudes")}</button></div><div class="habit-carousel">${habits.map(habit => `<article class="habit-week-card"><div class="habit-week-title"><button type="button" class="habit-week-check ${isHabitDone(state, habit.id) ? "checked" : ""}" data-action="toggle-habit" data-id="${esc(habit.id)}" ${habitPaused(habit,todayISO())?"disabled":""} aria-label="${isHabitDone(state, habit.id) ? tr("engagement_views.decocher") : tr("engagement_views.valider")} ${esc(habit.title)}">${isHabitDone(state, habit.id) ? "✓" : ""}</button><button type="button" class="habit-week-name" data-action="edit-habit" data-id="${esc(habit.id)}">${habitSymbol(state,habit)} ${esc(habit.title)}</button></div><div class="habit-week-dots">${weekdays.map((label, index) => { const date = dateShift(start, index); return `<span class="habit-week-day"><i class="${isHabitDone(state, habit.id, date) ? "done" : ""}" title="${date}"></i><small>${label}</small></span>`; }).join("")}</div></article>`).join("")}</div></section>`;
}

export function habitForm(habit = null, state = null) {
  const objectives = (state?.stones || []).map(stone => `<option value="${esc(stone.id)}" ${habit?.linkedStoneId === stone.id ? "selected" : ""}>${esc(symbolText(stone,"icon","🎯"))} ${esc(stone.title)}</option>`).join("");
  return `<form id="habit-form"><label>${tr("engagement_views.nom_de_l_habitude")}<input name="title" required maxlength="70" placeholder="${attrText("engagement_views.ex_boire_1_5_l_d_eau")}" value="${esc(habit?.title || "")}"></label><label>${tr("engagement_views.declencheur")} <small>${tr("engagement_views.facultatif")}</small><input name="description" maxlength="100" placeholder="${attrText("engagement_views.ex_au_reveil_avant_le_cafe_avant_une_nouvelle_activite")}" value="${esc(habit?.description || "")}"></label>${symbolPicker(habit,"emoji","🌱")}<label>${tr("engagement_views.identite_associee")} <small>${tr("engagement_views.facultatif")}</small><select name="linkedStoneId"><option value="">${tr("engagement_views.aucun")}</option>${objectives}</select></label><label>${tr("rhythm.target")}<input type="number" name="weeklyTarget" min="1" max="7" required value="${habitTarget(habit || {})}"></label><input type="hidden" name="id" value="${esc(habit?.id || "")}"></form>`;
}

export function renderChallengesPage(state) {
  const active = state.challenges.filter(item => item.status === "active");
  const done = state.challenges.filter(item => item.status === "completed");
  const fmt = date => new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "short" }).format(new Date(`${date}T12:00:00`));
  const cards = state.challenges.map(challenge => {
    const progress = challengeProgress(challenge);
    const linkedHabit = state.habits.find(habit => habit.id === challenge.linkedHabitId);
    const linkedStone = state.stones.find(stone => stone.id === challenge.linkedStoneId);
    const inWindow = todayISO() >= challenge.startDate && todayISO() <= challenge.endDate;
    const statusLabel = challenge.status === "completed" ? tr("engagement_views.defi_releve") : challenge.status === "stopped" ? tr("engagement_views.mis_de_cote") : challenge.status === "expired" ? tr("engagement_views.periode_terminee") : `${tr("engagement_views.jusqu_au_1", fmt(challenge.endDate))}`;
    return `<article class="challenge-card ${challenge.status !== "active" ? "is-complete" : ""}"><div class="challenge-top"><span>🎯 ${statusLabel}</span><strong>${tr("engagement_views.1_2_jours", progress.completed, progress.target)}</strong></div><h3>${esc(challenge.title)}</h3><p>${esc(challenge.description)}</p>${linkedHabit ? `<small>${tr("engagement_views.habitude_1", esc(linkedHabit.title))}</small>` : linkedStone ? `<small>${tr("engagement_views.1_identite_2", esc(linkedStone.icon || "💎"), esc(linkedStone.title))}</small>` : ""}<div class="progress-track"><span style="width:${progress.percent}%"></span></div>${challenge.status === "active" ? `<div class="challenge-actions"><button class="button button-primary button-small" data-action="challenge-today" data-id="${esc(challenge.id)}" ${!inWindow || challenge.completedDates.includes(todayISO()) ? "disabled" : ""}>${challenge.completedDates.includes(todayISO()) ? tr("engagement_views.fait_aujourd_hui") : inWindow ? tr("engagement_views.valider_aujourd_hui") : tr("engagement_views.periode_terminee")}</button><button class="text-button" data-action="stop-challenge" data-id="${esc(challenge.id)}">${tr("engagement_views.mettre_de_cote")}</button></div>` : `<small>${challenge.status === "completed" ? tr("engagement_views.3_xp_par_jour_15_xp_a_la_fin") : tr("engagement_views.tes_xp_gagnes_restent_acquis")}</small>`}</article>`;
  }).join("");
  return `<div class="page-title-row"><div><h1>${tr("engagement_views.defis")}</h1></div><button class="round-add" data-action="new-challenge" aria-label="${attrText("engagement_views.creer_un_defi_2")}">+</button></div>
    <section class="challenge-summary"><strong>${tr("engagement_views.1_defi_2_actif_3", active.length, active.length > 1 ? "s" : "", active.length > 1 ? "s" : "")}</strong><span>${tr("engagement_views.1_accompli_2", done.length, done.length > 1 ? "s" : "")}</span><p>${tr("engagement_views.tu_recois_des_xp_quand_tu_avances_aucun_point_n_est_ret")}</p></section>
    ${cards || `<div class="empty-card"><span class="empty-icon">🎯</span><h3>${tr("engagement_views.choisis_un_defi_a_ta_mesure")}</h3><p>${tr("engagement_views.commence_petit_puis_ajuste_ton_defi_a_ta_vraie_semaine")}</p><button class="button button-primary" data-action="new-challenge">${tr("engagement_views.creer_un_defi")}</button></div>`}
    ${active.length < 1 ? `<section class="section"><div class="section-heading"><div><div class="eyebrow">${tr("engagement_views.pour_t_aider_a_commencer")}</div><h2>${tr("engagement_views.quelques_idees")}</h2></div></div><div class="challenge-ideas"><button data-action="challenge-template" data-title="${attrText("engagement_views.noter_3_gratitudes")}" data-description="${attrText("challenge.example.description1")}" data-target="3">${tr("engagement_views.noter_3_gratitudes_3_jours_sur_7")}</button><button data-action="challenge-template" data-title="${attrText("engagement_views.lire_10_minutes")}" data-description="${attrText("challenge.example.description2")}" data-target="4">${tr("engagement_views.lire_10_minutes_4_jours_sur_7")}</button><button data-action="challenge-template" data-title="${attrText("engagement_views.faire_un_petit_pas_vers_ma_vision")}" data-description="${attrText("challenge.example.description3")}" data-target="3">${tr("engagement_views.avancer_une_identite_3_jours_sur_7")}</button></div></section>` : `<p class="form-hint">${tr("engagement_views.un_seul_defi_actif_a_la_fois_termine_le_ou_mets_le_de_c")}</p>`}
    <button class="button button-outline wide" data-page="tools">${tr("engagement_views.retour_a_la_boite_a_outils")}</button>`;
}

export function challengeForm(state, preset = {}) {
  const habits = activeHabits(state);
  const habitOptions = habits.map(item => `<option value="${esc(item.id)}" ${preset.linkedHabitId === item.id ? "selected" : ""}>${esc(item.title)}</option>`).join("");
  const stoneOptions = state.stones.map(item => `<option value="${esc(item.id)}" ${preset.linkedStoneId === item.id ? "selected" : ""}>${esc(item.icon || "💎")} ${esc(item.title)}</option>`).join("");
  return `<form id="challenge-form"><label>${tr("engagement_views.intitule_du_defi")}<input name="title" required maxlength="80" placeholder="${attrText("engagement_views.ex_noter_3_gratitudes")}" value="${esc(preset.title || "")}"></label><label>${tr("engagement_views.ce_que_je_vais_faire")}<textarea name="description" required rows="2" placeholder="${attrText("engagement_views.une_consigne_simple_et_concrete")}">${esc(preset.description || "")}</textarea></label><label>${tr("engagement_views.mon_objectif_sur_les_7_prochains_jours")}<select name="targetDays">${[1,2,3,4,5,6,7].map(n => `<option value="${n}" ${Number(preset.targetDays || 3) === n ? "selected" : ""}>${tr("engagement_views.1_jour_2", n, n > 1 ? "s" : "")}</option>`).join("")}</select></label>${habits.length ? `<label>${tr("engagement_views.habitude_associee")} <small>${tr("engagement_views.facultatif")}</small><select name="linkedHabitId"><option value="">${tr("engagement_views.aucune")}</option>${habitOptions}</select></label>` : ""}${stoneOptions ? `<label>${tr("engagement_views.identite_associee")} <small>${tr("engagement_views.facultatif")}</small><select name="linkedStoneId"><option value="">${tr("engagement_views.aucune")}</option>${stoneOptions}</select></label>` : ""}<p class="form-hint">${tr("engagement_views.tu_recevras_3_xp_chaque_jour_valide_et_15_xp_lorsque_tu")}</p></form>`;
}

export function renderCapsulesPage(state) {
  const capsules = state.capsules || [];
  const watched = capsules.filter(item => item.watchedAt).length;
  return `<div class="page-title-row"><div><h1>${tr("engagement_views.capsules")}</h1></div><button class="round-add" data-action="new-capsule" aria-label="${attrText("engagement_views.ajouter_une_capsule_video")}">+</button></div>
    <section class="capsule-intro"><span>🎬</span><div><b>${tr("engagement_views.a_regarder_quand_tu_en_as_besoin")}</b><p>${tr("engagement_views.ajoute_tes_videos_ou_ressources_favorites_elles_restent")}</p></div><strong>${tr("engagement_views.1_2_vues", watched, capsules.length)}</strong></section>
    <div class="need-grid capsule-filters">${Object.entries(categories).map(([key, [emoji, label]]) => `<button class="need-chip" data-capsule-filter="${key}">${emoji} ${label}</button>`).join("")}</div>
    <section class="section capsule-list">${capsules.length ? capsules.map(capsule => {
      const [emoji, label] = categories[capsule.category] || categories.inspiration;
      return `<article class="capsule-card" data-categories="${esc(capsule.category || "inspiration")}"><div class="capsule-icon">${emoji}</div><div class="capsule-copy"><small>${label}${capsule.duration ? ` · ${esc(capsule.duration)}` : ""}</small><h3>${esc(capsule.title)}</h3><p>${esc(capsule.description)}</p><div class="capsule-actions">${safeVideoUrl(capsule.url) ? `<a class="button button-soft button-small" href="${esc(safeVideoUrl(capsule.url))}" target="_blank" rel="noopener noreferrer">${tr("engagement_views.regarder")}</a>` : `<span class="form-hint">${tr("engagement_views.ajoute_un_lien_video_pour_la_lancer")}</span>`}${capsule.watchedAt ? `<span class="watched-label">${tr("engagement_views.vue")}</span>` : `<button class="text-button" data-action="mark-capsule" data-id="${esc(capsule.id)}">${tr("engagement_views.marquer_comme_vue_3_xp")}</button>`}</div></div><div class="capsule-manage"><button class="more-button" data-action="edit-capsule" data-id="${esc(capsule.id)}" aria-label="${attrText("engagement_views.modifier_la_capsule")}">✎</button><button class="remove-win" data-action="remove-capsule" data-id="${esc(capsule.id)}" aria-label="${attrText("engagement_views.supprimer_la_capsule")}">×</button></div></article>`;
    }).join("") : `<div class="empty-card"><span class="empty-icon">🎬</span><h3>${tr("engagement_views.ta_collection_commence_ici")}</h3><p>${tr("engagement_views.ajoute_un_titre_une_courte_intention_et_un_lien_vers_un")}</p><button class="button button-primary" data-action="new-capsule">${tr("engagement_views.ajouter_une_capsule")}</button></div>`}</section>
    <p class="offline-hint">${tr("engagement_views.les_fiches_sont_enregistrees_sur_cet_appareil_les_video")}</p><button class="button button-outline wide" data-page="tools">${tr("engagement_views.retour_a_la_boite_a_outils")}</button>`;
}

function safeVideoUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; }
}

export function capsuleForm(capsule = null) {
  const values = Object.entries(categories).map(([key, [emoji, label]]) => `<option value="${key}" ${capsule?.category === key ? "selected" : ""}>${emoji} ${label}</option>`).join("");
  return `<form id="capsule-form"><label>${tr("engagement_views.titre")}<input name="title" required maxlength="80" placeholder="${attrText("engagement_views.ex_sortir_du_stress")}" value="${esc(capsule?.title || "")}"></label><label>${tr("engagement_views.ce_que_cette_capsule_peut_t_apporter")}<textarea name="description" required rows="2" placeholder="${attrText("engagement_views.une_idee_a_retenir_ou_un_exercice_a_essayer")}">${esc(capsule?.description || "")}</textarea></label><label>${tr("engagement_views.categorie")}<select name="category">${values}</select></label><label>${tr("engagement_views.duree_estimee")} <small>${tr("engagement_views.facultatif")}</small><input name="duration" maxlength="12" placeholder="${attrText("engagement_views.1_min_30")}" value="${esc(capsule?.duration || "")}"></label><label>${tr("engagement_views.lien_vers_la_video")}<input name="url" type="url" placeholder="${attrText("engagement_views.https")}" value="${esc(capsule?.url || "")}"></label><p class="form-hint">${tr("engagement_views.ajoute_un_lien_https_la_capsule_et_son_lien_restent_enr")}</p><input type="hidden" name="id" value="${esc(capsule?.id || "")}"></form>`;
}

export function renderRewardsPage(state, preview = false) {
  const dates = new Map((state.achievements?.earned || []).map(({id,at})=>[id,at]));
  const badges = [...badgesFor(state).map(b => ({...b,date:dates.get(b.id), ...({ "first-habit":{family:"validations",tier:1,target:1}, "first-retro":{family:"caps",tier:1,target:1}}[b.id] || {family:"existing"})})), ...achievementCards(state)];
  const families = new Map();
  for (const badge of badges) {
    if (!families.has(badge.family)) families.set(badge.family, []);
    families.get(badge.family).push(badge);
  }
  const card = badge => {
    if (badge.secret) {
      const status = badge.unlocked ? "earned" : "pending";
      return `<article id="reward-card-${esc(badge.id)}" tabindex="-1" data-badge-status="${status}" class="badge-card secret-badge ${badge.unlocked ? "unlocked" : "locked"}"><span aria-hidden="true">${esc(badge.icon)}</span><b>${esc(badge.title)}</b><span class="secret-badge-state"><span aria-hidden="true">${badge.unlocked ? "✓" : "🔒"}</span><span class="visually-hidden">${tr("rewards."+status)}</span></span></article>`;
    }
    const date = badge.date ? new Intl.DateTimeFormat(formatLocale, { dateStyle:"medium" }).format(new Date(badge.date))
      : badge.date === null ? tr("rewards.historical") : "";
    return `<article id="reward-card-${esc(badge.id)}" tabindex="-1" data-badge-tier="${badge.tier || 0}" data-badge-status="${badge.unlocked ? "earned" : "pending"}" class="badge-card ${badge.unlocked ? "unlocked" : preview ? "reward-badge-preview" : "locked"}"><span aria-hidden="true">${badge.unlocked || preview ? esc(badge.icon) : "🔒"}</span><b>${esc(badge.title)}</b><small>${esc(badge.description)}</small>${date ? `<small>${esc(date)}</small>` : ""}${!badge.unlocked && !badge.secret && badge.target > 1 ? `<small>${badge.progress} / ${badge.target}</small>` : ""}</article>`;
  };
  const level = levelFor(state.xp.total);
  const availableRewards = listRewards();
  const enabledThemes = themeRewards.filter(theme=>theme.enabled);
  const overview = rewardOverview(state, badges,
    enabledThemes.map(theme=>({...theme,tab:"themes",title:theme.name,icon:"✦",unlocked:themeAvailable(theme,state)})),
    availableRewards.map(reward=>({...reward,tab:"pauses",title:tr("rewards."+reward.id+".title"),unlocked:level.level>=reward.level})));
  const experiences = availableRewards.map(reward => {
    const locked = level.level < reward.level;
    const status = tr("engagement_views.niveau_1", reward.level);
    return `<article class="reward-experience"><span aria-hidden="true">${reward.icon}</span><div>
      <h3>${tr("rewards." + reward.id + ".title")}</h3><small>${tr("rewards.creative")}</small><p>${tr("rewards." + reward.id + ".description")}</p>
      <small>${locked ? "🔒" : "🔓"} ${status}</small></div>
      ${(!locked || preview) ? `<button type="button" class="button button-outline" data-open-reward="${reward.id}">${tr(preview ? "rewards.preview" : "rewards.open")}</button>` : ""}</article>`;
  }).join("");
  const themes = enabledThemes.map(theme => {
    const locked = !themeAvailable(theme, state);
    const selected = state.preferences.theme === theme.id;
    const name = `<span class="theme-swatch theme-${theme.id}" aria-hidden="true">✦</span><b>${esc(theme.name)}</b><small>${locked ? "🔒" : "🔓"} ${tr("engagement_views.niveau_1", theme.level)}</small>`;
    return preview
      ? `<button type="button" class="theme-option" data-preview-theme="${theme.id}">${name}<small>${tr("rewards.preview")}</small></button>`
      : `<label class="theme-option ${selected ? "selected" : ""} ${locked ? "locked" : ""}"><input type="radio" name="theme" data-theme-setting value="${theme.id}" ${selected ? "checked" : ""} ${locked ? "disabled" : ""}>${name}</label>`;
  }).join("");
  const journal = badges.filter(b=>b.unlocked).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(b=>{
    const next=b.secret||!b.target ? null : badges.filter(x=>x.family===b.family && x.target>b.target && !x.unlocked).sort((a,c)=>a.target-c.target)[0];
    const date=b.date ? new Intl.DateTimeFormat(formatLocale,{dateStyle:"medium"}).format(new Date(b.date)) : tr("rewards.unknownDate");
    return `<article class="reward-journal-entry"><strong>${esc(b.icon)} ${esc(b.title)}</strong><small>${esc(date)}</small>${next?`<p>${tr("rewards.journalNext",esc(next.title), next.progress ?? 0, next.target)}</p>`:""}</article>`;
  }).join("");
  const panels=[["reward-overview","rewards.overview"],["reward-pauses","rewards.experiences"],["reward-badges","rewards.overview.badges"],["reward-themes","rewards.overview.themes"],["reward-collection","rewards.collection.title"],["reward-journal","rewards.journal"]];
  return `<div class="page-title-row"><div><h1>${tr("engagement_views.mes_recompenses")}</h1></div><span class="tool-points">✨ ${state.xp.total}</span></div>
    ${preview ? `<p class="reward-preview-note" data-reward-preview><b>${tr("rewards.tester")}</b> · ${tr("rewards.testerNote")}</p>` : ""}
    <div class="reward-jumps" role="tablist" aria-label="${attrText("rewards.nav")}">${panels.map(([id,label],i)=>`<button type="button" class="button button-outline" role="tab" id="tab-${id}" data-reward-jump="${id}" aria-controls="${id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}">${tr(label)}</button>`).join("")}</div>
    ${renderRewardOverview(overview)}
    <section class="section reward-section" id="reward-pauses" role="tabpanel" aria-labelledby="tab-reward-pauses" tabindex="-1" hidden><div class="section-heading"><h2>${tr("rewards.experiences")}</h2></div>${experiences || `<p>${tr("rewards.emptyPaused")}</p>`}</section>
    <section class="section reward-section" id="reward-badges" role="tabpanel" aria-labelledby="tab-reward-badges" tabindex="-1" hidden><div class="section-heading"><div><h2>${tr("engagement_views.collection_de_badges")}</h2><p>${tr("engagement_views.1_2_obtenus", badges.filter(b => b.unlocked).length, badges.length)}</p></div><select data-badge-filter aria-label="${attrText("engagement_views.collection_de_badges")}">${["all","earned","pending"].map(x=>`<option value="${x}">${tr("rewards."+x)}</option>`).join("")}</select><select data-badge-family-filter aria-label="${attrText("rewards.familyFilter")}"><option value="">${tr("rewards.allFamilies")}</option>${[...families.keys()].map(f=>`<option value="${esc(f)}">${tr("rewards.family."+f)}</option>`).join("")}</select></div>
    ${[...families].map(([family,members])=>{
      const secret = family === "secrets";
      const progress = secret ? ` <small class="secret-count">${tr("rewards.secretProgress", members.filter(b => b.unlocked).length, members.length)}</small>` : "";
      return `<details class="reward-family" data-badge-family="${esc(family)}" open><summary>${tr("rewards.family."+family)}${progress}</summary><div class="${secret ? "secret-badge-list" : "badge-grid"}">${members.map(card).join("")}</div></details>`;
    }).join("")}
    <p data-badge-empty hidden>${tr("rewards.empty")}</p></section>
    <section class="section reward-section" id="reward-themes" role="tabpanel" aria-labelledby="tab-reward-themes" tabindex="-1" hidden><div class="section-heading"><h2>${tr("engagement_views.choisis_ton_ambiance")}</h2></div><div class="theme-grid">${themes}</div><p class="reward-theme-hint">${tr("engagement_views.de_nouvelles_ambiances_se_devoilent_avec_les_niveaux_te")}</p></section>
    <section class="section reward-section" id="reward-collection" role="tabpanel" aria-labelledby="tab-reward-collection" tabindex="-1" hidden>${collectionBody(state.collection,{preview,today:todayISO(),level:level.level,rewards:availableRewards})}</section>
    <section class="section reward-section" id="reward-journal" role="tabpanel" aria-labelledby="tab-reward-journal" tabindex="-1" hidden><div class="section-heading"><h2>${tr("rewards.journal")}</h2></div>${journal || `<p>${tr("rewards.emptyJournal")}</p>`}</section>
    <button class="button button-outline wide" data-page="progress">${tr("layout.progressBack")}</button>`;
}

function habitSymbol(state,habit){
 const identity=state.stones.find(s=>s.id===habit.linkedStoneId);
 return identity&&symbolMark(identity,"icon")?`<span title="${esc(identity.title)}">${symbolMark(identity,"icon","🎯")}</span>`:symbolMark(habit,"emoji","🌱");
}
