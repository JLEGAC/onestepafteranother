import config from "../data/recompenses.json" with { type: "json" };
import { rewardAvailability } from "./availability.js";
const creativeGames=[
  ["sand","⏳",()=>import("./modules/creative/canvas.js").then(m=>m.mountSand)],["waves","💧",()=>import("./modules/creative/canvas.js").then(m=>m.mountWaves)],
  ["lightdraw","🖌️",()=>import("./modules/creative/canvas.js").then(m=>m.mountDrawing)],["mandala","❇️",()=>import("./modules/creative/canvas.js").then(m=>root=>m.mountDrawing(root,true))],
  ["illusions","◉",()=>import("./modules/creative/canvas.js").then(m=>m.mountIllusions)],["sequencer","🎹",()=>import("./modules/creative/audio.js").then(m=>m.mountSequencer)],["spectrum","🎧",()=>import("./modules/creative/audio.js").then(m=>m.mountSpectrum)]
];
const advancedIcons={pacman:"🟡",tetris:"🟪",frogger:"🐸",doodle:"⬆️",flappy:"🐦",invaders:"👾",bubbles:"🫧",asteroids:"☄️"};

const rewards = Object.freeze([
  Object.freeze({ id: "spirograph", icon: "✿", ...rewardAvailability(config.experiences.spirograph), load: ()=>import("./modules/spirograph/index.js").then(m=>m.mountSpirograph) }),
  Object.freeze({ id: "grid", icon: "▦", ...rewardAvailability(config.experiences.grid), load: ()=>import("./modules/surprises/index.js").then(m=>m.mountRevealGrid) }),
  Object.freeze({ id: "message", icon: "✉️", ...rewardAvailability(config.experiences.message), load: ()=>import("./modules/surprises/index.js").then(m=>m.mountMessage) }),
  Object.freeze({ id: "memory", icon: "📖", ...rewardAvailability(config.experiences.memory), load: ()=>import("./modules/surprises/index.js").then(m=>m.mountMemory) }),
  Object.freeze({ id: "simon", icon: "🔷", ...rewardAvailability(config.experiences.simon), load: ()=>import("./modules/play/puzzles.js").then(m=>m.mountSimon) }),
  Object.freeze({ id: "lights", icon: "💡", ...rewardAvailability(config.experiences.lights), load: ()=>import("./modules/play/puzzles.js").then(m=>m.mountLights) }),
  Object.freeze({ id: "particles", icon: "✨", ...rewardAvailability(config.experiences.particles), load: ()=>import("./modules/play/particles.js").then(m=>m.mountParticles) }),
  Object.freeze({ id: "runner", icon: "🌿", ...rewardAvailability(config.experiences.runner), load: ()=>import("./modules/runner/index.js").then(m=>m.mountRunner) }),
  Object.freeze({ id: "snake", icon: "🐍", ...rewardAvailability(config.experiences.snake), load: ()=>import("./modules/arcade/index.js").then(m=>m.mountSnake) }),
  Object.freeze({ id: "pong", icon: "🏓", ...rewardAvailability(config.experiences.pong), load: ()=>import("./modules/arcade/index.js").then(m=>m.mountPong) }),
  Object.freeze({ id: "breakout", icon: "🧱", ...rewardAvailability(config.experiences.breakout), load: ()=>import("./modules/arcade/index.js").then(m=>m.mountBreakout) }),
  Object.freeze({ id: "pairs", icon: "🃏", ...rewardAvailability(config.experiences.pairs), load: ()=>import("./modules/reflection/index.js").then(m=>m.mountPairs) }),
  Object.freeze({ id: "morpion", icon: "❎", ...rewardAvailability(config.experiences.morpion), load: ()=>import("./modules/reflection/index.js").then(m=>m.mountMorpion) }),
  Object.freeze({ id: "sokoban", icon: "📦", ...rewardAvailability(config.experiences.sokoban), load: ()=>import("./modules/reflection/index.js").then(m=>m.mountWarehouse) }),
  Object.freeze({ id: "reaction", icon: "⚡", ...rewardAvailability(config.experiences.reaction), load: ()=>import("./modules/reflexes/index.js").then(m=>m.mountReaction) }),
  Object.freeze({ id: "stack", icon: "🧱", ...rewardAvailability(config.experiences.stack), load: ()=>import("./modules/reflexes/index.js").then(m=>m.mountStack) }),
  Object.freeze({ id: "moles", icon: "🐹", ...rewardAvailability(config.experiences.moles), load: ()=>import("./modules/reflexes/index.js").then(m=>m.mountMoles) }),
  Object.freeze({ id: "catch", icon: "🧺", ...rewardAvailability(config.experiences.catch), load: ()=>import("./modules/reflexes/index.js").then(m=>m.mountCatch) }),
  ...Object.entries(advancedIcons).map(([id,icon])=>Object.freeze({id,icon,...rewardAvailability(config.experiences[id]),load:()=>import("./modules/advanced/index.js").then(m=>m.advancedMounts[id])})),
  ...creativeGames.map(([id,icon,load])=>Object.freeze({id,icon,...rewardAvailability(config.experiences[id]),load}))
]);

export function listRewards() { return rewards.filter(r=>r.enabled); }
export const isCompactReward=id=>id==="message"||id==="memory";
export function getReward(id) { return listRewards().find(reward => reward.id === id); }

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
