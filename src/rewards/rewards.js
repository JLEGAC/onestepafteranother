import config from "../data/recompenses.json" with { type: "json" };
import { rewardAvailability } from "./availability.js";
import { mountSpirograph } from "./modules/spirograph/index.js";

import { mountRevealGrid, mountMessage, mountMemory } from "./modules/surprises/index.js";

import { mountSimon, mountLights } from "./modules/play/puzzles.js";
import { mountParticles } from "./modules/play/particles.js";

import { mountRunner } from "./modules/runner/index.js";

import { mountSnake, mountPong, mountBreakout } from "./modules/arcade/index.js";

import { mountPairs, mountMorpion, mountWarehouse } from "./modules/reflection/index.js";

import { mountReaction, mountStack, mountMoles, mountCatch } from "./modules/reflexes/index.js";

import { advancedMounts } from "./modules/advanced/index.js";

import { mountSand,mountWaves,mountDrawing,mountIllusions } from "./modules/creative/canvas.js";
import { mountSequencer,mountSpectrum } from "./modules/creative/audio.js";

const creativeGames=[
  ["sand","⏳",mountSand],["waves","💧",mountWaves],
  ["lightdraw","🖌️",mountDrawing],["mandala","❇️",root=>mountDrawing(root,true)],
  ["illusions","◉",mountIllusions],["sequencer","🎹",mountSequencer],["spectrum","🎧",mountSpectrum]
];
const advancedIcons={pacman:"🟡",tetris:"🟪",frogger:"🐸",doodle:"⬆️",flappy:"🐦",invaders:"👾",bubbles:"🫧",asteroids:"☄️"};

const rewards = Object.freeze([
  Object.freeze({ id: "spirograph", icon: "✿", ...rewardAvailability(config.experiences.spirograph), mount: mountSpirograph }),
  Object.freeze({ id: "grid", icon: "▦", ...rewardAvailability(config.experiences.grid), mount: mountRevealGrid }),
  Object.freeze({ id: "message", icon: "✉️", ...rewardAvailability(config.experiences.message), mount: mountMessage }),
  Object.freeze({ id: "memory", icon: "📖", ...rewardAvailability(config.experiences.memory), mount: mountMemory }),
  Object.freeze({ id: "simon", icon: "🔷", ...rewardAvailability(config.experiences.simon), mount: mountSimon }),
  Object.freeze({ id: "lights", icon: "💡", ...rewardAvailability(config.experiences.lights), mount: mountLights }),
  Object.freeze({ id: "particles", icon: "✨", ...rewardAvailability(config.experiences.particles), mount: mountParticles }),
  Object.freeze({ id: "runner", icon: "🌿", ...rewardAvailability(config.experiences.runner), mount: mountRunner }),
  Object.freeze({ id: "snake", icon: "🐍", ...rewardAvailability(config.experiences.snake), mount: mountSnake }),
  Object.freeze({ id: "pong", icon: "🏓", ...rewardAvailability(config.experiences.pong), mount: mountPong }),
  Object.freeze({ id: "breakout", icon: "🧱", ...rewardAvailability(config.experiences.breakout), mount: mountBreakout }),
  Object.freeze({ id: "pairs", icon: "🃏", ...rewardAvailability(config.experiences.pairs), mount: mountPairs }),
  Object.freeze({ id: "morpion", icon: "❎", ...rewardAvailability(config.experiences.morpion), mount: mountMorpion }),
  Object.freeze({ id: "sokoban", icon: "📦", ...rewardAvailability(config.experiences.sokoban), mount: mountWarehouse }),
  Object.freeze({ id: "reaction", icon: "⚡", ...rewardAvailability(config.experiences.reaction), mount: mountReaction }),
  Object.freeze({ id: "stack", icon: "🧱", ...rewardAvailability(config.experiences.stack), mount: mountStack }),
  Object.freeze({ id: "moles", icon: "🐹", ...rewardAvailability(config.experiences.moles), mount: mountMoles }),
  Object.freeze({ id: "catch", icon: "🧺", ...rewardAvailability(config.experiences.catch), mount: mountCatch }),
  ...Object.entries(advancedIcons).map(([id,icon])=>Object.freeze({id,icon,...rewardAvailability(config.experiences[id]),mount:advancedMounts[id]})),
  ...creativeGames.map(([id,icon,mount])=>Object.freeze({id,icon,...rewardAvailability(config.experiences[id]),mount}))
]);

export function listRewards() { return rewards.filter(r=>r.enabled); }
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
