export function memoryEntries(daily) {
  return Object.entries(daily || {}).flatMap(([date,day])=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date+"T12:00:00")) || !Array.isArray(day?.wins))return [];
    return day.wins.flatMap(win=>{
      const text=typeof win==="string"?win:win?.text;
      return typeof text==="string"&&text.trim()?[{text:text.trim(),date}]:[];
    });
  });
}
