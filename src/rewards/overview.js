import { tr } from "../i18n.js";

function unlockDate(events, total, level) {
  const threshold = (level - 1) * 100;
  let points = total - events.reduce((sum,event)=>sum+event.amount,0);
  if (threshold <= 0 || points >= threshold) return "";
  for (const event of events) {
    points += event.amount;
    if (points >= threshold) return event.at;
  }
  return "";
}

export function rewardOverview(state, badges, themes, experiences) {
  const events = (state.xp.events || []).filter(e=>Number.isFinite(e?.amount) && e.amount>0).sort((a,b)=>String(a.at||"").localeCompare(String(b.at||"")));
  const items = [
    ...badges.map(b=>({...b, tab:"badges", at:b.date || ""})),
    ...[...themes,...experiences].map(item=>({...item, at:item.unlocked ? unlockDate(events,state.xp.total,item.level) : ""}))
  ];
  const rings = ["badges","themes","pauses"].map(tab=>{
    const group=items.filter(item=>item.tab===tab);
    return {tab, total:group.length, earned:group.filter(item=>item.unlocked).length};
  });
  const recent = items.filter(item=>item.unlocked).sort((a,b)=>String(b.at||"").localeCompare(String(a.at||"")) || Number(b.id==="forest")-Number(a.id==="forest")).slice(0,3);
  const nextLevel = items.filter(item=>!item.unlocked && item.tab!=="badges").sort((a,b)=>a.level-b.level)[0];
  const nextBadge = badges.filter(b=>!b.unlocked && !b.secret && b.target>0)
    .sort((a,b)=>(b.progress||0)/b.target-(a.progress||0)/a.target || a.target-b.target || Number(b.id==="actions-first")-Number(a.id==="actions-first"))[0];
  const secrets=badges.filter(b=>b.secret);
  return {rings,recent,nextLevel,nextBadge,secrets:{earned:secrets.filter(b=>b.unlocked).length,total:secrets.length}};
}

const esc = value => String(value ?? "").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const jump = (tab,contents,classes="reward-overview-link",id="") =>
  `<button type="button" class="${classes}" data-overview-jump="reward-${tab}" ${id?`data-overview-badge="${esc(id)}"`:""}>${contents}</button>`;
const icon = value => `<span aria-hidden="true">${esc(value)}</span>`;

export function renderRewardOverview({rings,recent,nextLevel,nextBadge,secrets}) {
  const rows = rings.map(({tab,earned,total})=>jump(tab,`<span class="reward-ring" style="--reward-fill:${total?earned/total*100:0}%"><b>${earned}/${total}</b></span><span>${tr("rewards.overview."+tab)}</span>`,"reward-overview-tile"));
  const recentRows=recent.map(item=>jump(item.tab,`${icon(item.icon)} <span>${esc(item.title)}</span>`,"reward-overview-link",item.tab==="badges"?item.id:""));
  const nextRows=[
    nextLevel && jump(nextLevel.tab,`${icon(nextLevel.icon)} <span>${esc(nextLevel.title)}<small>${tr("engagement_views.niveau_1",nextLevel.level)}</small></span>`),
    nextBadge && jump("badges",`${icon(nextBadge.icon)} <span>${esc(nextBadge.title)}<small>${esc(nextBadge.description)} · ${nextBadge.progress || 0}/${nextBadge.target}</small></span>`,"reward-overview-link",nextBadge.id),
    secrets.total && jump("badges",`${icon("🔎")} <span>${tr("rewards.family.secrets")}<small>${tr("rewards.secretProgress",secrets.earned,secrets.total)}</small></span>`)
  ].filter(Boolean);
  return `<section class="section reward-section" id="reward-overview" role="tabpanel" aria-labelledby="tab-reward-overview" tabindex="-1">
    <div class="reward-overview-rings">${rows.join("")}</div>
    <div class="reward-overview-blocks">
      <section><h2>${tr("rewards.overview.recent")}</h2>${recentRows.join("") || `<p>${tr("rewards.overview.emptyRecent")}</p>`}</section>
      <section><h2>${tr("rewards.overview.next")}</h2>${nextRows.join("") || `<p>${tr("rewards.overview.complete")}</p>`}</section>
    </div>
  </section>`;
}
