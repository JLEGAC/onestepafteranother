import { tr } from "./i18n.js";
const effortXP = { S: 10, M: 20, L: 35, XL: 50, XXL: 70 };

export function pointsForAction(action) {
  return 5 + (effortXP[action.effort] || effortXP.M);
}

export function effortBonus(action) {
  return effortXP[action.effort] || effortXP.M;
}

export function addXP(state, amount, reason, referenceId = "") {
  const key = `${reason}:${referenceId}`;
  if (state.xp.events.some(event => event.key === key)) return false;
  state.xp.events.push({ key, amount, reason, at: new Date().toISOString() });
  state.xp.total += amount;
  return true;
}

export function levelFor(total) {
  const level = Math.floor(total / 100) + 1;
  const into = total % 100;
  const names = [tr("gamification.premier_pas"), tr("gamification.elan"), tr("gamification.perseverance"), tr("gamification.alignement"), tr("gamification.rayonnement"), tr("gamification.equilibre")];
  return { level, into, remaining: 100 - into, title: names[Math.min(level - 1, names.length - 1)] };
}

export function milestoneFor(state, action) {
  const count = state.actions.filter(item => item.status === "done").length;
  if (count === 1) return tr("gamification.premier_pas_pose");
  if ([5, 10, 25, 50, 100].includes(count)) return `${tr("gamification.1_micro_actions_accomplies", count)}`;
  if (action.effort === "XXL") return tr("gamification.un_vrai_defi_releve");
  return tr("gamification.un_pas_de_plus_vers_la_personne_que_tu_veux_etre");
}

export const badgeCatalog = [
  { id: "first-step", title: tr("gamification.premier_pas"), icon: "👣", description: tr("gamification.terminer_une_micro_action"), test: state => state.actions.some(item => item.status === "done") },
  { id: "five-steps", title: tr("gamification.un_bel_elan"), icon: "✨", description: tr("gamification.terminer_5_micro_actions"), test: state => state.actions.filter(item => item.status === "done").length >= 5 },
  { id: "twenty-five-steps", title: tr("gamification.chemin_trace"), icon: "🧭", description: tr("gamification.terminer_25_micro_actions"), test: state => state.actions.filter(item => item.status === "done").length >= 25 },
  { id: "first-habit", title: tr("gamification.rituel_lance"), icon: "🌱", description: tr("gamification.valider_une_premiere_habitude"), test: state => Object.values(state.habitLogs).some(day => Object.values(day).some(Boolean)) },
  { id: "habit-week", title: tr("gamification.une_semaine_d_elan"), icon: "🔥", description: tr("gamification.tenir_une_habitude_7_jours_de_suite"), test: state => state.habits.some(habit => bestHabitStreak(state, habit.id) >= 7) },
  { id: "grand-slam", title: tr("gamification.grand_chelem"), icon: "🏆", description: tr("gamification.completer_toutes_les_habitudes_d_une_journee"), test: state => Object.entries(state.habitLogs).some(([date, day]) => {
    const habits = state.habits.filter(habit => (habit.createdAtDate || habit.createdAt?.slice(0, 10) || "0000-00-00") <= date && date <= (habit.archivedAt || "9999-99-99"));
    return habits.length > 0 && habits.every(habit => day[habit.id]);
  }) },
  { id: "first-challenge", title: tr("gamification.defi_releve"), icon: "🎯", description: tr("gamification.terminer_un_defi"), test: state => state.challenges.some(item => item.status === "completed") },
  { id: "first-capsule", title: tr("gamification.curiosite_en_action"), icon: "🎬", description: tr("gamification.regarder_une_capsule"), test: state => state.capsules.some(item => item.watchedAt) },
  { id: "first-retro", title: tr("gamification.prendre_du_recul"), icon: "🔎", description: tr("gamification.cloturer_une_retrospective_de_cap_hebdo"), test: state => state.weeks.some(item => item.retro) }
];

function bestHabitStreak(state, habitId) {
  const dates = Object.entries(state.habitLogs)
    .filter(([, day]) => day[habitId])
    .map(([date]) => date)
    .sort();
  let best = 0;
  let current = 0;
  let previous = "";
  for (const date of dates) {
    const [year, month, day] = date.split("-").map(Number);
    const [previousYear, previousMonth, previousDay] = previous.split("-").map(Number);
    const consecutive = previous && Date.UTC(year, month - 1, day) - Date.UTC(previousYear, previousMonth - 1, previousDay) === 86_400_000;
    current = consecutive ? current + 1 : 1;
    best = Math.max(best, current);
    previous = date;
  }
  return best;
}

export function badgesFor(state) {
  return badgeCatalog.map(({ test, ...badge }) => ({ ...badge, unlocked: test(state) }));
}

export const themeRewards = [
  { id: "forest", name: tr("gamification.forest"), level: 1 },
  { id: "dawn", name: tr("gamification.dawn"), level: 3 },
  { id: "lavender", name: tr("gamification.lavender"), level: 5 }
];
