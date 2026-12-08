import config from "./data/recompenses.json" with { type: "json" };
import {rewardAvailability} from "./rewards/availability.js";
import {tr} from "./i18n.js";

export const themeRewards = [
  {id:"forest",name:tr("gamification.forest")},
  {id:"dawn",name:tr("gamification.dawn")},
  {id:"lavender",name:tr("gamification.lavender")},
  {id:"night-grove",name:tr("audit.grove"),dark:true},
  {id:"quiet-paper",name:tr("audit.paper")},
  {id:"blue-horizon",name:tr("audit.indigo")},
  {id:"soft-ink",name:tr("audit.ink"),dark:true}
].map(theme => ({ ...theme, ...(theme.id==="forest"?{level:1,enabled:true}:rewardAvailability(config.ambiances[theme.id])) }));

export const themeAvailable = (theme, state) => theme.enabled && (theme.id === "forest" || state.preferences.theme === theme.id || theme.level <= Math.floor(state.xp.total / 100) + 1);

export function applyAppearance(preferences, { persist = true } = {}) {
  const theme=themeRewards.find(t=>t.id===preferences.theme&&t.enabled)||themeRewards[0];
  const appearance=theme.dark || preferences.darkMode ? "dark" : "light";
  const root=document.documentElement;
  root.dataset.theme=theme.id;
  root.dataset.mode=appearance;
  if (persist) try{localStorage.setItem("upa-appearance",appearance);}catch{}
  const paper=getComputedStyle(root).getPropertyValue("--paper").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",paper||(appearance==="dark"?"#151b19":"#f7f5ef"));
}
