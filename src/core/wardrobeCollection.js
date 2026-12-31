// Four full-height, independent carcasses per layout. The external dimensions
// stay the same so changing the set changes storage rather than room occupancy.
const families = [
  {id:'long', name:'Uzun kiyim va poyabzal', kind:'wardrobe'},
  {id:'double', name:'Ikki qavat kiyim osish', kind:'wardrobe'},
  {id:'fold', name:'Buklama kiyim tokchalari', kind:'tall'},
  {id:'drawer', name:'Tortma va tokcha', kind:'tall'},
];
const profiles = ['Pastroq', 'Pastga yaqin', 'Muvozanatli', 'Yuqoriga yaqin', 'Yuqoriroq', 'Yuqori zaxirali'];
const recesses = [18, 48, 78, 108];
const interiors = new Map();

export const wardrobeCollection = Array.from({length:96}, (_, index) => {
  const number = String(index+1).padStart(2,'0');
  const level = index % 4;
  const recess = recesses[Math.floor(index/4)%4];
  const profile = Math.floor(index/16);
  const name = 'Shkaf andozasi '+number;
  const modules = families.map(({id, name:label, kind}) => {
    const templateId = `garderob-kolleksiya-${number}-${id}`;
    const drawers = id==='drawer' ? level+2 : 0;
    const shelves = id==='fold' ? level+4 : id==='drawer' ? 3 : level+1;
    interiors.set(templateId, {id,recess,profile});
    return {
      id:templateId, name:`${name} · ${label}`, category:'Shkaf', kind,
      w:600, h:2200, d:560, installHeight:0, leg:0, doors:0, drawers, shelves,
    };
  });
  return {number,name,profile:profiles[profile],recess,modules};
});
const collectionByName = new Map(wardrobeCollection.map(set=>[set.name,set]));
const collectionByModule = new Map(wardrobeCollection.flatMap(set=>set.modules.map(module=>[module.id,set])));
export const wardrobeSetByName = name => collectionByName.get(name);
export const wardrobeSetByModule = id => collectionByModule.get(id);
export const wardrobeInterior = module => interiors.get(module?.templateId || module?.id);

export function wardrobeShelfFraction(interior,index,count) {
  const fraction = index/(count+1);
  const {id,profile} = interior;
  if(id==='long') return .045 + fraction*(.19 + profile*.016);
  if(id==='double') return .033 + fraction*(.12 + profile*.012);
  return fraction ** (1.35-profile*.14);
}

export function wardrobeRodFractions(interior) {
  if(interior?.id==='long') return [.86+interior.profile*.015];
  if(interior?.id==='double') return [.42+interior.profile*.012,.83+interior.profile*.014];
  return [];
}

export const wardrobeDrawerHeight = (count, clearHeight) => Math.min(clearHeight*.48,count*170);

export function wardrobeRodSpans(module) {
  const thickness = module.thickness || 16;
  const bays = module.w >= 1200 ? Math.ceil(module.w/1050) : 1;
  const width = (module.w-(bays+1)*thickness)/bays;
  if (width <= 20) return [];
  return Array.from({length:bays}, (_, index) => ({
    x:thickness+index*(width+thickness), width,
  }));
}
