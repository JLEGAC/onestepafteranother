import { getCurrentWeek, newId, todayISO } from '../data.js';
import { canPlaceInTimeSlot } from '../planning.js';

const slots = {journee:'', matin:'morning', midi:'noon', apresMidi:'afternoon', soir:'evening'};

// Travaille uniquement sur une copie ; l'appelant confirme puis sauvegarde cette copie.
export function prepareProject(state, project, { outsideWeekToReserve = false } = {}) {
  const next = structuredClone(state), week = getCurrentWeek(next), original = project.identite;
  const stoneId = newId('stone');
  const stone = {id:stoneId, title:original.nom.trim(), description:original.description?.trim() || '', icon:original.icone?.trim() || '🎯', importedProject:true};
  next.stones.unshift(stone);
  for (const habit of original.habitudes || []) next.habits.unshift({
    id:newId('habit'), title:habit.nom.trim(), description:habit.declencheur?.trim() || '', emoji:habit.icone?.trim() || '🌱',
    linkedStoneId:stoneId, weeklyTarget:habit.foisParSemaine, active:true,
    createdAt:new Date().toISOString(), createdAtDate:todayISO(), archivedAt:'', importedProject:true
  });
  const outside = [];
  for (const sourcePillar of original.piliers || []) {
    const pillarId = newId('pillar');
    next.pillars.push({id:pillarId, stoneId, title:sourcePillar.nom.trim(), description:sourcePillar.description?.trim() || '', icon:sourcePillar.icone?.trim() || '🎯'});
    for (const sourceGoal of sourcePillar.objectifs || []) {
      const goalId = newId('goal');
      next.goals.push({id:goalId,pillarId,title:sourceGoal.nom.trim()});
      for (const sourceStep of sourceGoal.etapes || []) {
        const stepId = newId('step');
        next.steps.push({id:stepId,stoneId,pillarId,goalId,title:sourceStep.nom.trim(),description:sourceStep.description?.trim() || '',icon:sourceStep.icone?.trim() || '🎯',parentStepId:'',dependsOnStepId:''});
        for (const sourceAction of sourceStep.petitsPas || []) {
          const requested = sourceAction.planification;
          const isOutside = requested && (requested.date < week.start || requested.date > week.end);
          if (isOutside) outside.push({title:sourceAction.nom,date:requested.date});
          const scheduled = requested && !isOutside;
          const action = {id:newId('action'),stoneId,stepId,title:sourceAction.nom.trim(),criteria:sourceAction.critereReussite?.trim() || '',effort:'S',dependsOnActionId:'',status:scheduled?'weekly':'reserve',weekId:scheduled?week.id:'',plannedDate:scheduled?requested.date:'',slot:scheduled?slots[requested.creneau]:'',importedProject:true};
          if (scheduled && !canPlaceInTimeSlot(next.actions,action)) throw Error('Créneau indisponible pour « '+action.title+' ».');
          next.actions.unshift(action);
        }
      }
    }
  }
  if (outside.length && !outsideWeekToReserve) return {outside,stoneId};
  return {state:next,stoneId,outside};
}
