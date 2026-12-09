import { attrText,tr } from "../i18n.js";
import { collectionItems,collectionItem,normalizeCollection,collectionPauses,spinCollection } from "./collection.js";

const t=(key,...args)=>tr("rewards.collection."+key,...args);
const pickName=item=>t("item."+item.id);
const button=(key,attr,disabled=false)=>`<button type="button" class="button button-outline" ${attr} ${disabled?"disabled":""}>${t(key)}</button>`;
export function collectionHome(data){
  const {decoration,companion}=normalizeCollection(data);
  const selected=collectionItem(decoration);
  if(!selected&&!companion)return "";
  return `<div class="collection-home-note" ${selected?`style="--collection-paint:${selected.paint}"`:""}>
      ${selected?`<span aria-label="${attrText("rewards.collection.item."+selected.id)}">${selected.icon}</span>`:""}
      ${companion?`<span aria-hidden="true">🦔</span><span>${t("welcome")}</span>`:""}
    </div>`;
}

function pieces(items,state,preview){
  return items.map(item=>{
    const owned=state.owned.includes(item.id),active=state.decoration===item.id;
    return `<article class="collection-piece" data-collection-item="${item.id}" data-owned="${owned}">
      <span class="collection-tile" style="--collection-paint:${item.paint}" aria-hidden="true">${preview||owned?item.icon:"🔒"}</span>
      <strong>${pickName(item)}</strong>
      ${item.kind==="decor"&&(owned||preview)?`<button type="button" class="button button-outline" data-decoration="${item.id}" aria-pressed="${active}">${t(active?"remove":"equip")}</button>`
            :`<small>${t(owned?"owned":preview?"previewItem":"wheelItem")}</small>`}
    </article>`;
  }).join("");
}

function wheel(won){
  const fill=collectionItems.map((item,i)=>`${item.paint} ${i*60}deg ${(i+1)*60}deg`).join(",");
  const index=collectionItems.findIndex(i=>i.id===won);
  const rotate=index<0?0:720-(index*60+30);
  return `<div class="collection-wheel-wrap" aria-hidden="true"><div class="collection-wheel ${index<0?"":"spun"}" style="--segments:${fill};--spin-to:${rotate}deg">
    ${collectionItems.map((item,i)=>`<span style="--wedge:${i*60+30}deg">${item.icon}</span>`).join("")}
  </div></div>`;
}

export function collectionBody(data,{preview=false,today,level,rewards,group="all",result="",won="",selected=""}){
  const state=normalizeCollection(data);
  const canSpin=preview||(state.spunOn<today&&state.owned.length<collectionItems.length);
  const reason=state.owned.length===collectionItems.length?"wheelComplete":"wheelTomorrow";
  const pauses=collectionPauses(rewards,level,preview,group);
  return `<div class="section-heading"><h2>${t("title")}</h2><span>${t("progress",state.owned.length,collectionItems.length)}</span></div>
    ${preview?`<p class="reward-preview-note">${t("trial")}</p>`:""}
    <section class="collection-box"><h3>${t("wheel")}</h3>
      <p>${t("wheelIntro")}</p>${wheel(won)}
      ${button("spin","data-collection-spin",!canSpin)}
      <p data-collection-result role="status">${result||(!canSpin?t(reason):"")}</p>
    </section>
    <section class="collection-box"><h3>${t("gallery")}</h3>
      <div class="collection-grid">${pieces(collectionItems.filter(item=>item.kind==="art"),state,preview)}</div>
    </section>
    <section class="collection-box"><h3>${t("decoration")}</h3><p>${t("decorIntro")}</p>
      <div class="collection-grid">${pieces(collectionItems.filter(item=>item.kind==="decor"),state,preview)}</div>
      ${state.decoration?`<p>${t("wearing",pickName(collectionItem(state.decoration)))}</p>`:""}
    </section>
    <section class="collection-box"><h3>${t("companion")}</h3><p><span aria-hidden="true">🦔</span> ${t("companionIntro")}</p>
      ${button(state.companion?"hidePet":"adopt","data-companion-toggle")}
      ${state.companion?`<p>${t("welcome")}</p>`:""}
    </section>
    <section class="collection-box"><h3>${t("pause")}</h3>
      <div class="collection-options">
        <label>${t("mood")} <select data-collection-group>${["all","calm","create","play"].map(id=>`<option value="${id}" ${group===id?"selected":""}>${t("group."+id)}</option>`).join("")}</select></label>
        ${pauses.length?`<label>${t("choose")} <select data-collection-choice>${pauses.map(r=>`<option value="${r.id}" ${r.id===selected?"selected":""}>${tr("rewards."+r.id+".title")}</option>`).join("")}</select></label>`:`<p>${t("noPauses")}</p>`}
      </div>
      <div class="reward-play-actions">
        ${button("openPause","data-collection-pause",!pauses.length)}
        ${button("pickPause","data-collection-surprise",!pauses.length)}
      </div>
    </section>`;
}

export function bindCollection(panel,{read,save,open,preview,level,rewards,today}){
  let trial=normalizeCollection(),group="all",result="",won="",selected="";
  const options=()=>({preview,level,rewards,today:today(),group,result,won,selected});
  function draw(focus){
    panel.innerHTML=collectionBody(preview?trial:read(),options());
    if(focus){
      const target=panel.querySelector(focus);
      if(target&&!target.disabled)target.focus();
      else panel.focus({preventScroll:true});
    }
  }
  function change(state,focus){
    if(preview)trial=state;
    else save(state);
    draw(focus);
  }
  panel.addEventListener("change",event=>{
    if(event.target.matches("[data-collection-choice]"))selected=event.target.value;
    if(event.target.matches("[data-collection-group]")){group=event.target.value;selected="";won="";draw("[data-collection-group]");}
  });
  panel.addEventListener("click",event=>{
    const b=event.target.closest("button");if(!b)return;
    const state=normalizeCollection(preview?trial:read());
    const selectedPause=panel.querySelector("[data-collection-choice]")?.value;
    if(b.matches("[data-collection-spin]")){
      const spin=spinCollection(state,today(),{preview});if(!spin)return;
      won=spin.item.id;result=t("won",pickName(spin.item));
      change(spin.collection,"[data-collection-spin]");
    }else if(b.matches("[data-companion-toggle]")){
      state.companion=!state.companion;won="";change(state,"[data-companion-toggle]");
    }else if(b.dataset.decoration){
      if(!preview&&!state.owned.includes(b.dataset.decoration))return;
      if(preview&&!state.owned.includes(b.dataset.decoration))state.owned.push(b.dataset.decoration);
      state.decoration=state.decoration===b.dataset.decoration?"":b.dataset.decoration;
      won="";change(state,`[data-decoration="${b.dataset.decoration}"]`);
    }else if(b.matches("[data-collection-pause],[data-collection-surprise]")){
      const pauses=collectionPauses(rewards,level,preview,group);
      const reward=b.matches("[data-collection-surprise]")?pauses[Math.floor(Math.random()*pauses.length)]:
        pauses.find(r=>r.id===selectedPause);
      if(reward){selected=reward.id;panel.querySelector("[data-collection-choice]").value=reward.id;open(reward.id);}
    }
  });
  if(preview)draw();
}
