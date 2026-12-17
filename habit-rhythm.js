export const habitTarget = habit => Number.isInteger(habit.weeklyTarget) && habit.weeklyTarget>=1 && habit.weeklyTarget<=7 ? habit.weeklyTarget : 3;
const validDate = date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date));
const periods = habit => (Array.isArray(habit?.pausePeriods) ? habit.pausePeriods : []).filter(p => validDate(p?.start) && (!p.end || validDate(p.end)));
export const habitPaused = (habit,date) => periods(habit).some(p=>p.start<=date && (!p.end || date<p.end));

export function shiftISO(date, days) {
  const d=new Date(date+"T12:00:00Z");
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}

export function onlyPausedBetween(habit,after,before) {
  let day=shiftISO(after,1);
  while(day<before) {
    const until=periods(habit).filter(p=>p?.start<=day && (!p.end||day<p.end))
      .map(p=>p.end||before).sort().at(-1);
    if(!until)return false;
    day=until;
  }
  return true;
}
