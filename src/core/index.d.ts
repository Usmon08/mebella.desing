import type {Analysis, Project, Module, ModuleTemplate, Settings, Material, Hardware, Part, Sheet, StraightWorktop, LWorktop, Point} from './types';
export * from './types';
export const catalog:ModuleTemplate[];
export const blankPanelTemplate:ModuleTemplate;
export const categories:string[];
export const materials:Material[];
export const hardwareCatalog:Hardware[];
export const defaultSettings:Settings;
export function createModule(def:ModuleTemplate|string):Module;
export function analyze(project:Project):Analysis;
export function partsForModule(module:Module,project?:Partial<Project>):Part[];
export function worktopsForScene(project:Project):Part[];
export function nestParts(parts:Part[],materials:Map<string,Material>,settings:Settings):{sheets:Sheet[];unplaced:(Part&{reason:string})[]};
interface Cutout {
  kind:string;name:string;cutW:number;cutD:number;centerX:number;centerY:number;x1:number;x2:number;y1:number;y2:number;
  leftMargin:number;rightMargin:number;frontMargin:number;backMargin:number;
}
export function computeCountertopCutouts(config:StraightWorktop):{sink:Cutout|null;hob:Cutout|null;gapBetween:number|null;warnings:string[]};
interface WorktopPiece {name:string;length:number;width:number;thickness:number;x:number;y:number;w:number;h:number;outline:Point[]}
export function calculateLShapedCountertop(config:LWorktop):{pieceA:WorktopPiece;pieceB:WorktopPiece;areaM2:number;joint:{type:string;seamLengthMm:number;fasteners:string;note:string};warnings:string[]};
