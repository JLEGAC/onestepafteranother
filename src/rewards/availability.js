export function rewardAvailability(entry) {
  return typeof entry === "number" ? {level:entry, enabled:true}
    : {level:entry?.niveau ?? Infinity, enabled:entry?.actif === true || (entry?.actif !== false && Number.isInteger(entry?.niveau))};
}
