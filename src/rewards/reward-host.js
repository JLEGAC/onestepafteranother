import { tr } from "../i18n.js";
import { getReward, isCompactReward } from "./rewards.js";

// Share the app's dialog and focus management; a module owns only its content.
export function createRewardHost({ root, modal, show }) {
  let dispose;
  function clear() {
    dispose?.();
    dispose = undefined;
  }
  async function open(id, level, preview, hooks = {}) {
    const reward = getReward(id);
    if (!reward || (!preview && level < reward.level)) return;
    show(modal(tr("rewards." + id + ".title"), '<div data-reward-content></div>', "", tr("rewards.close")));
    const content = root.querySelector("[data-reward-content]");
    if (!content) return;
    if (!isCompactReward(id)) content.closest("dialog").classList.add("reward-immersive");
    const status=content.ownerDocument.createElement("p");
    status.setAttribute("role","status");
    status.textContent=tr("rewards.loadingActivity");
    content.append(status);
    try {
      const mount=await reward.load();
      if (!content.isConnected || !content.closest("dialog")?.open) return;
      status.remove();
      dispose=mount(content,preview?{preview:true}:hooks);
      content.dataset.activityMounted=id;
      if (!preview) hooks.opened?.();
    } catch {
      if (!content.isConnected) return;
      status.textContent=tr("rewards.activityUnavailable");
      content.replaceChildren(status);
    }
  }
  return { open, clear };
}
