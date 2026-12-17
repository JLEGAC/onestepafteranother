import { tr } from '../i18n.js';
import { newId, getCurrentWeek } from '../data.js';
import { activeAction, links, stepDone, editError, blockers } from '../identity.js';
import { addXP, pointsForAction } from '../gamification.js';
import { canPlaceInTimeSlot } from '../planning.js';

const keyFor=kind=>kind==='action'?'dependsOnActionId':'dependsOnStepId';
const all=(root,sel)=>[...root.querySelectorAll(sel)];
const titleOf=row=>row.querySelector('[data-title]').value.trim();
const rows=form=>all(form,'.project-row');
function dependencyPicker(node,items,chosen){
  node.replaceChildren();
  const summary=document.createElement('summary');
  node.append(summary);
  function refresh(){
    const names=all(node,'input:checked').map(i=>i.parentElement.textContent);
    summary.textContent=tr('identity_views.a_faire_apres')+(names.length?' · '+names.join(', '):'');
  }
  for(const item of items){
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.value=item.id;box.checked=chosen.includes(item.id);
    box.onchange=refresh;
    label.append(box,' '+item.title);node.append(label);
  }
  node.hidden=!items.length;refresh();
}
export function readDeps(node,kind){
  const ids=all(node,'input:checked').map(i=>i.value);
  const key=keyFor(kind);
  return {[key]:ids[0]||'',[key+'s']:ids};
}
export function bindEditor(ctx){
  const form=ctx.modalRoot.querySelector('#step-form,#goal-form,#action-form');
  if(!form)return;
  const state=ctx.state, goal=form.getAttribute('id')==='goal-form', action=form.getAttribute('id')==='action-form';
  const id=form.elements.id.value,kind=action?'action':'step';
  const obj=state[goal?'goals':kind+'s'].find(x=>x.id===id);
  const stoneId=form.elements.stoneId.value;
  const source=k=>k==='action'?state.actions.filter(activeAction):state.steps.filter(x=>x.stoneId===stoneId);
  const panel=(name,first,last,opened=false)=>{
    const el=document.createElement('details');
    el.innerHTML='<summary>'+tr(name)+'</summary>';el.open=opened;
    first.before(el);
    while(el.nextElementSibling){
      const child=el.nextElementSibling;el.append(child);if(child===last)break;
    }
    return el;
  };
  if(!goal){
    const select=form.elements[keyFor(kind)],label=select.closest('label');
    const picker=document.createElement('details');picker.dataset.deps='';
    label.nextElementSibling.remove();label.replaceWith(picker);
    dependencyPicker(picker,source(kind).filter(x=>x.id!==id),links(obj||{},keyFor(kind)));
    const link=action?form.elements.stoneId:form.elements.pillarId;
    const end=action?form.elements.stepId.closest('label').nextElementSibling:picker.previousElementSibling;
    const group=panel('tree.links',link.closest('label'),end,action?!stoneId:!obj?.goalId);
    const refresh=()=>{
      const values=all(group,'select:not(:disabled)').filter(x=>x.value).map(x=>x.selectedOptions[0]?.textContent);
      group.firstChild.textContent=[tr('tree.links'),...values].join(' · ');
    };
    group.addEventListener('change',()=>queueMicrotask(refresh));queueMicrotask(refresh);
    if(action){
      const d=form.elements.plannedDate;
      const plan=panel('tree.plan',form.querySelector('[name=inWeek]').closest('fieldset'),form.querySelector('[name=slot]').closest('fieldset'));
      const update=()=>plan.firstChild.textContent=[tr('tree.plan'),d.value,form.querySelector('[name=slot]:checked')?.nextElementSibling?.querySelector('small')?.textContent].filter((v,i)=>v&&(!i||form.elements.inWeek.value==='yes')).join(' · ');
      plan.onchange=e=>{if(e.target===d&&d.value)form.elements.inWeek.value='yes';update();};update();
      const cue=form.elements.cue.closest('label');panel('tree.more',cue,cue);
      form.append(plan,group);
      return;
    }
    const symbol=form.querySelector('[data-symbol-open]')?.closest('[data-symbol-picker]');
    if(symbol)panel('tree.icon',symbol,symbol);
    form.append(group);
  }
  const list=document.createElement('section');form.append(list);
  const fields=(k)=>k==='step'?
    `<label>${tr('identity_views.precision')}<textarea data-notes maxlength="500" rows="2"></textarea></label>`:
    `<label>${tr('views.critere_de_reussite')}<textarea data-notes rows="2"></textarea></label>
    <label>${tr('views.taille_d_effort')}<select data-effort>${['S','M','L','XL','XXL'].map(x=>'<option>'+x+'</option>').join('')}</select></label>
    <details><summary>${tr('tree.plan')}</summary><input type="date" aria-label="${tr('views.jour')}" min="${getCurrentWeek(state).start}" max="${getCurrentWeek(state).end}">
    <select aria-label="${tr('views.moment')}" data-slot><option value="">${tr('views.toute_la_journee')}</option>${['morning','noon','afternoon','evening'].map(k=>'<option value="'+k+'">'+tr('tree.'+k)+'</option>').join('')}</select></details>`;
  function update(){
    for(const row of rows(form)){
      const k=row.dataset.kind,node=row.querySelector('[data-row-deps]');
      const others=rows(form).filter(r=>r!==row&&r.dataset.kind===k&&titleOf(r)).map(r=>({id:r.dataset.id,title:titleOf(r)}));
      dependencyPicker(node,[...source(k).filter(x=>x.id!==id),...others],readDeps(node,k)[keyFor(k)+'s']);
    }
  }
  function add(k){
    form.querySelector('[data-confirm]')?.remove();
    const row=document.createElement('fieldset');
    row.className='project-row';row.dataset.kind=k;row.dataset.id=newId(k);
    row.innerHTML=`<legend>${tr(k==='step'?'discovery.etape':'views.intitule_concret')}</legend>
      <div><input data-title required maxlength="120" aria-label="${tr(k==='step'?'identity_views.resultat_a_atteindre':'views.intitule_concret')}"><button class="tree-edit" type="button" aria-label="${tr('tree.remove')}">×</button></div>
      <details data-row-deps></details>${fields(k)}`;
    list.append(row);
    row.querySelector('button').onclick=()=>{form.querySelector('[data-confirm]')?.remove();row.remove();update();};
    const input=row.querySelector('[data-title]');
    if(k==='action'){
      const d=row.querySelector('[type=date]'),slot=row.querySelector('[data-slot]');
      const refresh=()=>d.closest('details').querySelector('summary').textContent=[tr('tree.plan'),d.value,slot.value&&slot.selectedOptions[0].textContent].filter(Boolean).join(' · ');
      d.onchange=slot.onchange=refresh;
    }
    input.oninput=update;
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(titleOf(row))add(k);}};
    update();input.focus();
  }
  for(const k of goal?['step']:['action','step']){
    if(!goal&&k==='step'&&obj?.parentStepId)continue;
    const b=document.createElement('button');b.type='button';b.className='button button-outline';
    b.dataset.addRow=k;b.textContent=tr(k==='action'?'board.addActionShort':goal?'board.addStepShort':'identity_views.ajouter_une_sous_etape');
    b.onclick=()=>add(k);form.append(b);
  }
  if(!obj)return;
  const roots=state.steps.filter(s=>goal?s.goalId===id&&!s.parentStepId:s.id===id);
  const done=roots.length?roots.every(s=>stepDone(state,s.id)):!!obj.completedAt;
  if(!done){
    const label=document.createElement('label');
    label.innerHTML=`<input type="checkbox" name="finish"> ${tr('identity_views.ce_resultat_est_deja_atteint')}`;
    form.append(label);
  }else if(obj.completedAt){
    const label=document.createElement('label');
    label.innerHTML=`<input type="checkbox" name="reopen"> ${tr('identity_views.rouvrir_cette_etape')}`;
    form.append(label);
  }
  if(!goal){
    const remove=ctx.modalRoot.querySelector('[data-action="delete-step"]');
    const advanced=document.createElement('details');
    advanced.innerHTML='<summary>'+tr('tree.more')+'</summary>';
    if(!obj.parentStepId&&!done){
      const focus=document.createElement('button');focus.type='button';focus.className='button button-outline';
      focus.textContent=tr('identity_views.mettre_en_avant');
      focus.onclick=()=>{ctx.closeModal();ctx.handleAction('focus-step',{id});};advanced.append(focus);
    }
    if(remove){remove.type='button';advanced.append(remove);}
    form.append(advanced);
  }
}

export function finishBranch(state,record,isGoal,mode){
  const ids=new Set(state.steps.filter(s=>isGoal?s.goalId===record.id:s.id===record.id).map(s=>s.id));
  for(const s of state.steps)if(ids.has(s.parentStepId))ids.add(s.id);
  const actions=state.actions.filter(a=>ids.has(a.stepId)&&activeAction(a)&&a.status!=='done');
  const inside=new Set(actions.map(x=>x.id));
  const pending=state.steps.filter(s=>ids.has(s.id)&&!stepDone(state,s.id));
  for(const item of [...pending.map(s=>({stepId:s.id})),...actions]){
    const outside=blockers(state,item).filter(p=>!(p.kind==='step'?ids:inside).has(p.id));
    if(outside.length)throw Error(tr('app.termine_d_abord_1',outside.map(x=>x.title).join(', ')));
  }
  if(!mode&&(actions.length||pending.some(x=>x.id!==record.id)))return {actions:actions.length,steps:pending.length};
  const now=new Date().toISOString();
  for(const a of actions){
    if(mode==='2'){
      a.status='abandoned';a.closedAt=now;
    }else{
      a.status='done';a.completedAt=now;addXP(state,pointsForAction(a),'action',a.id);
    }
  }
  for(const s of pending)s.completedAt=now;
  record.completedAt=now;
  return true;
}
export async function saveBranch(ctx,form,next,record,isGoal,stoneId){
  next=structuredClone(next);
  const obj=next[isGoal?'goals':'steps'].find(x=>x.id===record.id);
  if(!isGoal)Object.assign(obj,readDeps(form.querySelector('[data-deps]'),'step'));
  try{
    for(const row of rows(form)){
      const k=row.dataset.kind,title=titleOf(row);
      if(!title)throw Error(tr('board.result'));
      const item={id:row.dataset.id,title,stoneId,...readDeps(row.querySelector('[data-row-deps]'),k)};
      const notes=row.querySelector('textarea').value.trim();
      if(k==='step'){
        next.steps.push({...item,description:notes,pillarId:obj.pillarId,goalId:isGoal?obj.id:obj.goalId,parentStepId:isGoal?'':obj.id});
      }else{
        const plannedDate=row.querySelector('[type=date]').value,slot=row.querySelector('[data-slot]').value;
        const a={...item,stepId:obj.id,criteria:notes,effort:row.querySelector('[data-effort]').value,plannedDate,slot,status:plannedDate?'weekly':'reserve',weekId:plannedDate?getCurrentWeek(next).id:''};
        if(slot&&!plannedDate)throw Error(tr('app.choisis_un_jour_pour_placer_ce_focus_dans_ta_journee'));
        if(!canPlaceInTimeSlot(next.actions,a))throw Error(tr('app.ce_creneau_contient_deja_une_action_de_taille_superieur'));
        next.actions.push(a);
      }
    }
    if(form.elements.reopen?.checked)delete obj.completedAt;
    const error=editError(ctx.state,next);
    if(error)throw Error(error);
    if(form.elements.finish?.checked){
      const decision=finishBranch(next,obj,isGoal,form.dataset.completion);
      if(decision!==true){
        const panel=document.createElement('section');
        panel.className='project-row';panel.dataset.confirm='';
        const text=document.createElement('p');
        text.textContent=tr('tree.confirm',decision.actions,decision.steps);
        panel.append(text);
        const clear=()=>{panel.remove();delete form.dataset.completion;};
        for(const [code,label] of [['1','tree.finish'],['2','tree.discard'],['','tree.cancel']]){
          if(!decision.actions&&code==='2')continue;
          const b=document.createElement('button');b.type='button';b.className='button button-outline';
          b.textContent=tr(label);b.onclick=()=>{
            clear();
            if(!code){form.elements.finish.checked=false;return;}
            form.dataset.completion=code;form.requestSubmit();delete form.dataset.completion;
          };panel.append(b);
        }
        form.querySelector('[data-confirm]')?.remove();
        form.append(panel);panel.scrollIntoView({block:'nearest'});panel.querySelector('button').focus();
        form.addEventListener('input',clear,{once:true});
        return;
      }
      const issue=editError(ctx.state,next);if(issue)throw Error(issue);
    }
    if(form.dataset.saving)return;
    form.dataset.saving='1';
    ctx.state=next;
    if(!form.elements.id.value||rows(form).length)ctx.disclosures.set(obj.id,true);
    if(!isGoal){ctx.disclosures.set(obj.goalId,true);if(obj.parentStepId)ctx.disclosures.set(obj.parentStepId,true);}
    await ctx.persist({milestoneFamily:'actions'});
    ctx.closeModal();ctx.render();ctx.toast(tr('tree.saved'));
  }catch(e){delete form.dataset.saving;ctx.formError(e.message);}
}
