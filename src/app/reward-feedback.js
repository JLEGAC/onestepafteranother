import { tr } from "../i18n.js";

export function createRewardFeedback({getPreferences, openRewards, previewTheme, playChime, modalRoot}) {
  const section = document.createElement("section");
  section.id = "achievement-notice";
  section.setAttribute("aria-label", tr("rewards.announcement"));
  section.hidden = true;
  const live = document.createElement("div");
  live.className = "visually-hidden";
  live.setAttribute("role", "status");
  live.setAttribute("aria-atomic", "true");
  document.body.append(section, live);
  const title = document.createElement("strong");
  const names = document.createElement("p");
  const open = document.createElement("button");
  open.type = "button";
  open.className = "button button-outline";
  open.textContent = tr("rewards.openBadges");
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "button button-outline achievement-dismiss";
  dismiss.textContent = "×";
  dismiss.setAttribute("aria-label", tr("rewards.close"));
  const themes = document.createElement("div");
  themes.className = "new-theme-actions";
  section.append(title, dismiss, names, open, themes);

  const pending = new Map();
  const pendingThemes = new Map();
  let layer, xpLabel, xpTimer, noticeTimer;
  function clearNotice() {
    clearTimeout(noticeTimer);
    pending.clear();
    pendingThemes.clear();
    section.hidden = true;
    live.textContent = "";
  }
  open.addEventListener("click", () => {
    const badgeId = pending.size === 1 ? pending.keys().next().value : "";
    clearNotice();
    openRewards(badgeId);
  });
  dismiss.addEventListener("click", () => {
    clearNotice();
    document.querySelector("#page-content")?.focus({preventScroll:true});
  });

  function scheduleDismiss() {
    clearTimeout(noticeTimer);
    if (!section.hidden && !section.matches(":hover, :focus-within")) {
      noticeTimer = setTimeout(clearNotice, 8000);
    }
  }
  for (const event of ["pointerenter", "focusin"]) section.addEventListener(event, () => clearTimeout(noticeTimer));
  for (const event of ["pointerleave", "focusout"]) section.addEventListener(event, () => requestAnimationFrame(scheduleDismiss));

  function showNotice() {
    if (getPreferences().achievementNotices === false) return clearNotice();
    if ((!pending.size && !pendingThemes.size) || document.querySelector("dialog[open]")) return;
    const items = [...pending.values()];
    const offers = [...pendingThemes.values()];
    title.textContent = items.length === 1 ? tr("rewards.announcement")
      : items.length ? tr("rewards.many", items.length)
      : offers.length === 1 ? tr("rewards.themeUnlocked", offers[0].name) : tr("rewards.themesUnlocked");
    names.textContent = items.slice(-3).map(b => `${b.icon} ${b.title}`).join(" · ");
    names.hidden = open.hidden = !items.length;
    themes.hidden = !offers.length;
    themes.replaceChildren();
    for (const offer of offers) {
      const offerButton = document.createElement("button");
      offerButton.type = "button";
      offerButton.className = "button button-outline";
      offerButton.textContent = tr("rewards.tryTheme", offer.name);
      offerButton.addEventListener("click", () => {
        pendingThemes.delete(offer.id);
        clearNoticeIfEmpty();
        previewTheme(offer);
        showNotice();
      });
      themes.append(offerButton);
    }
    if (offers.length) {
      const later = document.createElement("button");
      later.type = "button";
      later.className = "button button-outline";
      later.textContent = tr("rewards.later");
      later.addEventListener("click", () => {
        pendingThemes.clear();
        clearNoticeIfEmpty();
        showNotice();
        if (section.hidden) document.querySelector("#page-content")?.focus({preventScroll:true});
        else open.focus({preventScroll:true});
      });
      themes.append(later);
    }
    section.hidden = false;
    scheduleDismiss();
    const spoken = items.length === 1 ? tr("rewards.unlocked", items[0].title) : `${title.textContent}. ${names.textContent}`;
    live.textContent = items.length && offers.length ? `${spoken} ${offers.map(offer => tr("rewards.themeUnlocked", offer.name)).join(" ")}` : spoken.trim();
  }
  function clearNoticeIfEmpty() {
    if (!pending.size && !pendingThemes.size) clearNotice();
  }
  document.addEventListener("close", showNotice, true);
  new MutationObserver(showNotice).observe(modalRoot, {childList:true});

  function announce(badges, offers = []) {
    if ((!badges.length && !offers.length) || getPreferences().achievementNotices === false) return;
    for (const badge of badges) pending.set(badge.id, badge);
    for (const offer of offers) pendingThemes.set(offer.id, offer);
    showNotice();
  }

  function showXP(points, milestone) {
    if (points <= 0) return;
    const { reducedMotion, sound } = getPreferences();
    clearTimeout(xpTimer);
    layer?.remove();
    xpLabel?.remove();
    xpLabel = document.createElement("div");
    xpLabel.className = "xp-earned";
    xpLabel.setAttribute("role", "status");
    xpLabel.textContent = tr("rewards.earnedXP", points);
    if (milestone) {
      const next = document.createElement("span");
      next.className = "xp-next-milestone";
      next.textContent = tr("rewards.nextMilestone", milestone.title, milestone.progress, milestone.target);
      const bar = document.createElement("progress");
      bar.max = milestone.target;
      bar.value = milestone.progress;
      bar.setAttribute("aria-label", milestone.title);
      xpLabel.append(next, bar);
    }
    // Keep visual feedback inside the top dialog when one is open.
    const host = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
    host.append(xpLabel);
    if (!reducedMotion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      layer = document.createElement("div");
      layer.className = "confetti-layer";
      layer.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 10; i++) {
        const bit = document.createElement("i");
        bit.style.left = `${12 + Math.random() * 76}%`;
        bit.style.animationDelay = `${Math.random() * 180}ms`;
        bit.style.setProperty("--spin", `${Math.random() * 360 - 180}deg`);
        layer.append(bit);
      }
      host.append(layer);
    }
    xpTimer = setTimeout(clearXP, milestone ? 3800 : 2000);
    if (sound) playChime();
  }
  function clearXP() {
    clearTimeout(xpTimer);
    layer?.remove();
    xpLabel?.remove();
  }
  return { announce, showXP, clear() { clearNotice(); clearXP(); }, clearNotice };
}
