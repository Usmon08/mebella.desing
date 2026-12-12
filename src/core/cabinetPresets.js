import {storageKey as accountStorageKey} from '../../web/cloud'
import {isLowerCabinet,LOWER_CABINET_WALL_GAP} from './lowerCabinet.js';

const storageKey='mebel3d.cabinetPresets.1';

export function cabinetPreset(value) {
  if(!value || typeof value.name!=='string' || !value.name.trim())return null;
  const {d,rearWallGap,frontRailDepth,rearRailDepth}=value;
  if(![d,rearWallGap,frontRailDepth,rearRailDepth].every(Number.isFinite) ||
      d<200 || d>1200 || rearWallGap<0 || rearWallGap>500 ||
      frontRailDepth<1 || rearRailDepth<1 || frontRailDepth+rearRailDepth>=d-25)return null;
  return {name:value.name.trim().slice(0,80),d,rearWallGap,frontRailDepth,rearRailDepth,
    bottomJoint:value.bottomJoint==='between'?'between':'under',
    facadeStyle:['gola','facadeless'].includes(value.facadeStyle)?value.facadeStyle:'handles'};
}

export function readCabinetPresets() {
  try {
    const data=JSON.parse(localStorage.getItem(accountStorageKey(storageKey))||'[]');
    return Array.isArray(data)?data.map(cabinetPreset).filter(Boolean).slice(0,100):[];
  } catch { return []; }
}

export function saveCabinetPresets(values) {
  localStorage.setItem(accountStorageKey(storageKey),JSON.stringify(values.slice(0,100)));
}

export function applyCabinetPreset(module,value) {
  const preset=cabinetPreset(value);
  if(!preset || !isLowerCabinet(module))return module;
  const {name,...dimensions}=preset;
  const delta=preset.rearWallGap-(module.rearWallGap??LOWER_CABINET_WALL_GAP);
  const angle=(Number(module.rotation)||0)*Math.PI/180;
  const round=value=>Math.round(value*100)/100;
  return {...module,...dimensions,x:round((Number(module.x)||0)+delta*Math.sin(angle)),
    z:round((Number(module.z)||0)+delta*Math.cos(angle))};
}
