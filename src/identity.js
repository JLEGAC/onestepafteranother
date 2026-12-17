import { tr } from "./i18n.js";
// Identity structure and dependency rules, shared by every UI entry point.
export const activeAction = a => !['abandoned', 'split'].includes(a.status);
export const identityTitle = state => state.stones.length > 1 ? tr("identity.mes_identites") : tr("identity.mon_identite");
export function migrateIdentities(state) {
  state.pillars = Array.isArray(state.pillars) ? state.pillars : [];
  state.stones = state.stones.map(s => ({...s, description: s.description ?? s.success ?? ''}));
  state.steps = state.steps.map(s => {
    if (state.pillars.some(p => p.id === s.pillarId && p.stoneId === s.stoneId)) return s;
    const id = `organiser:${s.stoneId}`;
    if (!state.pillars.some(p => p.id === id)) state.pillars.push({id, stoneId:s.stoneId,title:tr("identity.a_organiser"),description:tr("identity.tes_etapes_existantes_sont_conservees_ici_renomme_ce_pi")});
    return {...s, pillarId:id, parentStepId:s.parentStepId || ''};
  });
  for (const day of Object.values(state.daily)) if (Array.isArray(day?.wins)) day.wins = day.wins.map(win => {
    if (win?.relatedType !== 'action') return win;
    const action = state.actions.find(a => a.id === win.relatedId);
    const candidate = action?.stoneId || state.steps.find(s => s.id === action?.stepId)?.stoneId;
    const id = state.stones.some(s=>s.id===candidate) ? candidate : '';
    return {...win, legacyActionId:win.relatedId, relatedType:id ? 'stone' : '', relatedId:id || ''};
  });
  return state;
}
export function stepActions(state, id) {
  const ids = new Set([id, ...state.steps.filter(s => s.parentStepId === id).map(s => s.id)]);
  return state.actions.filter(a => ids.has(a.stepId) && activeAction(a));
}
export function stepDone(state, id, visited = new Set()) {
  if (visited.has(id)) return false;
  visited = new Set([...visited, id]);
  const step = state.steps.find(s => s.id === id);
  if (!step) return false;
  for (const p of prerequisites(state,{stepId:id})) if (p.kind==='step' && !stepDone(state,p.id,visited)) return false;
  const actions = state.actions.filter(a => a.stepId === id && activeAction(a));
  const children = state.steps.filter(s => s.parentStepId === id);
  if (!actions.length && !children.length) return Boolean(step.completedAt);
  return actions.every(a => a.status === 'done') && children.every(s => stepDone(state,s.id,visited));
}
export function links(item,key){
  return [...new Set([item[key],...(item[key+'s']||[])].filter(Boolean))];
}
export function prerequisites(state, action) {
  const result = [];
  for(const id of links(action,'dependsOnActionId'))result.push({kind:'action',id});
  let step = state.steps.find(s => s.id === action.stepId);
  const visited = new Set();
  while (step && !visited.has(step.id)) {
    visited.add(step.id);
    for(const id of links(step,'dependsOnStepId'))result.push({kind:'step',id});
    step = state.steps.find(s => s.id === step.parentStepId);
  }
  return result;
}
export function blockers(state, action) {
  return prerequisites(state,action).filter(p => p.kind === 'step' ? !stepDone(state,p.id) : state.actions.find(a=>a.id===p.id)?.status !== 'done')
    .map(p=>({...p,title:(p.kind==='step' ? state.steps : state.actions).find(x=>x.id===p.id)?.title || tr("identity.element_prealable_introuvable")}));
}
export function dependencyError(state) {
  const graph = new Map();
  for (const s of state.steps) {
    const parent = state.steps.find(x=>x.id===s.parentStepId);
    if (s.parentStepId && (!parent || parent.parentStepId || parent.id === s.id || parent.pillarId !== s.pillarId)) return tr("identity.une_sous_etape_doit_appartenir_a_une_etape_du_meme_pili");
    const deps=links(s,'dependsOnStepId');if(deps.some(id=>!state.steps.some(x=>x.id===id))) return tr("identity.choisis_une_etape_prealable_existante");
    graph.set('s:'+s.id, [...deps.map(id=>'s:'+id), ...state.steps.filter(x=>x.parentStepId===s.id).map(x=>'s:'+x.id), ...state.actions.filter(a=>a.stepId===s.id && activeAction(a)).map(a=>'a:'+a.id)].filter(Boolean));
  }
  for (const a of state.actions) {
    if (!a.closedAt && links(a,'dependsOnActionId').some(id=>!state.actions.some(x=>x.id===id && activeAction(x)))) return tr("identity.l_action_prealable_doit_exister_et_ne_pas_etre_abandonn");
    graph.set('a:'+a.id, prerequisites(state,a).map(p=>(p.kind==='step'?'s:':'a:')+p.id));
  }
  const visiting=new Set(), done=new Set();
  function cycle(id) { if(visiting.has(id))return true; if(done.has(id))return false; visiting.add(id); for(const next of graph.get(id)||[])if(cycle(next))return true; visiting.delete(id);done.add(id);return false; }
  return [...graph.keys()].some(cycle) ? tr("identity.cette_dependance_creerait_une_boucle_chaque_element_doi") : '';
}
const slotRank = {'':0,morning:1,noon:2,afternoon:3,evening:4};
export function scheduleIssue(state, action, seen = new Set()) {
  if (seen.has(action.id)) return {message:tr("identity.dependance_circulaire")};
  seen=new Set([...seen,action.id]);
  for (const p of blockers(state,action)) {
    let needed;
    if(p.kind==='action') needed=[state.actions.find(a=>a.id===p.id)];
    else {
      needed=stepActions(state,p.id).filter(a=>a.status!=='done');
      const step=state.steps.find(s=>s.id===p.id);
      const empty=[step,...state.steps.filter(s=>s.parentStepId===p.id)].filter(Boolean).find(s=>!stepActions(state,s.id).length && !stepDone(state,s.id));
      if(empty || !needed.length) return {message:`${tr("identity.termine_d_abord_l_etape_1_ou_ajoute_ses_actions", p.title)}`};
    }
    for(const previous of needed) {
      if(!previous || !activeAction(previous)) return {message:`${tr("identity.le_prealable_1_n_est_plus_disponible", p.title)}`};
      if(previous.status==='done')continue;
      if(previous.weekId!==action.weekId || previous.status!=='weekly' || !previous.plannedDate) return {message:`${tr("identity.planifie_d_abord_1_dans_cette_semaine", previous.title)}`, prerequisiteId:previous.id};
      const nested=scheduleIssue(state,previous,seen); if(nested)return nested;
      if(!action.plannedDate || previous.plannedDate>action.plannedDate || (previous.plannedDate===action.plannedDate && (slotRank[previous.slot||'']>slotRank[action.slot||'']))) return {message:`${tr("identity.place_1_apres_2_le_meme_bloc_est_possible_l_ordre_sera", action.title, previous.title)}`, prerequisiteId:previous.id};
    }
  }
  return null;
}
// Validate the edit as a whole, including actions that depend on the edited record.
export function editError(before, after) {
  const error=dependencyError(after); if(error)return error;
  for(const a of after.actions.filter(a=>a.status==='done')) {
    const old=before.actions.find(x=>x.id===a.id);
    if(blockers(after,a).length && (!old || !blockers(before,old).length))return `${tr("identity.1_est_deja_terminee_termine_d_abord_les_nouveaux_preala", a.title)}`;
  }
  for(const a of after.actions.filter(a=>a.status==='weekly')) {
    const issue=scheduleIssue(after,a); if(!issue)continue;
    const old=before.actions.find(x=>x.id===a.id);
    if(!old || old.status!=='weekly' || JSON.stringify(issue)!==JSON.stringify(scheduleIssue(before,old)))return issue.message;
  }
  return '';
}
export function orderedActions(state, actions) {
  const output=[], visited=new Set();
  function visit(a) { if(visited.has(a.id))return;visited.add(a.id);for(const p of prerequisites(state,a)){const ids=p.kind==='action'?[p.id]:stepActions(state,p.id).map(x=>x.id); for(const id of ids){const previous=actions.find(x=>x.id===id);if(previous)visit(previous);}}output.push(a); }
  actions.forEach(visit);return output;
}
