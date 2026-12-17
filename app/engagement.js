import { habitTarget } from "../habit-rhythm.js";
import { tr, formatLocale } from "../i18n.js";
import { symbolFields, symbolMark } from "../ui/symbol-picker.js";
import { addXP } from "../gamification.js";
import { newId, todayISO } from "../data.js";
import { modal } from "../views.js";
import { createChallenge, markCapsuleWatched, markChallengeDay, stopChallenge, toggleHabit, toggleHabitHistory } from "../engagement.js";

export function createEngagementController(context) {
  const { celebrate, closeModal, escapeHTML, modalRoot, render, showModal, toast } = context;

  async function handleHabitToggle(id) {
    const before = context.previousBadges();
    const result = toggleHabit(context.state, id);
    if (!result.changed) return;
    const reward = result.rewards.reduce((sum, item) => sum + item.amount, 0);
    const badge = context.newBadgeMessage(before);
    await context.persist(); render();
    if (result.completed && reward) celebrate([`${tr("app.1_xp_2", reward, result.rewards.map(item => item.label).join(" + "))}`, badge].filter(Boolean).join(" · "));
    else if (result.completed) toast(tr("app.habitude_de_nouveau_cochee_les_xp_de_cette_date_avaient"), "🌱");
    else toast(tr("app.habitude_decochee_tes_xp_deja_gagnes_restent_acquis"), "🌿");
  }

  async function handleHabitHistoryToggle(id, date) {
    const result = toggleHabitHistory(context.state, id, date);
    if (result.locked) return toast(tr("app.seules_les_dates_passees_peuvent_etre_corrigees"), "📅");
    if (!result.changed) return;
    await context.persist(); render();
    toast(result.completed ? tr("app.habitude_ajoutee_a_cette_date_passee_aucun_xp_n_est_rec") : tr("app.validation_historique_retiree"), "🌱");
  }

  async function saveHabitForm(event) {
    event.preventDefault(); const fd = new FormData(event.currentTarget); const id = fd.get("id");
    const existing = context.state.habits.find(item => item.id === id);
    const record = { id: id || newId("habit"), title: fd.get("title").trim(), description: fd.get("description").trim(), ...symbolFields(fd,"emoji"), linkedStoneId: fd.get("linkedStoneId") || "", weeklyTarget: habitTarget({weeklyTarget:Number(fd.get("weeklyTarget"))}), active: true, createdAt: existing?.createdAt || new Date().toISOString(), createdAtDate: existing?.createdAtDate || todayISO(), archivedAt: "" };
    if (existing) Object.assign(existing, record); else context.state.habits.unshift(record);
    await context.persist(); closeModal(); render(); celebrate(existing ? tr("app.habitude_mise_a_jour") : tr("app.nouvelle_habitude_ajoutee_1_xp_ou_2_si_elle_est_liee_a"));
  }

  async function toggleHabitPause(id) {
    const habit=context.state.habits.find(h=>h.id===id&&h.active!==false);
    if(!habit)return;
    const periods=Array.isArray(habit.pausePeriods) ? habit.pausePeriods : (habit.pausePeriods = []);
    const open=periods.find(p=>p?.start&&!p.end);
    if(open)open.end=todayISO();
    else periods.push({id:newId("pause"),start:todayISO(),end:""});
    await context.persist();closeModal();render();
  }

  async function archiveHabit(id) {
    const habit = context.state.habits.find(item => item.id === id);
    if (!habit) return;
    habit.active = false; habit.archivedAt = todayISO(); await context.persist(); closeModal(); render(); toast(tr("app.habitude_archivee_son_historique_reste_dans_ton_calendr"), "🌱");
  }

  async function saveChallengeForm(event) {
    event.preventDefault();
    if (context.state.challenges.filter(item => item.status === "active").length >= 1) return toast(tr("app.un_seul_defi_actif_a_la_fois"), "🎯");
    const fd = new FormData(event.currentTarget);
    const challenge = createChallenge(context.state, { title: fd.get("title"), description: fd.get("description"), targetDays: fd.get("targetDays"), linkedHabitId: fd.get("linkedHabitId"), linkedStoneId: fd.get("linkedStoneId") });
    await context.persist(); closeModal(); render(); celebrate(`${tr("app.defi_lance_1_a_ton_rythme", challenge.title)}`);
  }

  async function handleChallengeDay(id) {
    const before = context.previousBadges();
    const result = markChallengeDay(context.state, id);
    if (!result.changed) return toast(tr("app.cette_etape_n_est_pas_disponible_aujourd_hui"), "🗓️");
    const reward = result.rewards.reduce((sum, item) => sum + item.amount, 0);
    const badge = context.newBadgeMessage(before);
    await context.persist(); render();
    celebrate([result.completed ? `${tr("app.defi_accompli_1_xp", reward)}` : `${tr("app.un_jour_de_plus_1_xp", reward)}`, badge].filter(Boolean).join(" · "));
  }

  async function handleStopChallenge(id) {
    if (!stopChallenge(context.state, id)) return;
    await context.persist(); render(); toast(tr("app.defi_mis_de_cote_tu_pourras_en_choisir_un_autre_quand_t"), "🌿");
  }

  async function saveCapsuleForm(event) {
    event.preventDefault(); const fd = new FormData(event.currentTarget); const id = fd.get("id");
    const url = fd.get("url").trim();
    if (url) { try { if (new URL(url).protocol !== "https:") throw new Error(); } catch { toast(tr("app.saisis_un_lien_video_https_valide"), "🎬"); return; } }
    const existing = context.state.capsules.find(item => item.id === id);
    const record = { id: id || newId("capsule"), title: fd.get("title").trim(), description: fd.get("description").trim(), category: fd.get("category"), duration: fd.get("duration").trim(), url, watchedAt: existing?.watchedAt || "" };
    if (existing) Object.assign(existing, record); else context.state.capsules.unshift(record);
    await context.persist(); closeModal(); render(); toast(existing ? tr("app.capsule_mise_a_jour") : tr("app.capsule_ajoutee_a_ta_collection"), "🎬");
  }

  async function handleCapsuleWatched(id) {
    const before = context.previousBadges();
    if (!markCapsuleWatched(context.state, id)) return;
    const badge = context.newBadgeMessage(before);
    await context.persist(); render(); celebrate([tr("app.capsule_regardee_3_xp"), badge].filter(Boolean).join(" · "));
  }

  async function removeCapsule(id) {
    context.state.capsules = context.state.capsules.filter(item => item.id !== id); await context.persist(); render(); toast(tr("app.capsule_retiree_de_ta_collection"), "🎬");
  }

  async function saveCustomTool(event) {
    event.preventDefault(); const fd = new FormData(event.currentTarget);
    context.state.tools.unshift({ id: newId("tool"), title: fd.get("title").trim(), description: fd.get("description").trim(), category: fd.get("category"), emoji: fd.get("emoji").trim() || "✨", url: fd.get("url").trim() });
    await context.persist(); closeModal(); render(); toast(tr("app.outil_ajoute_a_ta_boite"), "🧰");
  }

  async function removeTool(id) {
    context.state.tools = context.state.tools.filter(item => item.id !== id); await context.persist(); render(); toast(tr("app.outil_retire_de_ta_boite"));
  }

  function showDecisionResult(event) {
    event.preventDefault(); const fd = new FormData(event.currentTarget); const answers = context.state.profile.essentials.map((_, i) => fd.get(`value-${i}`));
    const yes = answers.filter(a => a === "yes").length; const allYes = yes === answers.length;
    const proposal = fd.get("proposal"); closeModal(); context.pendingDecisionProposal = "";
    showModal(modal(tr("app.ton_eclairage"), `<div class="decision-result ${allYes ? "aligned" : "pause"}"><div class="decision-result-icon">${allYes ? "🌿" : "🧭"}</div><h3>${allYes ? tr("app.un_oui_qui_semble_aligne") : tr("app.prends_un_instant_avant_de_repondre")}</h3><p>${tr("app.tu_as_choisi_1_reponse_s_oui_sur_2_pour", yes, answers.length)} <b>${escapeHTML(proposal)}</b>.</p><p>${allYes ? tr("app.si_tu_en_as_envie_tu_peux_avancer_en_confiance") : tr("app.tu_peux_demander_un_delai_ajuster_la_proposition_ou_la")}</p></div>`, `<button class="button button-primary wide" data-action="close-modal">${tr("app.je_garde_ca_en_tete")}</button>`));
  }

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
      if (count) { addXP(context.state, 5, "breathing", todayISO()); await context.persist(); instruction.textContent = tr("app.bien_joue"); modalRoot.querySelector("#breathing-count").textContent = tr("app.5_xp_un_instant_pour_toi"); event.currentTarget.textContent = tr("app.terminer"); event.currentTarget.disabled = false; }
    });
  }

  function showPastWins() {
    const wins = Object.entries(context.state.daily).sort(([a], [b]) => b.localeCompare(a)).flatMap(([date, day]) => (day.wins || []).map(win => ({ date, win }))).slice(0, 12);
    showModal(modal(tr("app.mes_victoires"), wins.length ? `<div class="past-wins">${wins.map(item => { const win = typeof item.win === "string" ? { text: item.win } : (item.win || {}); const linked = win.relatedType === "stone" ? context.state.stones.find(stone => stone.id === win.relatedId) : win.relatedType === "action" ? context.state.actions.find(action => action.id === win.relatedId) : null; const date = new Intl.DateTimeFormat(formatLocale, { day: "numeric", month: "long" }).format(new Date(`${item.date}T12:00:00`)); return `<div class="win-item"><span>✦</span><div>${escapeHTML(win.text)}${linked ? `<small>${win.relatedType === "stone" ? symbolMark(linked,"icon","🎯") : "↳"} ${escapeHTML(linked.title)}</small>` : ""}<small>${date}</small></div></div>`; }).join("")}</div>` : `<div class="empty-card slim"><p>${tr("app.ton_livre_d_or_se_remplit_au_fil_de_tes_journees_note_u")}</p></div>`));
  }

  return { toggleHabitPause, handleHabitToggle, handleHabitHistoryToggle, saveHabitForm, archiveHabit, saveChallengeForm, handleChallengeDay, handleStopChallenge, saveCapsuleForm, handleCapsuleWatched, removeCapsule, saveCustomTool, removeTool, showDecisionResult, startBreathing, showPastWins };
}
