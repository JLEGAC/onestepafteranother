import { tr } from "./i18n.js";

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const id = value => typeof value === "string" && /^[\p{L}\p{N}_.:%-]{1,160}$/u.test(value);
const date = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
const fail = () => { throw new Error(tr("audit.invalidBackup")); };

export function validateBackupData(data) {
  function walk(value, depth = 0) {
    if (depth > 24) fail();
    if (value && typeof value === "object") {
      if (Array.isArray(value) && value.length > 20000) fail();
      for (const [key, child] of Object.entries(value)) {
        if (["__proto__", "constructor", "prototype"].includes(key)) fail();
        walk(child, depth + 1);
      }
    }
  }
  if (!object(data)) fail();
  walk(data);
  for (const field of ["profile", "preferences", "xp", "daily", "habitLogs"]) {
    if (data[field] !== undefined && !object(data[field])) fail();
  }
  const total = data.xp?.total;
  if (total !== undefined && (!Number.isSafeInteger(total) || total < 0)) fail();
  if (data.xp?.events !== undefined && (!Array.isArray(data.xp.events) ||
      data.xp.events.some(event => !object(event) || (event.amount !== undefined && !Number.isSafeInteger(event.amount))))) fail();
  for (const key of ["stones", "pillars", "goals", "steps", "actions", "habits", "challenges", "capsules", "tools", "weeks"]) {
    if (data[key] === undefined) continue;
    if (!Array.isArray(data[key])) fail();
    const seen = new Set();
    for (const record of data[key]) {
      if (!object(record) || !id(record.id) || seen.has(record.id)) fail();
      seen.add(record.id);
      for (const [field, value] of Object.entries(record)) {
        if ((field === "title" || field === "status") && typeof value !== "string") fail();
        if (['dependsOnStepIds','dependsOnActionIds'].includes(field)&&(!Array.isArray(value)||value.some(v=>!id(v))))fail();
        if (field.endsWith("Id") && value != null && value !== "" && !id(value)) fail();
      }
      if (key === "weeks" && (!date(record.start) || !date(record.end) || record.start > record.end)) fail();
      if (key === "actions" && record.plannedDate && !date(record.plannedDate)) fail();
    }
  }
  for (const [day, entry] of Object.entries(data.daily || {})) {
    if (!date(day) || !object(entry) || (entry.energy != null && ![25,50,75,100].includes(Number(entry.energy)))) fail();
  }
  for (const [day, entry] of Object.entries(data.habitLogs || {})) if (!date(day) || !object(entry)) fail();
}
