import {partKey} from './partPositions.js';

export const edgeCodes = {top:'L1',bottom:'L2',left:'B1',right:'B2',innerTop:'I1',innerRight:'I2'};
export const rectangularEdgeSides = ['top','bottom','left','right'];

/** Positions in panel cutting coordinates. Front is the top edge of a horizontal shelf.
 * A side panel has depth along X and height along Y, with its front on the right. */
export function edgeBand(w, h, code = '') {
  const edges = {left:code.includes('l'), right:code.includes('r'), top:code.includes('t'), bottom:code.includes('b')};
  const edgeM = ((Number(edges.left) + Number(edges.right)) * h + (Number(edges.top) + Number(edges.bottom)) * w) / 1000;
  return {edges, edgeM};
}

export function edgeSegments(part) {
  if (part.outline && part.outlineEdgeKeys) {
    const lengths = new Map(part.outline.map(([x,y],index)=>{
      const [endX,endY]=part.outline[(index+1)%part.outline.length];
      return [part.outlineEdgeKeys[index],Math.hypot(endX-x,endY-y)];
    }));
    return Object.keys(edgeCodes).filter(side=>lengths.has(side)).map(side=>({side,length:lengths.get(side)}));
  }
  return rectangularEdgeSides.map(side=>({side,length:side==='top'||side==='bottom'?part.w:part.h}));
}

export function edgeThicknessAt(part,side) {
  const band=part.edges?.[side];
  return typeof band==='number' ? (Number.isFinite(band) ? Math.max(0,band) : 0) : band ? (part.edgeThickness ?? 1) : 0;
}

export function edgeLengthM(part) {
  return edgeSegments(part).reduce((length,segment)=>length+(edgeThicknessAt(part,segment.side)>0?segment.length:0),0)/1000;
}

function validThickness(value) {
  return Number.isFinite(value)&&value>=0&&value<=5;
}

export function partEdgeBands(module,partId) {
  const key=partKey(module,partId);
  const stored=key ? module.partEdgeBands?.[key] : null;
  return Object.fromEntries(Object.keys(edgeCodes).filter(side=>validThickness(stored?.[side])).map(side=>[side,stored[side]]));
}

export function setPartEdgeBands(module,partId,patch) {
  const key=partKey(module,partId);
  if(!key)return;
  const previous=partEdgeBands(module,partId);
  const next=patch===null ? {} : {...previous};
  for(const side of Object.keys(edgeCodes)){
    if(validThickness(patch?.[side]))next[side]=Math.round(patch[side]*100)/100;
  }
  if(Object.keys(edgeCodes).every(side=>previous[side]===next[side]))return;
  const edited={...module.partEdgeBands};
  if(Object.keys(next).length)edited[key]=next;
  else delete edited[key];
  if(Object.keys(edited).length)module.partEdgeBands=edited;
  else delete module.partEdgeBands;
}

export function orderedEdge(parts, wastePercent) {
  return parts.reduce((s, p) => s + p.edgeM, 0) * (1 + Math.max(0,wastePercent) / 100);
}
