import config from "../data/recompenses.json" with { type: "json" };
import { tr } from "../i18n.js";

const eventTypes = new Set(["visite","lexique","dropbox","export","personnalisation","spirograph","outil","livre","bug","idee","ambiances","rosaces","espaces","definitions","heure","pause"]);
const timestamp = value => typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
export function normalizeAchievements(input) {
  const events = {};
  for (const key of eventTypes) {
    if (Array.isArray(input?.events?.[key])) events[key] = [...new Set(input.events[key].filter(v => typeof v === "string" && v.length <= 100))].slice(0, 1000);
  }
  const earned = (Array.isArray(input?.earned) ? input.earned : []).filter(v => typeof v?.id === "string" && /^[a-z0-9-]{1,80}$/.test(v.id) && (v.at === null || timestamp(v.at))).slice(0, 2000);
  const created={};
  for(const key of ["identites","habitudes","caps-prepares"]){
    created[key]=[...new Set((Array.isArray(input?.created?.[key])?input.created[key]:[]).filter(v=>typeof v==="string"&&v.length<=160))].slice(0,20000);
  }
  return { events, created, earned: [...new Map(earned.map(v => [v.id, {id:v.id, at:v.at}])).values()], lastOpen: timestamp(input?.lastOpen) ? input.lastOpen : null };
}

export function recordAchievementEvent(state, type, value = "yes") {
  if (!eventTypes.has(type)) return false;
  const events = ((state.achievements ??= normalizeAchievements()).events[type] ??= []);
  if (events.includes(value) || events.length >= 1000) return false;
  events.push(value);
  return true;
}

const mins = h => { const [hours, minutes] = h.split(":").map(Number); return hours * 60 + minutes; };
const validTime = h => typeof h === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(h);
export function recordOpening(state, now = new Date()) {
  const data = state.achievements ??= normalizeAchievements();
  const previous = data.lastOpen;
  for (const [id, { condition: c, actif }] of Object.entries(config.badges)) {
    if (actif === false || c.type !== "heure" || !validTime(c.debut) || !validTime(c.fin)) continue;
    const time = now.getHours() * 60 + now.getMinutes();
    const [start, end] = [mins(c.debut), mins(c.fin)];
    if (start < end ? time >= start && time < end : time >= start || time < end) recordAchievementEvent(state, "heure", id);
  }
  const gap = previous ? (now - new Date(previous)) / 86400000 : 0;
  if (gap >= 1) {
    const known = Number(data.events.pause?.[0] || 0);
    data.events.pause = [String(Math.max(known, Math.floor(gap)))];
  }
  data.lastOpen = now.toISOString();
}

function preparedCaps(state) {
  const planned = new Set(state.actions.filter(action=>!action.importedProject).map(action=>action.weekId).filter(Boolean));
  return state.weeks.filter(week=>week.objective?.trim() || week.retro || planned.has(week.id));
}

function counts(state) {
  const xpRefs = reason => (state.xp.events || []).filter(e => e?.reason === reason).map(e => e.key);
  const cumulative = (reason, ids) => new Set([...xpRefs(reason), ...ids.map(id => reason + ":" + id)]).size;
  return {
    niveau: Math.floor(state.xp.total / 100) + 1,
    identites: new Set([...(state.achievements?.created?.identites || []), ...state.stones.filter(x=>!x.importedProject).map(x=>x.id)]).size,
    habitudes: new Set([...(state.achievements?.created?.habitudes || []), ...state.habits.filter(x=>!x.importedProject).map(x=>x.id)]).size,
    actions: cumulative("action", state.actions.filter(a => a.status === "done").map(a => a.id)),
    validations: Object.values(state.habitLogs).reduce((n, d) => n + Object.values(d || {}).filter(Boolean).length, 0),
    caps: cumulative("retro", state.weeks.filter(w => w.retro).map(w => w.id)),
    victoires: Math.max(xpRefs("victory").length + xpRefs("retro victory").length, Object.values(state.daily).reduce((n, d) => n + (d?.wins?.length || 0), 0)),
    vision: Number(Boolean(state.profile.vision?.trim() || xpRefs("vision").length)),
    "caps-prepares": new Set([...(state.achievements?.created?.["caps-prepares"] || []), ...preparedCaps(state).map(week=>week.id)]).size,
    planification: Number(state.actions.some(a => !a.importedProject && a.weekId && a.plannedDate))
  };
}

export function achievementCards(state) {
  const data = state.achievements;
  const earned = new Map((data?.earned || []).map(x => [x.id,x]));
  const measured = counts(state);
  return Object.entries(config.badges).flatMap(([id, badge]) => {
    const c = badge.condition;
    if (badge.actif === false || !c) return [];
    const events = data?.events?.[c.type] || [];
    const target = c.type === "espaces" ? c.valeurs.length : c.nombre ?? 1;
    const progress = c.type === "heure" ? Number(events.includes(id))
      : c.type === "espaces" ? c.valeurs.filter(x => events.includes(x)).length
      : c.type === "pause" ? Number(events[0] || 0)
      : measured[c.type] ?? events.length;
    return [{id, icon:badge.icone, family:badge.famille, tier:[1,2,3,4].includes(badge.rang) ? badge.rang : 0, secret:badge.secret === true, target, progress,
      title:tr("rewards.badge." + id), description:tr("rewards.desc." + id, c.debut ?? target, c.fin),
      unlocked:earned.has(id), date:earned.get(id)?.at, eligible:progress >= target}];
  });
}

export function nextAchievement(state, family) {
  if (!family) return null;
  return achievementCards(state)
    .filter(badge => badge.family === family && !badge.secret && !badge.unlocked && !badge.eligible)
    .sort((a, b) => a.target - b.target)[0] ?? null;
}

export function collectAchievements(state, { historical = false, now = new Date() } = {}) {
  const achievements = state.achievements ??= normalizeAchievements();
  const created = achievements.created ??= {identites:[],habitudes:[],"caps-prepares":[]};
  for (const [family,items] of [["identites",state.stones],["habitudes",state.habits],["caps-prepares",preparedCaps(state)]]) {
    const ids=new Set(created[family]);
    for(const item of items) if(!item.importedProject && typeof item.id==="string") ids.add(item.id);
    created[family]=[...ids];
  }
  const {earned}=achievements;
  const gained = achievementCards(state).filter(b => b.eligible && !b.unlocked);
  for (const badge of gained) earned.push({ id:badge.id, at:historical ? null : now.toISOString() });
  return gained;
}
