import { formatLocale, tr } from "../../../i18n.js";

const pick = size => Math.floor(Math.random() * size);
const notes = Array.from({length:6}, (_, i)=>"rewards.message.note"+(i+1));

export function mountRevealGrid(root) {
  root.className="reward-surprise";
  root.innerHTML=`<p>${tr("rewards.grid.intro")}</p>
    <div class="reward-reveal-grid" role="group" aria-label="${tr("rewards.grid.title")}">
      <svg viewBox="0 0 300 300" aria-hidden="true" focusable="false">
        <circle cx="150" cy="150" r="141" fill="var(--green-pale)"/>
        <circle cx="217" cy="82" r="28" fill="var(--gold)"/>
        <path d="M22 202 103 91l48 61 39-48 87 108v48H22Z" fill="var(--green-2)"/>
        <path d="M28 211c62-12 73 43 114 17s67-33 131-2v45H28Z" fill="var(--green-pale)"/>
        <path d="M58 120v23m-11-11h22m176 25v14m-7-7h14" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
        <path d="M151 258c-44-11 60-29 38-41s-16-22-2-29" fill="none" stroke="var(--gold)" stroke-width="5" stroke-linecap="round"/>
      </svg>
      ${Array.from({length:9},(_,i)=>`<button type="button" class="reveal-tile" data-reveal-tile aria-label="${tr("rewards.grid.tile",i+1)}"><span aria-hidden="true">${i+1}</span></button>`).join("")}
    </div>
    <p class="reward-surprise-status" role="status"></p>
    <button class="button button-outline" type="button" data-reveal-reset hidden>${tr("rewards.grid.reset")}</button>`;
  const events=new AbortController(), options={signal:events.signal};
  const tiles=[...root.querySelectorAll("[data-reveal-tile]")];
  const status=root.querySelector("[role=status]"), reset=root.querySelector("[data-reveal-reset]");
  let count=0;
  let message=pick(notes.length);
  const update=()=>{
    status.textContent=count===tiles.length
      ? tr("rewards.grid.done",tr(notes[message]))
      : tr("rewards.grid.progress",count,tiles.length);
    reset.hidden=count!==tiles.length;
  };
  tiles.forEach((tile,i)=>tile.addEventListener("click",()=>{
    if(tile.getAttribute("aria-disabled")==="true")return;
    tile.setAttribute("aria-disabled","true");
    tile.setAttribute("aria-label",tr("rewards.grid.revealed",i+1));
    count++;
    update();
  },options));
  reset.addEventListener("click",()=>{
    count=0;
    message=(message+1)%notes.length;
    tiles.forEach((tile,i)=>{
      tile.removeAttribute("aria-disabled");
      tile.setAttribute("aria-label",tr("rewards.grid.tile",i+1));
    });
    update();
    tiles[0].focus();
  },options);
  update();
  return ()=>events.abort();
}

function mountCard(root, {intro, items, next}) {
  root.className="reward-surprise";
  root.innerHTML=`<p></p><div class="reward-surprise-card" role="status"><p></p><small hidden></small></div>
    <button type="button" class="button button-outline" data-next-surprise></button>`;
  root.firstElementChild.textContent=intro;
  const card=root.querySelector(".reward-surprise-card");
  const nextButton=root.querySelector("[data-next-surprise]");
  const events=new AbortController();
  let i=pick(items.length);
  const draw=()=>{
    const item=items[i];
    card.firstElementChild.textContent=item.text;
    card.lastElementChild.textContent=item.date || "";
    card.lastElementChild.hidden=!item.date;
  };
  nextButton.textContent=next;
  nextButton.hidden=items.length<2;
  nextButton.addEventListener("click",()=>{i=(i+1)%items.length;draw();},{signal:events.signal});
  draw();
  return ()=>events.abort();
}

export function mountMessage(root) {
  return mountCard(root, {intro:tr("rewards.message.intro"),items:notes.map(key=>({text:tr(key)})),next:tr("rewards.message.next")});
}

export function mountMemory(root, { memories = [], preview = false } = {}) {
  const format = new Intl.DateTimeFormat(formatLocale, { dateStyle:"long" });
  const items = (preview ? [] : memories).map(({text, date})=>({text,date:format.format(new Date(date+"T12:00:00"))}));
  return mountCard(root,{
    intro:tr(preview?"rewards.memory.demo":"rewards.memory.intro"),
    items:items.length?items:[{text:tr(preview?"rewards.memory.sample":"rewards.memory.empty")}],
    next:tr("rewards.memory.next")
  });
}

export function memoryEntries(daily) {
  return Object.entries(daily || {}).flatMap(([date,day])=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date+"T12:00:00")) || !Array.isArray(day?.wins))return [];
    return day.wins.flatMap(win=>{
      const text=typeof win==="string"?win:win?.text;
      return typeof text==="string"&&text.trim()?[{text:text.trim(),date}]:[];
    });
  });
}
