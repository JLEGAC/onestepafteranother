export const collectionItems = Object.freeze([
  {id:"dawn",kind:"art",icon:"🌄",paint:"#825269"},
  {id:"orbit",kind:"art",icon:"🌙",paint:"#475884"},
  {id:"tide",kind:"art",icon:"🌊",paint:"#3d6c84"},
  {id:"fern",kind:"decor",icon:"🌿",paint:"#38725e"},
  {id:"lantern",kind:"decor",icon:"🏮",paint:"#a46442"},
  {id:"spark",kind:"decor",icon:"✦",paint:"#81633d"}
].map(item=>Object.freeze(item)));

export function collectionItem(id){
  return collectionItems.find(item=>item.id===id);
}

export function normalizeCollection(input){
  const known=new Set(collectionItems.map(item=>item.id));
  const owned=[...new Set(Array.isArray(input?.owned)?input.owned.filter(id=>known.has(id)):[])];
  return {
    owned,
    spunOn:typeof input?.spunOn==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(input.spunOn)?input.spunOn:"",
    decoration:owned.includes(input?.decoration)&&collectionItem(input.decoration)?.kind==="decor"?input.decoration:"",
    companion:input?.companion===true
  };
}

export function spinCollection(input,date,{preview=false,random=Math.random}={}){
  const collection=normalizeCollection(input);
  if(!preview&&collection.spunOn>=date)return null;
  let candidates=collectionItems.filter(item=>!collection.owned.includes(item.id));
  if(!candidates.length&&preview)candidates=collectionItems;
  if(!candidates.length)return null;
  const item=candidates[Math.floor(random()*candidates.length)];
  collection.owned=[...new Set([...collection.owned,item.id])];
  if(!preview)collection.spunOn=date;
  return {collection,item};
}

const pauseGroups={
  calm:["spirograph","grid","message","memory","particles","sand","waves","illusions"],
  create:["spirograph","sand","lightdraw","mandala","sequencer","spectrum"]
};
export function collectionPauses(rewards,level,preview,group){
  return rewards.filter(r=>(preview||r.level<=level)&&(
    group==="all"||
    (group==="play"?!pauseGroups.calm.includes(r.id)&&!pauseGroups.create.includes(r.id):pauseGroups[group]?.includes(r.id))
  ));
}
