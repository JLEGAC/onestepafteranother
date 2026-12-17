import { tr } from "../i18n.js";
import {mergeSnapshots} from './restore.js';
// Arrays are atomic on purpose: index-based victories and XP totals cannot be
// blindly unioned. Only independent top-level domains are merged automatically.
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k)+':'+canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
export function comparable(state) {
  const copy = structuredClone(state || {}); delete copy.updatedAt; delete copy.createdAt;
  return copy;
}
export const equal = (a,b) => canonical(comparable(a)) === canonical(comparable(b));
export function mergeStates(base, local, remote) {
  if (!base) return { state: null, conflicts: [tr("cloud.model.firstConnection")] };
  const result = structuredClone(remote); const conflicts = [];
  // Related goals/steps/actions and XP are one unit: avoid inconsistent links or rewards.
  const progress=['stones','pillars','goals','steps','actions','habits','habitLogs','challenges','capsules','daily','weeks','reserveOrder'];
  const groups=[progress,['profile'],['preferences'],['tools']];
  // A first vision may earn XP without changing the action history.
  const onlyVision=s=>progress.every(k=>canonical(s[k])===canonical(base[k])) &&
    s.xp?.events?.length===base.xp?.events?.length+1 &&
    s.xp.events.at(-1)?.key==='vision:first' &&
    canonical(s.xp.events.slice(0,-1))===canonical(base.xp.events) &&
    s.xp.total===base.xp.total+s.xp.events.at(-1).amount;
  if((onlyVision(local)&&canonical(remote.xp)===canonical(base.xp))||
     (onlyVision(remote)&&canonical(local.xp)===canonical(base.xp)))groups.push(['xp']);
  else progress.push('xp');
  const covered=new Set([...groups.flat(),'createdAt','updatedAt','schemaVersion','achievements']);
  for(const k of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)]))if(!covered.has(k))groups.push([k]);
  for (const keys of groups) {
    const pick = obj => Object.fromEntries(keys.map(k => [k, obj[k]]));
    const b=canonical(pick(base)), l=canonical(pick(local)), r=canonical(pick(remote));
    if (l === b) continue;
    if (r === b || l === r) for (const k of keys) result[k] = structuredClone(local[k]);
    else conflicts.push(keys[0]);
  }
  if(local.achievements && remote.achievements)result.achievements=mergeSnapshots({achievements:local.achievements},{achievements:remote.achievements}).data.achievements;
  result.schemaVersion = Math.max(base.schemaVersion || 4, local.schemaVersion || 4, remote.schemaVersion || 4);
  return { state: conflicts.length ? null : result, conflicts };
}
export function hasData(state, initial) { return !equal(state, initial); }
