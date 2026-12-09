import { tr } from "../i18n.js";
import { getReward } from "./rewards.js";

// Share the app's dialog and focus management; a module owns only its content.
export function createRewardHost({ root, modal, show }) {
  let dispose;
  function clear() {
    dispose?.();
    dispose = undefined;
  }
  function open(id, level, preview, hooks = {}) {
    const reward = getReward(id);
    if (!reward || (!preview && level < reward.level)) return;
    show(modal(tr("rewards." + id + ".title"), '<div data-reward-content></div>', "", tr("rewards.close")));
    const content = root.querySelector("[data-reward-content]");
    if (content) {
      dispose = reward.mount(content, preview ? { preview: true } : hooks);
      if (!preview) hooks.opened?.();
    }
  }
  return { open, clear };
}
