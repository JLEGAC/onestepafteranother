import { bindCollection } from "../rewards/collection-view.js";
import { memoryEntries } from "../rewards/memory-entries.js";
import { createRewardFeedback } from "./reward-feedback.js";
import { collectAchievements, nextAchievement, recordAchievementEvent } from "../rewards/achievements.js";
import { createRewardAccess, listRewards } from "../rewards/rewards.js";
import { createRewardHost } from "../rewards/reward-host.js";
import { applyAppearance, themeAvailable } from "../appearance.js";
import { tr } from "../i18n.js";
import { badgesFor, levelFor, themeRewards } from "../gamification.js";
import { saveState, todayISO } from "../data.js";
import { modal } from "../views.js";

export function createRewardsController(context) {
  const { app, celebrate, closeModal, modalRoot, render, showModal, track } = context;

  const rewardAccess = createRewardAccess();

  const rewardHost = createRewardHost({ root: modalRoot, modal, show: showModal });

  let rewardThemePreview = "";
  let rewardTab="reward-overview", statusFilter="all", familyFilter="";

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

  const feedback = createRewardFeedback({
    getPreferences: () => context.state.preferences,
    openRewards: badgeId => {
      rewardTab="reward-badges";
      statusFilter="all";familyFilter="";
      context.navigate("rewards");
      const badges = (badgeId && document.getElementById("reward-card-" + badgeId)) || document.querySelector("#reward-badges");
      badges?.focus({preventScroll:true});
      badges?.scrollIntoView({block:"start",behavior:"instant"});
    },
    previewTheme: previewUnlockedTheme,
    playChime: context.playChime,
    modalRoot
  });
  let lastXP = context.state.xp.total;
  let seenLegacy = new Set();
  let generation = 0;

  // Imports and resets replace progress; they are not newly earned points or badges.
  function resetRewardFeedback() {
    generation++;
    lastXP = context.state.xp.total;
    seenLegacy = previousBadges();
    feedback.clear();
  }

  async function persist({ milestoneFamily } = {}) {
    const currentGeneration = generation;
    const gained = collectAchievements(context.state);
    for (const badge of badgesFor(context.state)) {
      if (badge.unlocked && !seenLegacy.has(badge.id)) {
        seenLegacy.add(badge.id);
        gained.push(badge);
        if (!context.state.achievements.earned.some(item=>item.id===badge.id)) {
          context.state.achievements.earned.push({id:badge.id,at:new Date().toISOString()});
        }
      }
    }
    const points = context.state.xp.total - lastXP;
    const beforeLevel = levelFor(lastXP).level;
    const currentLevel = levelFor(context.state.xp.total).level;
    const unlockedThemes = themeRewards.filter(theme => theme.enabled && theme.level > beforeLevel && theme.level <= currentLevel && theme.id !== context.state.preferences.theme);
    const next = points > 0 ? nextAchievement(context.state, milestoneFamily) : null;
    lastXP = context.state.xp.total;
    await saveState(context.state);
    if (currentGeneration === generation && !rewardAccess.active()) {
      // Let the action finish closing or replacing its dialog before choosing where to show the feedback.
      requestAnimationFrame(() => {
        if (currentGeneration !== generation || rewardAccess.active()) return;
        if (!feedback.announce(gained, unlockedThemes, points, next)) feedback.showXP(points, next);
      });
    }
  }

  function trackAchievement(type, value) {
    if (!rewardAccess.active() && recordAchievementEvent(context.state, type, value)) return track(persist());
  }

  function trackTheme(theme) {
    recordAchievementEvent(context.state, "ambiances", theme);
    recordAchievementEvent(context.state, "personnalisation");
  }

  function previewUnlockedTheme(theme) {
    if (rewardAccess.active() || !themeAvailable(theme, context.state) || theme.id === context.state.preferences.theme) return;
    showModal(modal(theme.name, `<div class="reward-theme-sample"><b>${tr("rewards.preview")}</b><p>${tr("rewards.themeNote")}</p></div>`,
      `<button type="button" class="button button-primary wide" data-keep-unlocked-theme>${tr("rewards.keepTheme")}</button>`, tr("rewards.later")));
    rewardThemePreview = theme.id;
    drawAppearance();
    modalRoot.querySelector("[data-keep-unlocked-theme]")?.addEventListener("click", async () => {
      if (rewardAccess.active() || !themeAvailable(theme, context.state)) return;
      context.state.preferences.theme = theme.id;
      trackTheme(theme.id);
      closeModal();
      await persist();
      render();
    }, {once:true});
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
    const openReward=id=>{
      if (context.page !== "rewards") return;
      const preview=rewardAccess.active();
      const hooks=id==="spirograph" ? {
        opened: () => trackAchievement("spirograph"),
        creation: signature => trackAchievement("rosaces", signature)
      } : id==="memory" && !preview ? {memories:memoryEntries(context.state.daily)} : {};
      rewardHost.open(id, levelFor(context.state.xp.total).level, preview, hooks);
    };
    app.querySelectorAll("[data-open-reward]").forEach(button => button.addEventListener("click", () => openReward(button.dataset.openReward)));
    const collection=app.querySelector("#reward-collection");
    if(collection)bindCollection(collection,{
      read:()=>context.state.collection, open:openReward, preview:rewardAccess.active(),
      level:levelFor(context.state.xp.total).level,rewards:listRewards(),today:todayISO,
      save:state=>{
        if(rewardAccess.active()||context.page!=="rewards")return;
        context.state.collection=state;
        track(saveState(context.state)).catch(()=>{});
      }
    });
    app.querySelectorAll("[data-preview-theme]").forEach(button => button.addEventListener("click", () => {
      if (context.page !== "rewards" || !rewardAccess.active()) return;
      const theme = themeRewards.find(item => item.enabled && item.id === button.dataset.previewTheme);
      if (!theme) return;
      showModal(modal(theme.name, `<div class="reward-theme-sample"><b>${tr("rewards.preview")}</b><p>${tr("rewards.themeNote")}</p></div>`, "", tr("rewards.close")));
      rewardThemePreview = theme.id;
      drawAppearance();
    }));
    const tabs=[...app.querySelectorAll("[data-reward-jump]")];
    function selectTab(id,focus=false){
      rewardTab=id;
      for(const button of tabs){
        const selected=button.dataset.rewardJump===id;
        button.setAttribute("aria-selected",String(selected));
        button.tabIndex=selected?0:-1;
        app.querySelector("#"+button.dataset.rewardJump).hidden=!selected;
        if(selected&&focus)button.focus();
      }
    }
    tabs.forEach((button,index)=>{
      button.onclick=()=>selectTab(button.dataset.rewardJump);
      button.onkeydown=event=>{
        const offset={ArrowLeft:-1,ArrowRight:1}[event.key];
        const target=event.key==="Home"?0:event.key==="End"?tabs.length-1:offset?(index+offset+tabs.length)%tabs.length:-1;
        if(target<0)return;
        event.preventDefault();
        selectTab(tabs[target].dataset.rewardJump,true);
      };
    });
    app.querySelectorAll("[data-overview-jump]").forEach(button=>button.onclick=()=>{
      const tab=button.dataset.overviewJump;
      if(tab==="reward-badges"){
        const badge=app.querySelector("[data-badge-filter]"),family=app.querySelector("[data-badge-family-filter]");
        if(badge&&family){badge.value="all";family.value="";filterBadges();}
      }
      selectTab(tab,true);
      if(button.dataset.overviewBadge){
        const card=document.getElementById("reward-card-"+button.dataset.overviewBadge);
        if(card){card.closest("details").open=true;card.focus();}
      }
    });
    if(tabs.length)selectTab(rewardTab);
    const badgeFilter=app.querySelector("[data-badge-filter]");
    const familySelect=app.querySelector("[data-badge-family-filter]");
    function filterBadges(){
      statusFilter=badgeFilter.value;
      familyFilter=familySelect.value;
      let count=0;
      for(const group of app.querySelectorAll("[data-badge-family]")){
        const excluded=familyFilter&&group.dataset.badgeFamily!==familyFilter;
        let visible=0;
        for(const card of group.querySelectorAll("[data-badge-status]")){
          card.hidden=Boolean(excluded)||(statusFilter!=="all"&&card.dataset.badgeStatus!==statusFilter);
          if(!card.hidden)visible++;
        }
        group.hidden=!visible;
        count+=visible;
      }
      app.querySelector("[data-badge-empty]").hidden=count!==0;
    }
    if(badgeFilter&&familySelect){
      badgeFilter.value=statusFilter;
      familySelect.value=[...familySelect.options].some(o=>o.value===familyFilter)?familyFilter:"";
      badgeFilter.onchange=familySelect.onchange=filterBadges;
      filterBadges();
    }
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

  return { resetRewardTab:()=>{rewardTab="reward-overview";}, resetRewardFeedback, clearRewardNotice:feedback.clearNotice, rewardAccess, bindRewardInteractions, drawAppearance, clearRewardModal, persist, trackAchievement, revokeRewardPreview, previousBadges, newBadgeMessage };
}
