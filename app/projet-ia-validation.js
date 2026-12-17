// Validation du contrat public « pas-a-pas.projet », version 1.
// Ce module ne modifie jamais les données de l'application.
const definitions = {
  racine: { required: ['format', 'version', 'identite'], fields: { format: 'format', version: 'version', identite: 'identite' } },
  identite: { required: ['nom'], fields: { nom: 120, description: 600, icone: 8, piliers: ['pilier', 12], habitudes: ['habitude', 32] } },
  pilier: { required: ['nom'], fields: { nom: 100, description: 400, icone: 8, objectifs: ['objectif', 32] } },
  objectif: { required: ['nom'], fields: { nom: 120, etapes: ['etape', 32] } },
  etape: { required: ['nom'], fields: { nom: 120, description: 500, icone: 8, petitsPas: ['petitPas', 32] } },
  petitPas: { required: ['nom'], fields: { nom: 120, critereReussite: 500, planification: 'planification' } },
  planification: { required: ['date', 'creneau'], fields: { date: 'date', creneau: 'creneau' } },
  habitude: { required: ['nom', 'foisParSemaine'], fields: { nom: 70, foisParSemaine: 'frequence', declencheur: 100, icone: 8 } }
};

// JSON.parse accepte silencieusement les clés répétées. Les détecter sans modifier le contenu.
export function rejectDuplicateKeys(text) {
  let i=0;
  const ws=()=>{while (/\s/.test(text[i]||'') && i<text.length) i++;};
  function string() {
    const start=i++;
    while(i<text.length) {if(text[i]==='\\'){i+=2;continue;} if(text[i++]==='"') return JSON.parse(text.slice(start,i));}
    throw Error('Chaîne JSON incomplète.');
  }
  function value(depth) {
    if(depth>32)throw Error('Document trop imbriqué.');
    ws(); const c=text[i];
    if(c==='{') {
      i++;ws();const keys=new Set();
      if(text[i]==='}'){i++;return;}
      while(i<text.length){
        ws();if(text[i]!=='"')throw Error('Clé JSON attendue.');
        const key=string();if(keys.has(key))throw Error('Clé répétée : '+key+'.');keys.add(key);
        ws();if(text[i++]!==':')throw Error('Deux-points attendu.');
        value(depth+1);ws();const separator=text[i++];if(separator==='}')return;if(separator!==',')throw Error('Virgule attendue.');
      }
      throw Error('Objet JSON incomplet.');
    }
    if(c==='[') {
      i++;ws();if(text[i]===']'){i++;return;}
      while(i<text.length){value(depth+1);ws();const separator=text[i++];if(separator===']')return;if(separator!==',')throw Error('Virgule attendue.');}
      throw Error('Liste JSON incomplète.');
    }
    if(c==='"'){string();return;}
    const match=text.slice(i).match(/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
    if(!match)throw Error('Valeur JSON incorrecte.');i+=match[0].length;
  }
  value(0);ws();if(i!==text.length)throw Error('Texte après le document JSON.');
}

export function validateProjectText(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > 256 * 1024) throw Error('Le projet dépasse la limite de 256 Kio.');
  let data;
  try { rejectDuplicateKeys(text); data = JSON.parse(text); } catch (error) { throw Error('JSON illisible : ' + error.message); }
  let count = 0;
  function visit(value, type, path) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(path + ' : objet attendu.');
    if (!['racine', 'planification'].includes(type) && ++count > 500) throw Error('Le projet dépasse 500 éléments.');
    const spec = definitions[type];
    for (const key of Object.keys(value)) if (!Object.hasOwn(spec.fields, key)) throw Error(path + '.' + key + ' : champ non autorisé.');
    for (const key of spec.required) if (!Object.hasOwn(value, key)) throw Error(path + '.' + key + ' : champ obligatoire.');
    for (const [key, val] of Object.entries(value)) {
      const rule = spec.fields[key], at = path + '.' + key;
      if (typeof rule === 'number') {
        if (typeof val !== 'string' || !val.trim() || Array.from(val).length > rule) throw Error(at + ' : texte non vide de ' + rule + ' caractères maximum attendu.');
      } else if (Array.isArray(rule)) {
        if (!Array.isArray(val) || val.length > rule[1]) throw Error(at + ' : liste de ' + rule[1] + ' éléments maximum attendue.');
        val.forEach((v, i) => visit(v, rule[0], at + '[' + (i + 1) + ']'));
      } else if (definitions[rule]) visit(val, rule, at);
      else if (rule === 'format' && val !== 'pas-a-pas.projet') throw Error(at + ' : format non reconnu.');
      else if (rule === 'version' && val !== 1) throw Error(at + ' : version non prise en charge.');
      else if (rule === 'frequence' && (!Number.isInteger(val) || val < 1 || val > 7)) throw Error(at + ' : nombre entier de 1 à 7 attendu.');
      else if (rule === 'creneau' && !['journee', 'matin', 'midi', 'apresMidi', 'soir'].includes(val)) throw Error(at + ' : créneau non reconnu.');
      else if (rule === 'date') {
        if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) throw Error(at + ' : date attendue au format AAAA-MM-JJ.');
        const date = new Date(val + 'T12:00:00Z');
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== val) throw Error(at + ' : date inexistante.');
      }
    }
  }
  visit(data, 'racine', 'projet');
  return data;
}
