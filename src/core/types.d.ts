export type SheetProfiles=Partial<Record<'LDSP'|'MDF'|'Akril',{w?:number;h?:number;price?:number}>>;
/** Furniture design and cutting dimensions are in millimetres. Monetary values are UZS. */
export interface ModuleTemplate {
  id:string; name:string; category:string; kind:string; w:number; h:number; d:number;
  leg:number; doors:number; drawers:number; shelves:number; installHeight:number;
  runnerLen?:number; hasOven?:boolean; hasMicrowave?:boolean; hasHob?:boolean; glassFront?:boolean; cornerStyle?:string|null;
  liftType?:string|null; sliding?:boolean; antresolDoorOpening?:'top'|'left'|'right'; singleDoorHingeSide?:'left'|'right'; thumb?:string;
  tvSpec?: {w:number;h:number;d:number;reference:number;measured:boolean;components:any[]};
  layoutSpec?:{bays:{width:number;shelves?:number;drawers?:number;rod?:boolean;doors?:number;glass?:boolean;sliding?:boolean;tv?:boolean}[]};
}
export interface Module extends ModuleTemplate {
  templateId:string; x:number; y:number; z:number; rotation:number; thickness:number;
  body:string; front:string; back:string; worktop:string|null; gap?:number;
  frontRailDepth?:number; rearRailDepth?:number; rearWallGap?:number;
  bottomJoint?:'under'|'between'; facadeStyle?:'handles'|'gola'|'facadeless';
  hardwareOverride?:{id:string;qty:number}[]; extraHardware?:Record<string,number>;
  personalTemplateSettings?:{hingePattern?:string|null;useDowels?:boolean;worktop?:StraightWorktop};
  partMaterials?:Record<string,string>;
  partDimensions?:Record<string,Partial<Record<'sx'|'sy'|'sz',number>> & {plane?:'xy'|'xz'|'zy'}>;
  manualParts?:{key:string;name:string;plane:'xy'|'xz'|'zy';material:string;x:number;y:number;z:number;sx:number;sy:number;sz:number}[];
  manualPartSequence?:number;
  partOffsets?:Record<string,{x:number;y:number;z:number}>;
  partEdgeBands?:Record<string,Partial<Record<EdgeSide,number>>>;
  overrides?:{key?:string;partId?:string;removed?:boolean;w?:number;h?:number;material?:string;edge?:number}[];
  holes?:{id?:string;partId?:string;part?:string;face:string;x:number;y:number;diameter:number;depth:number;label?:string}[];
  drillOverrides?:{key:string;removed?:boolean;label?:string;face?:string;x?:number;y?:number;diameter?:number;depth?:number}[];
}
export interface Material {id:string;name:string;type:string;maker:string;color:string;thickness:number;w:number;h:number;price:number;grain:boolean}
export interface Hardware {id:string;name:string;unit:string;price:number}
export interface HardwareRow extends Hardware {qty:number;total:number}
export type Point = [number,number];
export type EdgeSide='left'|'right'|'top'|'bottom'|'innerTop'|'innerRight';
export type EdgeBand = Partial<Record<EdgeSide,boolean|number>>;
export interface Part {
  id:string;code:string;moduleId:string;moduleName:string;role:string;name:string;material:string;
  x:number;y:number;z:number;sx:number;sy:number;sz:number;w:number;h:number;t:number;
  projectCarcassThickness?:16|18;
  plane:'xy'|'xz'|'zy';grain:boolean;grainAxis:'x'|'y';edgeM:number;edges:EdgeBand;edgeThickness:number;
  outline?:Point[];outlineEdgeKeys?:EdgeSide[];cutouts?:{kind:string;x:number;y:number;w:number;h:number}[]; memberIds?:string[];
  doorIndex?:number;drawerIndex?:number;hingeSide?:'left'|'right'|'slide'|'top';legacyName?:string;
  cabinetRail?:{key:'frontRailDepth'|'rearRailDepth';depth:number;min:number;max:number};
  manualDimensions?:boolean;manualAssembly?:boolean;manualMaterial?:boolean;manualPosition?:boolean;
  fixed?:boolean;applianceHeight?:number;microwaveHeight?:number;
}
export interface DrillHole {
  editKey?:string;manualId?:string;edited?:boolean;
  id:string;moduleId:string;moduleName:string;partId:string;code:string;partName:string;type:string;
  label:string;face:string;x:number;y:number;diameter:number;depth:number;mates?:string;
}
export interface Sheet {
  id:string;number:number;material:string;materialName:string;thickness:number;w:number;h:number;
  price:number;pricedByArea:boolean;usedArea:number;wastePct:number;
  panelSaw?:boolean;offcutId?:string;location?:string;remnantArea?:number;kerfArea?:number;trimArea?:number;scrapArea?:number;
  cutLength?:number;cutCount?:number;turnCount?:number;stackId?:number;stackSize?:number;stackIndex?:number;
  usable?:{x:number;y:number;w:number;h:number};remnants?:{x:number;y:number;w:number;h:number;reusable:boolean}[];
  cuts?:{axis:string;position:number;x1:number;y1:number;x2:number;y2:number;step?:number;length?:number;kerf?:number;kind?:string;turns?:number}[];
  items:{partId:string;code:string;partName:string;moduleId:string;moduleName:string;x:number;y:number;w:number;h:number;rotated:boolean}[];
}
export interface Estimate {
  material:number;hardware:number;consumables:number;edge:number;cutting:number;/** Separate service, excluded from subtotal and total. */drilling:number;labor:number;delivery:number;extra:number;markup:number;
  sheetMaterial:number;worktop:number;worktopArea:number;glass:number;
  subtotal:number;total:number;area:number;edgeM:number;wastePct:number;partCount:number;sheetCount:number;moduleCount:number;
}
export interface StraightWorktop {
  shape?:'straight'|'l';moduleId?:string;partId?:string;topL:number;topD:number;sinkEnabled?:boolean;hobEnabled?:boolean;
  sinkX:number;sinkW:number;sinkD:number;hobX:number;hobW:number;hobD:number;
}
export interface LWorktop {lenA:number;lenB:number;depA:number;depB:number;thick:number;jointMode:'miter_45'|'straight_90'}
export interface Settings {
  carcassThickness?:16|18;
  lowerCabinetRailDepths?:{frontRailDepth:number;rearRailDepth:number};
  lowerCabinetPreset?:{name:string;d:number;rearWallGap:number;frontRailDepth:number;rearRailDepth:number;
    bottomJoint:'under'|'between';facadeStyle:'handles'|'gola'|'facadeless'};
  kitchenStyle?:'handles'|'gola';
  useDowels?:boolean;
  kerf:number;margin:number;algorithm:'maxrects'|'guillotine'|'panelSaw';allowRotation:boolean;gap:number;edgePrice:number;
  sawTrimLeft?:number;sawTrimRight?:number;sawTrimTop?:number;sawTrimBottom?:number;sawTrimOffcuts?:boolean;
  sawFirstCut?:'auto'|'length'|'width';sawMaxTurns?:number;sawMinStrip?:number;sawMaxCutLength?:number;sawMinPruning?:number;
  sawRespectGrain?:boolean;sawRemnantLong?:number;sawRemnantShort?:number;sawRemnantArea?:number;sawPackageHeight?:number;sawPackageFill?:number;sawEstimatedFill?:number;
  sawMaterialBilling?:'sheet'|'netArea';sawCutBilling?:'sheet'|'length'|'perimeter'|'netArea'|'partArea';sawCutUnitPrice?:number;
  edgeWaste:number;labor:number;laborBasis:'module'|'area';laborPerM2:number;delivery:number;extra:number;markup:number;sheetW?:number;sheetH?:number;
  sheetProfiles?:SheetProfiles;
  materialPrices?:Record<string,number>;worktopPrices?:Record<string,number>;glassPrices?:Record<string,number>;hardwarePrices?:Record<string,number>;worktop?:StraightWorktop;
  cuttingPrices?:Record<string,number>;edgeServicePrices?:Record<string,number>;drillingPrices?:Record<string,number>;
}
export interface Project {
  name:string;modules:Module[];settings?:Partial<Settings>;materials?:(Partial<Material>&{id:string})[];
  hardwareCatalog?:(Partial<Hardware>&{id:string})[];
}
export interface Analysis {
  parts:Part[];holes:DrillHole[];hardware:HardwareRow[];consumables:HardwareRow[];sheets:Sheet[];unplaced:(Part&{reason:string})[];
  totals:Estimate;worktopCosts:{material:string;area:number;price:number;total:number}[];
  glassCosts:Analysis['worktopCosts'];
  cuttingRows:{material:string;number:number;rate:number;basis?:string;quantity?:number;unitRate?:number}[];
  edgeRows:{key:string;label:string;meters:number;rate:number;total:number}[];
  drillingRows:{key:string;label:string;qty:number;rate:number;total:number}[];
  settings:Settings;materials:Material[];hardwareCatalog:Hardware[];moduleHardware:Record<string,HardwareRow[]>;
}

