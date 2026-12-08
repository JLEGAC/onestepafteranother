import {tr} from "./i18n.js";

export const themeRewards = [
  {id:"forest",name:tr("gamification.forest"),level:1},
  {id:"dawn",name:tr("gamification.dawn"),level:3},
  {id:"lavender",name:tr("gamification.lavender"),level:5},
  {id:"night-grove",name:tr("audit.grove"),level:1,dark:true},
  {id:"quiet-paper",name:tr("audit.paper"),level:1},
  {id:"blue-horizon",name:tr("audit.indigo"),level:1},
  {id:"soft-ink",name:tr("audit.ink"),level:1,dark:true}
];

export function applyAppearance(preferences, { persist = true } = {}) {
  const theme=themeRewards.find(t=>t.id===preferences.theme)||themeRewards[0];
  const appearance=theme.dark || preferences.darkMode ? "dark" : "light";
  const root=document.documentElement;
  root.dataset.theme=theme.id;
  root.dataset.mode=appearance;
  if (persist) try{localStorage.setItem("upa-appearance",appearance);}catch{}
  const paper=getComputedStyle(root).getPropertyValue("--paper").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",paper||(appearance==="dark"?"#151b19":"#f7f5ef"));
}
