import { validateProjectText } from './projet-ia-validation.js';
import { prepareProject } from './projet-ia-conversion.js';
import { saveState } from '../data.js';
import { backupRecord, scope } from '../local-store.js';
import { dropboxConnected, dropboxMode, safetyCopy } from '../cloud/dropbox.js';
import { modal } from '../views.js';
import { tr } from '../i18n.js';

export function createProjectAIController(context) {
  const {escapeHTML:esc, showModal, closeModal, navigate, flushAll, toast} = context;
  let inputText = '', project, before, prepared, busy = false;
  function show(body, footer='') { showModal(modal(tr('projectAI.title'),body,footer)); return context.modalRoot; }
  function home() {
    const root=show('<p>Prépare une nouvelle identité avec l’IA de ton choix, puis importe ton projet ici.</p><p><button class="button button-outline" data-ai="guide">Partager les instructions</button> <button class="button button-primary" data-ai="import">Importer un projet</button></p><p class="form-hint">L’import ajoute une identité et conserve tes données existantes.</p>');
    root.querySelector('[data-ai=guide]').onclick=shareGuide;
    root.querySelector('[data-ai=import]').onclick=edit;
  }
  async function shareGuide() {
    try {
      const url = new URL(import.meta.url.includes('/releases/') ? '../docs/ia/preparer-un-projet.md' : '../../docs/ia/preparer-un-projet.md', import.meta.url);
      const response=await fetch(url); if(!response.ok) throw Error('Instructions indisponibles.');
      const text=await response.text();
      const root=show('<p>Partage le fichier avec ton IA ou télécharge-le pour le joindre dans sa conversation.</p><button class="button button-primary" data-guide-share>Partager le fichier</button> <button class="button button-outline" data-guide-download>Télécharger le fichier</button> <button class="button button-outline" data-guide-copy>Copier les instructions</button><p data-guide-result role="status"></p>');
      const file=new File([text],'preparer-un-projet.md',{type:'text/markdown'});
      const result=root.querySelector('[data-guide-result]');
      root.querySelector('[data-guide-share]').onclick=async()=>{
        if(!navigator.share || !navigator.canShare?.({files:[file]})){result.textContent='Le partage de fichier n’est pas disponible. Télécharge le fichier pour le joindre à ton IA.';return;}
        try{await navigator.share({files:[file],title:'Préparer un projet'});}catch(e){if(e.name!=='AbortError')result.textContent='Le partage a échoué. Tu peux télécharger le fichier.';}
      };
      root.querySelector('[data-guide-download]').onclick=()=>{
        const objectURL=URL.createObjectURL(file),a=document.createElement('a');a.href=objectURL;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(objectURL),1000);
      };
      root.querySelector('[data-guide-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(text);result.textContent='Instructions copiées.';}catch{const area=document.createElement('textarea');area.value=text;root.querySelector('.modal-body').append(area);area.focus();area.select();result.textContent='Sélectionne et copie les instructions.';}};
    } catch(e) {alert(e.message);}
  }
  function edit(message='') {
    const root=show('<p>Choisis le fichier produit par ton IA ou colle son contenu.</p><input type="file" accept=".json,application/json" data-ai-file><label>Texte JSON<textarea data-ai-text rows="10" style="width:100%"></textarea></label><div role="alert" data-ai-error></div><button class="button button-outline" data-ai-copy hidden>Copier le diagnostic</button><button class="button button-primary" data-ai-check>Vérifier</button>');
    const area=root.querySelector('[data-ai-text]'), error=root.querySelector('[data-ai-error]'),copy=root.querySelector('[data-ai-copy]');
    area.value=inputText;
    function report(msg) {error.textContent=msg;copy.hidden=false;copy.onclick=async()=>{try{await navigator.clipboard.writeText(msg);toast('Diagnostic copié','📋');}catch{alert(msg);}};}
    if(message)report(message);
    root.querySelector('[data-ai-file]').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>256*1024)return report('Le fichier dépasse 256 Kio.');try{area.value=await f.text();}catch{report('Impossible de lire ce fichier.');}};
    root.querySelector('[data-ai-check]').onclick=()=>{inputText=area.value;try{project=validateProjectText(inputText);preview();}catch(e){report(e.message);}};
  }
  function preview() {
    before=structuredClone(context.state);
    try {prepared=prepareProject(before,project,{outsideWeekToReserve:true});}
    catch(e){return edit(e.message);}
    const identity=project.identite, duplicate=before.stones.some(x=>x.title.trim().toLocaleLowerCase()===identity.nom.trim().toLocaleLowerCase());
    const renderStep=s=>'<li>'+esc(s.icone || '')+' '+esc(s.nom)+(s.description?' — '+esc(s.description):'')+'<ul>'+ (s.petitsPas||[]).map(a=>'<li>'+esc(a.nom)+(a.critereReussite?' — '+esc(a.critereReussite):'')+(a.planification?' · '+esc(a.planification.date)+' / '+esc(a.planification.creneau):' · réserve')+'</li>').join('')+'</ul></li>';
    const html='<p>Vérifie tout ce qui sera ajouté :</p><h3>'+esc(identity.icone || '')+' '+esc(identity.nom)+'</h3><p>'+esc(identity.description||'')+'</p>'+
      (duplicate?'<p>Une identité porte déjà ce nom. Une nouvelle identité distincte sera créée.</p>':'')+
      '<ul>'+(identity.piliers||[]).map(p=>'<li>'+esc(p.icone || '')+' '+esc(p.nom)+(p.description?' — '+esc(p.description):'')+'<ul>'+(p.objectifs||[]).map(g=>'<li>'+esc(g.nom)+'<ul>'+(g.etapes||[]).map(renderStep).join('')+'</ul></li>').join('')+'</ul></li>').join('')+'</ul>'+
      '<h3>Habitudes</h3><ul>'+(identity.habitudes||[]).map(h=>'<li>'+esc(h.icone || '')+' '+esc(h.nom)+' · '+h.foisParSemaine+'/semaine '+esc(h.declencheur||'')+'</li>').join('')+'</ul>'+
      (prepared.outside.length?'<p>Ces dates sont hors de la semaine en cours : les actions seront mises en réserve si tu confirmes.</p><ul>'+prepared.outside.map(a=>'<li>'+esc(a.title)+' · '+esc(a.date)+'</li>').join('')+'</ul>':'');
    const root=show(html,'<button class="button button-outline" data-ai-back>Modifier</button><button class="button button-primary" data-ai-confirm>Tout ajouter</button>');
    root.querySelector('[data-ai-back]').onclick=()=>edit();
    root.querySelector('[data-ai-confirm]').onclick=commit;
  }
  async function commit() {
    if(busy||!project)return;busy=true;
    try {
      await flushAll();
      if(JSON.stringify(before)!==JSON.stringify(context.state))throw Error('Tes données ont changé. Vérifie à nouveau le projet.');
      const again=prepareProject(before,project,{outsideWeekToReserve:true});
      if(JSON.stringify(again.outside)!==JSON.stringify(prepared.outside))throw Error('La semaine a changé. Vérifie à nouveau le projet.');
      await backupRecord(scope(),before);
      if(dropboxMode()){if(!dropboxConnected())throw Error('Reconnecte Dropbox pour créer la copie de sécurité.');await safetyCopy(before);}
      if(JSON.stringify(before)!==JSON.stringify(context.state))throw Error('Tes données ont changé. Vérifie à nouveau le projet.');
      await saveState(again.state);
      context.state=again.state; project=null;inputText='';closeModal();navigate('identity/'+encodeURIComponent(again.stoneId));toast('Ton projet a été ajouté.','🌱');
    }catch(e){alert(e.message);}
    finally{busy=false;}
  }
  return {openProjectAI:home};
}
