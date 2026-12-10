import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProjectText } from '../src/app/projet-ia-validation.js';
const document = identity => JSON.stringify({format:'pas-a-pas.projet', version:1, identite:identity});
test('accepte une identité seule et un projet structuré', () => {
  assert.equal(validateProjectText(document({nom:'Autrice'})).identite.nom, 'Autrice');
  assert.doesNotThrow(() => validateProjectText(document({nom:'Autrice',piliers:[{nom:'Écriture',objectifs:[{nom:'Nouvelle',etapes:[{nom:'Fin',petitsPas:[{nom:'Trois idées',planification:{date:'2026-12-12',creneau:'matin'}}]}]}]}],habitudes:[{nom:'Écrire',foisParSemaine:2}]})));
});
test('refuse données hors contrat et dates invalides', () => {
  for (const identity of [{nom:' '},{nom:'A',xp:10},{nom:'A',habitudes:[{nom:'B',foisParSemaine:8}]},{nom:'A',piliers:[{nom:'P',objectifs:[{nom:'O',etapes:[{nom:'E',petitsPas:[{nom:'A',planification:{date:'2026-02-30',creneau:'matin'}}]}]}]}]}]) assert.throws(() => validateProjectText(document(identity)));
});
test('refuse les clés JSON répétées même échappées', () => {
  assert.throws(() => validateProjectText('{"format":"pas-a-pas.projet","version":1,"identite":{"nom":"A","nom":"B"}}'), /répétée/);
  assert.throws(() => validateProjectText('{"format":"pas-a-pas.projet","version":1,"identite":{"nom":"A","n\\u006fm":"B"}}'), /répétée/);
});
