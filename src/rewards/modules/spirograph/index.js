import { tr } from "../../../i18n.js";

const palettes = [
  ["#86e4c8", "#87b8fa"], ["#f4ae81", "#f7e2a1"], ["#d0b1fa", "#f3a5cc"]
];
const turns = [3, 5, 7, 9, 11, 13];
const size = 320;

export function mountSpirograph(root, { creation } = {}) {
  root.className = "reward-spirograph";
  root.innerHTML = `
    <p>${tr("rewards.spirograph.intro")}</p>
    <canvas width="640" height="640" role="img"></canvas>
    <div class="reward-spirograph-controls">
      <label>${tr("rewards.spirograph.petals")}<input type="range" min="0" max="5" value="2" data-petals></label>
      <label>${tr("rewards.spirograph.depth")}<input type="range" min="0" max="100" value="64" data-depth></label>
    </div>
    <button type="button" class="button button-soft wide" data-surprise>${tr("rewards.spirograph.surprise")}</button>`;
  const canvas = root.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const petals = root.querySelector("[data-petals]");
  const depth = root.querySelector("[data-depth]");
  const surprise = root.querySelector("[data-surprise]");
  const events = new AbortController();
  const options = { signal: events.signal };
  let palette = 0;
  if (!ctx) {
    const message = document.createElement("p");
    message.textContent = tr("rewards.spirograph.unavailable");
    root.replaceChildren(message);
    return () => events.abort();
  }
  ctx.scale(2, 2);
  const draw = () => {
    const count = turns[petals.valueAsNumber];
    const distance = depth.valueAsNumber;
    petals.setAttribute("aria-valuetext", String(count));
    canvas.setAttribute("aria-label", tr("rewards.spirograph.drawing", count));
    const radius = 72;
    const offset = 13 + distance * 0.53;
    ctx.clearRect(0, 0, size, size);
    const gradient = ctx.createLinearGradient(36, 36, 284, 284);
    palettes[palette].forEach((color, i) => gradient.addColorStop(i, color));
    ctx.beginPath();
    for (let i = 0; i <= 800; i++) {
      const t = i / 800 * Math.PI * 4;
      const x = size / 2 + radius * Math.cos(t) + offset * Math.cos(t * (count - 2) / 2);
      const y = size / 2 + radius * Math.sin(t) - offset * Math.sin(t * (count - 2) / 2);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };
  const finishDrawing = () => creation?.([petals.value, depth.value, palette].join(":"));
  petals.addEventListener("change", finishDrawing, options);
  depth.addEventListener("change", finishDrawing, options);
  petals.addEventListener("input", draw, options);
  depth.addEventListener("input", draw, options);
  surprise.addEventListener("click", () => {
    petals.value = String((petals.valueAsNumber + 1 + Math.floor(Math.random() * 5)) % turns.length);
    depth.value = String(25 + Math.floor(Math.random() * 76));
    palette = (palette + 1) % palettes.length;
    draw();
    finishDrawing();
  }, options);
  draw();
  return () => events.abort();
}
