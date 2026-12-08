import { collectAchievements, recordAchievementEvent } from "../rewards/achievements.js";
import { createRewardAccess } from "../rewards/rewards.js";
import { createRewardHost } from "../rewards/reward-host.js";
import { applyAppearance, themeAvailable } from "../appearance.js";
import { tr } from "../i18n.js";
import { badgesFor, levelFor, themeRewards } from "../gamification.js";
import { saveState } from "../data.js";
import { modal } from "../views.js";

export function createRewardsController(context) {
  const { app, celebrate, closeModal, modalRoot, render, showModal, track } = context;

  const rewardAccess = createRewardAccess();

  const rewardHost = createRewardHost({ root: modalRoot, modal, show: showModal });

  let rewardThemePreview = "";

  function drawAppearance() {
    if (rewardThemePreview) {
      applyAppearance({ ...context.state.preferences, theme: rewardThemePreview }, { persist: false });
    } else applyAppearance(context.state.preferences, { persist: !rewardAccess.active() });
  }

  function clearRewardModal() {
    rewardHost.clear();
    if (rewardThemePreview) {
      rewardThemePreview = "";
      applyAppearance(context.state.preferences, { persist: false });
    }
  }

  let achievementTimer;

  let achievementMessages = [];

  async function persist() {
    const gained = collectAchievements(context.state);
    await saveState(context.state);
    if (gained.length && context.state.preferences.achievementNotices !== false) {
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
    if (!rewardAccess.active() && recordAchievementEvent(context.state, type, value)) return track(persist());
  }

  function trackTheme(theme) {
    recordAchievementEvent(context.state, "ambiances", theme);
    recordAchievementEvent(context.state, "personnalisation");
  }

  function previousBadges() { return new Set(badgesFor(context.state).filter(item => item.unlocked).map(item => item.id)); }

  function newBadgeMessage(before) {
    const unlocked = badgesFor(context.state).filter(item => item.unlocked && !before.has(item.id));
    return unlocked.length ? `${tr("app.badge_obtenu_1", unlocked.map(item => item.title).join(", "))}` : "";
  }

  function revokeRewardPreview() {
    if (!rewardAccess.reset()) return;
    closeModal();
    render();
    document.querySelector("#page-content")?.focus({preventScroll:true});
  }

  function bindRewardInteractions() {
    app.querySelector('[data-theme-setting][value="forest"]')?.addEventListener("click", () => {
      if (rewardAccess.pressForest()) render();
    });
    app.querySelectorAll("[data-open-reward]").forEach(button => button.addEventListener("click", () => {
      if (context.page === "rewards") rewardHost.open(button.dataset.openReward, levelFor(context.state.xp.total).level, rewardAccess.active(), {
        opened: () => trackAchievement("spirograph"),
        creation: signature => trackAchievement("rosaces", signature)
      });
    }));
    app.querySelectorAll("[data-preview-theme]").forEach(button => button.addEventListener("click", () => {
      if (context.page !== "rewards" || !rewardAccess.active()) return;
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
      if(!theme||!themeAvailable(theme,context.state)||theme.id===context.state.preferences.theme)return;
      context.state.preferences.theme=theme.id;trackTheme(theme.id);applyAppearance(context.state.preferences);await persist();
    });
    document.querySelectorAll("[data-theme-setting]").forEach(input => input.addEventListener("change", async () => {
      const theme = themeRewards.find(item => item.id === input.value);
      if (!theme || !themeAvailable(theme,context.state) || theme.id === context.state.preferences.theme) return;
      context.state.preferences.theme = theme.id; trackTheme(theme.id); await persist(); render(); celebrate(`${tr("app.ambiance_1_activee", theme.name)}`);
    }));
  }

  return { rewardAccess, bindRewardInteractions, drawAppearance, clearRewardModal, persist, trackAchievement, revokeRewardPreview, previousBadges, newBadgeMessage };
}
