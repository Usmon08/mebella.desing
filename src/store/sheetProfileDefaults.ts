import {sheetMaterialTypes} from '../core/sheetProfiles.js'
import type {SheetProfiles} from '../core/types'
import {account,cloud,storageKey} from '../../web/cloud'
import {loadAccountDocument,saveAccountDocument} from '../../web/accountDocuments'

const documentKey='sheet-profile-defaults'
const cacheKey='mebel3d.sheetProfiles'
const recent=new Map<string,SheetProfiles>()
let queue=Promise.resolve()

function normalize(value:any):SheetProfiles {
  const profiles:SheetProfiles={}
  for(const type of sheetMaterialTypes as (keyof SheetProfiles)[]){
    const row=value?.[type]
    const profile:NonNullable<SheetProfiles[typeof type]>={}
    if(Number.isFinite(row?.w)&&row.w>=1&&row.w<=20000)profile.w=row.w
    if(Number.isFinite(row?.h)&&row.h>=1&&row.h<=20000)profile.h=row.h
    if(Number.isFinite(row?.price)&&row.price>=0&&row.price<=1e9)profile.price=row.price
    if(Object.keys(profile).length)profiles[type]=profile
  }
  return profiles
}

function fromStorage(key:string){
  try{return JSON.parse(localStorage.getItem(storageKey(key))||'null')}catch{return null}
}

function cached(){
  return recent.get(storageKey(cacheKey))??fromStorage(cacheKey)
}

export function rememberSheetProfiles(value:unknown){
  const profiles=normalize(value), key=storageKey(cacheKey)
  recent.set(key,profiles)
  try{localStorage.setItem(key,JSON.stringify(profiles))}catch{}
  return profiles
}

function enqueue(owner:string,operation:()=>Promise<void>){
  const next=queue.then(async()=>{
    if(account?.id!==owner)throw Error('Hisob o‘zgardi.')
    await operation()
  })
  queue=next.catch(()=>{})
  return next
}

export function restoreCloudSheetProfiles(){
  const owner=account?.id
  if(cached()===null){
    const workspace=fromStorage('mebel3d.workspace.2')
    rememberSheetProfiles(workspace?.tabs?.[workspace.index]?.project?.settings?.sheetProfiles)
  }
  if(!owner||!cloud)return Promise.resolve()
  return enqueue(owner,async()=>{
    const row=await loadAccountDocument<SheetProfiles>(documentKey,normalize(cached()))
    if(account?.id===owner&&row.revision>0)rememberSheetProfiles(row.document)
  })
}

export function saveCloudSheetProfiles(profiles:SheetProfiles){
  const owner=account?.id
  if(!owner||!cloud)return Promise.reject(Error('Bulut uchun hisobga kiring.'))
  return enqueue(owner,async()=>{
    const save=async()=>{
      const row=await loadAccountDocument<SheetProfiles>(documentKey,{},false)
      if(row.owner_id!==owner)throw Error('Hisob o‘zgardi.')
      if(row.revision===0||JSON.stringify(normalize(row.document))!==JSON.stringify(profiles)){
        await saveAccountDocument(row,profiles)
      }
      if(account?.id===owner)rememberSheetProfiles(profiles)
    }
    try{await save()}
    catch(error){
      if(!(error instanceof Error)||!error.message.startsWith('Boshqa qurilmada ma’lumot yangilangan.'))throw error
      await save()
    }
  })
}

export function withRememberedSheetProfiles<T extends {settings?:any}>(project:T):T{
  const profiles=normalize(cached())
  if(!Object.keys(profiles).length&&!project.settings?.sheetProfiles)return project
  const settings={...project.settings}
  if(Object.keys(profiles).length)settings.sheetProfiles=profiles
  else delete settings.sheetProfiles
  return {...project,settings}
}
