import config from "../data/recompenses.json" with { type: "json" };
import { mountSpirograph } from "./modules/spirograph/index.js";

const rewards = Object.freeze([
  Object.freeze({ id: "spirograph", icon: "✿", level: config.experiences.spirograph, mount: mountSpirograph })
]);

export function listRewards() { return rewards; }
export function getReward(id) { return rewards.find(reward => reward.id === id); }

// The counter and grant exist only for the current document. Ordinary visits
// to #rewards, including reload and Forward after leaving, never grant access.
export function createRewardAccess() {
  let presses = 0;
  let active = false;
  function reset() {
    const wasActive = active;
    presses = 0;
    active = false;
    return wasActive;
  }
  return {
    active: () => active,
    pressForest() {
      if (++presses < 20) return false;
      presses = 0;
      active = true;
      return true;
    },
    route(next) {
      if (!(active && next === "rewards")) reset();
    },
    reset
  };
}
