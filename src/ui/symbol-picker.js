import { attrText, tr } from "../i18n.js";
const emojis={
  famille_et_liens:["🤍 "+tr("symbols.icon.1f90d"),"❤️ "+tr("symbols.icon.2764-fe0f"),"🤝 "+tr("symbols.icon.1f91d"),"🫂 "+tr("symbols.icon.1fac2"),"👥 "+tr("symbols.icon.1f465"),"👶 "+tr("symbols.icon.1f476"),"🏡 "+tr("symbols.icon.1f3e1"),"💬 "+tr("symbols.icon.1f4ac"),"💌 "+tr("symbols.icon.1f48c")].join("|"),
  projets_et_travail:["🎯 "+tr("symbols.icon.1f3af"),"🧱 "+tr("symbols.icon.1f9f1"),"🏗️ "+tr("symbols.icon.1f3d7-fe0f"),"🏢 "+tr("symbols.icon.1f3e2"),"🔑 "+tr("symbols.icon.1f511"),"💼 "+tr("symbols.icon.1f4bc"),"💰 "+tr("symbols.icon.1f4b0"),"📈 "+tr("symbols.icon.1f4c8"),"🧩 "+tr("symbols.icon.1f9e9"),"🛠️ "+tr("symbols.icon.1f6e0-fe0f")].join("|"),
  creativite_et_apprentissage:["📖 "+tr("symbols.icon.1f4d6"),"📚 "+tr("symbols.icon.1f4da"),"✍️ "+tr("symbols.icon.270d-fe0f"),"🎨 "+tr("symbols.icon.1f3a8"),"🎤 "+tr("symbols.icon.1f3a4"),"💡 "+tr("symbols.icon.1f4a1"),"🎵 "+tr("symbols.icon.1f3b5"),"📷 "+tr("symbols.icon.1f4f7"),"🎓 "+tr("symbols.icon.1f393")].join("|"),
  "habitudes_et_bien-etre":["🌱 "+tr("symbols.icon.1f331"),"🌿 "+tr("symbols.icon.1f33f"),"🧘 "+tr("symbols.icon.1f9d8"),"🏃 "+tr("symbols.icon.1f3c3"),"💧 "+tr("symbols.icon.1f4a7"),"🥗 "+tr("symbols.icon.1f957"),"😴 "+tr("symbols.icon.1f634"),"🪥 "+tr("symbols.icon.1faa5"),"☕ "+tr("symbols.icon.2615"),"🧹 "+tr("symbols.icon.1f9f9")].join("|"),
  reperes_et_etapes:["🧭 "+tr("symbols.icon.1f9ed"),"🗓️ "+tr("symbols.icon.1f5d3-fe0f"),"⏰ "+tr("symbols.icon.23f0"),"✅ "+tr("symbols.icon.2705"),"🏁 "+tr("symbols.icon.1f3c1"),"🏆 "+tr("symbols.icon.1f3c6"),"⭐ "+tr("symbols.icon.2b50"),"✨ "+tr("symbols.icon.2728"),"🔁 "+tr("symbols.icon.1f501"),"🪜 "+tr("symbols.icon.1fa9c"),"🌍 "+tr("symbols.icon.1f30d")].join("|")
};
const families={
  nature_et_liens:["♡ "+tr("symbols.icon.2661"),"♥ "+tr("symbols.icon.2665"),"♧ "+tr("symbols.icon.2667"),"♣ "+tr("symbols.icon.2663"),"♤ "+tr("symbols.icon.2664"),"♠ "+tr("symbols.icon.2660"),"♢ "+tr("symbols.icon.2662"),"♦ "+tr("symbols.icon.2666"),"☀ "+tr("symbols.icon.2600"),"☼ "+tr("symbols.icon.263c"),"☾ "+tr("symbols.icon.263e"),"☽ "+tr("symbols.icon.263d"),"☁ "+tr("symbols.icon.2601"),"☂ "+tr("symbols.icon.2602"),"☃ "+tr("symbols.icon.2603"),"❄ "+tr("symbols.icon.2744"),"✿ "+tr("symbols.icon.273f"),"❀ "+tr("symbols.icon.2740"),"⚘ "+tr("symbols.icon.2698"),"☺ "+tr("symbols.icon.263a"),"☻ "+tr("symbols.icon.263b"),"☕ "+tr("symbols.icon.2615"),"☘ "+tr("symbols.icon.2618")].join("|"),
  direction_et_mouvement:["← "+tr("symbols.icon.2190"),"→ "+tr("symbols.icon.2192"),"↑ "+tr("symbols.icon.2191"),"↓ "+tr("symbols.icon.2193"),"↖ "+tr("symbols.icon.2196"),"↗ "+tr("symbols.icon.2197"),"↘ "+tr("symbols.icon.2198"),"↙ "+tr("symbols.icon.2199"),"↔ "+tr("symbols.icon.2194"),"↕ "+tr("symbols.icon.2195"),"⇄ "+tr("symbols.icon.21c4"),"⇆ "+tr("symbols.icon.21c6"),"⇅ "+tr("symbols.icon.21c5"),"↦ "+tr("symbols.icon.21a6"),"↩ "+tr("symbols.icon.21a9"),"↪ "+tr("symbols.icon.21aa"),"↶ "+tr("symbols.icon.21b6"),"↷ "+tr("symbols.icon.21b7"),"↺ "+tr("symbols.icon.21ba"),"↻ "+tr("symbols.icon.21bb"),"⇑ "+tr("symbols.icon.21d1"),"⇒ "+tr("symbols.icon.21d2"),"⇓ "+tr("symbols.icon.21d3"),"⇐ "+tr("symbols.icon.21d0"),"⇔ "+tr("symbols.icon.21d4"),"➜ "+tr("symbols.icon.279c"),"➤ "+tr("symbols.icon.27a4")].join("|"),
  projets_et_reperes:["◎ "+tr("symbols.icon.25ce"),"⌂ "+tr("symbols.icon.2302"),"⚑ "+tr("symbols.icon.2691"),"⚐ "+tr("symbols.icon.2690"),"☐ "+tr("symbols.icon.2610"),"☑ "+tr("symbols.icon.2611"),"☒ "+tr("symbols.icon.2612"),"✓ "+tr("symbols.icon.2713"),"✔ "+tr("symbols.icon.2714"),"✗ "+tr("symbols.icon.2717"),"✎ "+tr("symbols.icon.270e"),"✐ "+tr("symbols.icon.2710"),"✂ "+tr("symbols.icon.2702"),"✉ "+tr("symbols.icon.2709"),"☎ "+tr("symbols.icon.260e"),"☏ "+tr("symbols.icon.260f"),"⚙ "+tr("symbols.icon.2699"),"⚓ "+tr("symbols.icon.2693"),"⚖ "+tr("symbols.icon.2696"),"⌛ "+tr("symbols.icon.231b"),"⌚ "+tr("symbols.icon.231a"),"⌘ "+tr("symbols.icon.2318"),"≡ "+tr("symbols.icon.2261"),"∞ "+tr("symbols.icon.221e"),"♫ "+tr("symbols.icon.266b"),"♬ "+tr("symbols.icon.266c"),"♪ "+tr("symbols.icon.266a"),"♩ "+tr("symbols.icon.2669"),"♯ "+tr("symbols.icon.266f"),"♭ "+tr("symbols.icon.266d")].join("|"),
  formes_et_etoiles:["☆ "+tr("symbols.icon.2606"),"★ "+tr("symbols.icon.2605"),"✦ "+tr("symbols.icon.2726"),"✧ "+tr("symbols.icon.2727"),"✩ "+tr("symbols.icon.2729"),"✪ "+tr("symbols.icon.272a"),"✶ "+tr("symbols.icon.2736"),"✷ "+tr("symbols.icon.2737"),"✸ "+tr("symbols.icon.2738"),"✹ "+tr("symbols.icon.2739"),"✺ "+tr("symbols.icon.273a"),"✳ "+tr("symbols.icon.2733"),"✴ "+tr("symbols.icon.2734"),"○ "+tr("symbols.icon.25cb"),"● "+tr("symbols.icon.25cf"),"◌ "+tr("symbols.icon.25cc"),"◉ "+tr("symbols.icon.25c9"),"◐ "+tr("symbols.icon.25d0"),"◑ "+tr("symbols.icon.25d1"),"◒ "+tr("symbols.icon.25d2"),"◓ "+tr("symbols.icon.25d3"),"□ "+tr("symbols.icon.25a1"),"■ "+tr("symbols.icon.25a0"),"▣ "+tr("symbols.icon.25a3"),"▤ "+tr("symbols.icon.25a4"),"▥ "+tr("symbols.icon.25a5"),"▦ "+tr("symbols.icon.25a6"),"▧ "+tr("symbols.icon.25a7"),"△ "+tr("symbols.icon.25b3"),"▲ "+tr("symbols.icon.25b2"),"▽ "+tr("symbols.icon.25bd"),"▼ "+tr("symbols.icon.25bc"),"◇ "+tr("symbols.icon.25c7"),"◆ "+tr("symbols.icon.25c6"),"◈ "+tr("symbols.icon.25c8"),"◊ "+tr("symbols.icon.25ca"),"◁ "+tr("symbols.icon.25c1"),"▷ "+tr("symbols.icon.25b7")].join("|")
};
const symbols=Object.values(families).flatMap(v=>v.split("|"));
const palette = { auto: tr("symbol_picker.couleur_du_theme"), gold: tr("symbol_picker.or"), green: tr("symbol_picker.vert"), blue: tr("symbol_picker.bleu"), purple: tr("symbol_picker.violet"), rose: tr("symbol_picker.rose") };
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold = value => value.toLowerCase().replaceAll('œ','oe').replaceAll('æ','ae').normalize('NFD').replace(/\p{M}/gu,'');
const split = entry => { const i=entry.indexOf(' '); return [entry.slice(0,i),entry.slice(i+1)]; };
const monochrome = value => symbols.some(entry => split(entry)[0] === value);
const colorKey = value => Object.hasOwn(palette,value) ? value : 'auto';
export const symbolText = (item, field = 'icon', fallback = '') => item?.[field] ?? fallback;
export function symbolMark(item, field = 'icon', fallback = '') {
  const value = symbolText(item,field,fallback);
  if (!value) return '';
  return `<span aria-hidden="true" class="chosen-symbol${monochrome(value) ? ` symbol-ink-${colorKey(item?.iconColor)}` : ''}">${esc(value)}</span>`;
}
export const symbolFields = (fd, field = 'icon') => {
  const value = fd.get(field) || '';
  return { [field]: value, iconColor: monochrome(value) ? colorKey(fd.get('iconColor')) : '' };
};
export function symbolPicker(item, field = 'icon', fallback = '') {
  const value = symbolText(item,field,fallback);
  return `<div class="symbol-picker" data-symbol-picker>
    <input hidden name="${field}" value="${esc(value)}">
    <input hidden name="iconColor" value="${colorKey(item?.iconColor)}">
    <p class="symbol-label">${tr("symbol_picker.icone")} <small>${tr("symbol_picker.facultatif")}</small></p>
    <div class="symbol-toolbar"><button type="button" class="button button-outline" data-symbol-open aria-expanded="false" aria-controls="symbol-panel"><span data-symbol-preview>${symbolMark(item,field,fallback)}</span> <span data-symbol-label>${value ? tr("symbol_picker.changer_l_icone") : tr("symbol_picker.choisir_une_icone")}</span></button>
    <button type="button" class="text-button" data-symbol-remove ${value ? '' : 'hidden'}>${tr("symbol_picker.retirer_l_icone")}</button></div>
    <div class="symbol-panel" id="symbol-panel" hidden>
      <label>${tr("symbol_picker.type")}<select data-symbol-type><option value="emoji">${tr("symbol_picker.emojis")}</option><option value="mono" ${monochrome(value) ? 'selected' : ''}>${tr("symbol_picker.icones_discretes")}</option></select></label>
      <label data-symbol-category>${tr("symbol_picker.categorie")}<select><option value="">${tr("symbol_picker.toutes")}</option><option value="recent">${tr("symbol_picker.recents")}</option>${Object.keys(emojis).map(k=>`<option value="${k}">${tr("symbols.group."+k)}</option>`).join('')}</select></label>
      <label>${tr("symbol_picker.rechercher")}<input type="search" data-symbol-search placeholder="${attrText("symbol_picker.ex_maison_coeur_calendrier")}"></label>
      <div class="symbol-grid" data-symbol-grid></div>
    </div>
    <label data-symbol-color ${monochrome(value) ? '' : 'hidden'}>${tr("symbol_picker.couleur_du_symbole")}<select>${Object.entries(palette).map(([key,label])=>`<option value="${key}" ${key===colorKey(item?.iconColor) ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
  </div>`;
}
const recentKey = 'upa-recent-emojis';
const readRecent = () => {
  try { const values = JSON.parse(localStorage.getItem(recentKey)); return Array.isArray(values) ? values : []; }
  catch { return []; }
};
export function bindSymbolPicker(root) {
  const picker = root.querySelector('[data-symbol-picker]');
  if (!picker) return;
  const find = key => picker.querySelector(`[data-symbol-${key}]`);
  const value = picker.querySelector('input[hidden]:not([name="iconColor"])');
  const color = picker.querySelector('[name="iconColor"]');
  const open = find('open'), panel = picker.querySelector('.symbol-panel');
  const type = find('type'), category = find('category'), search = find('search'), grid = find('grid');
  const colorControl = find('color'), colorSelect = colorControl.querySelector('select');
  const all = Object.values(emojis).flatMap(entries=>entries.split('|'));
  const refresh = () => {
    const item = { icon:value.value, iconColor:color.value };
    find('preview').innerHTML = symbolMark(item);
    find('label').textContent = value.value ? tr("symbol_picker.changer_l_icone") : tr("symbol_picker.choisir_une_icone");
    find('remove').hidden = !value.value;
    colorControl.hidden = !monochrome(value.value);
    colorSelect.value = colorKey(color.value);
  };
  const draw = () => {
    const mono=type.value==='mono',select=category.querySelector('select');
    if(select.dataset.type!==type.value){select.dataset.type=type.value;select.innerHTML=`<option value="">${tr("symbol_picker.toutes")}</option>`+(!mono?`<option value="recent">${tr("symbol_picker.recents")}</option>`:'')+Object.keys(mono?families:emojis).map(x=>`<option value="${x}">${tr("symbols.group."+x)}</option>`).join('');}
    grid.classList.toggle('discrete',mono);const cat=select.value;
    const entries = mono ? (cat?families[cat].split("|"):symbols) : cat === 'recent' ? readRecent().map(icon=>all.find(e=>split(e)[0]===icon)).filter(Boolean) : cat ? emojis[cat].split('|') : all;
    const query = fold(search.value.trim());
    grid.innerHTML = entries.filter(e=>fold(e).includes(query)).map(e=>{
      const [icon,label]=split(e);
      return `<button type="button" data-choice="${esc(icon)}" aria-label="${esc(label.split(' ')[0])}" title="${esc(label)}" aria-pressed="${icon===value.value}">${esc(icon)}</button>`;
    }).join('') || `<p>${tr("symbol_picker.aucun_resultat")}</p>`;
  };
  const show = visible => { panel.hidden=!visible; open.setAttribute('aria-expanded',String(visible)); if(visible) draw(); };
  open.onclick = () => show(panel.hidden);
  type.onchange = draw;
  category.onchange = draw;
  search.oninput = draw;
  search.onkeydown = event => { if(event.key==='Enter') event.preventDefault(); };
  grid.onclick = event => {
    const choice=event.target.closest('[data-choice]');
    if(!choice) return;
    value.value=choice.dataset.choice;
    if (!monochrome(value.value)) {
      color.value='auto';
      try { localStorage.setItem(recentKey, JSON.stringify([value.value, ...readRecent().filter(e=>e!==value.value)].slice(0,12))); } catch {}
    }
    refresh(); show(false); open.focus();
  };
  find('remove').onclick = () => { value.value=''; color.value='auto'; refresh(); open.focus(); if(!panel.hidden) draw(); };
  colorSelect.onchange = () => { color.value=colorKey(colorSelect.value); refresh(); };
}
