import {createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {CloudDialog} from './CloudDialog'
import {AccessWall} from './AccessWall'
import {account,cloud,restoreAccount} from './cloud'
import {rememberDeviceLink,rememberSellerModel} from './portfolio'
import {refreshWarehouse,startWarehouseRefresh} from './warehouse'
import {validWorkflowId} from '../src/core/projectVersions.js'

rememberDeviceLink()
rememberSellerModel()

type AccessStatus = {
  trial_ends_at:string
  subscription_ends_at:string|null
  server_now:string
}

function accessWindow(data:AccessStatus){
  const now=Date.parse(data.server_now)
  const trial=Date.parse(data.trial_ends_at)
  const lifetime=data.subscription_ends_at==='infinity'
  const subscription=lifetime ? Infinity : data.subscription_ends_at ? Date.parse(data.subscription_ends_at) : 0
  if(!Number.isFinite(now)||!Number.isFinite(trial)||(!lifetime&&!Number.isFinite(subscription)))return null
  return {active:lifetime||trial>now||subscription>now,endsAt:Math.max(trial,subscription),serverNow:now}
}

function showWall(reason:'expired'|'unavailable'){
  createRoot(document.getElementById('root')!).render(createElement(AccessWall,{reason}))
}

async function start(){
  const query=new URLSearchParams(location.search)
  if(query.has('assembly')){
    document.title='MEBELLA3D · Yig‘ish'
    const script=document.createElement('script')
    script.src='/assets/assembly-view.js'
    script.onerror=()=>{document.getElementById('root')!.textContent='3D yig‘ish sahifasi yuklanmadi.'}
    document.body.append(script)
    return
  }
  if(query.has('share')){
    document.title='MEBELLA3D · Mijoz ko‘rigi'
    const script=document.createElement('script');script.src='/assets/public-share.js'
    script.onerror=()=>{document.getElementById('root')!.textContent='Mijoz havolasi yuklanmadi. Sahifani qayta oching.'}
    document.body.append(script);return
  }
  // Private workshop QR: preserve a valid scan only in this browser tab through OAuth.
  const explicitWorkshop=query.get('workshop'),explicitPart=query.get('part')||''
  if(explicitWorkshop&&validWorkflowId(explicitWorkshop)&&explicitPart.length<=120){
    try{sessionStorage.setItem('mebella.pendingWorkshop',JSON.stringify({releaseId:explicitWorkshop,partCode:explicitPart}))}catch{}
  }
  await restoreAccount()
  if(!account){
    createRoot(document.getElementById('root')!).render(createElement(CloudDialog,{
      authOnly:true,close:()=>{},importFile:()=>{},downloadFile:()=>{},onOpen:()=>{}
    }))
    return
  }
  if(!cloud){showWall('unavailable');return}

  const result=await cloud.rpc('mebella_access_status').single()
  const access=result.error||!result.data ? null : accessWindow(result.data as AccessStatus)
  if(!access){showWall('unavailable');return}
  if(!access.active){showWall('expired');return}

  let pending:any
  try{pending=JSON.parse(sessionStorage.getItem('mebella.pendingWorkshop')||'null');sessionStorage.removeItem('mebella.pendingWorkshop')}catch{}
  const releaseId=explicitWorkshop||pending?.releaseId
  if(releaseId){
    const partCode=explicitWorkshop?explicitPart:pending?.partCode||''
    if(!validWorkflowId(releaseId)||typeof partCode!=='string'||partCode.length>120){
      document.getElementById('root')!.textContent='Etiketka havolasi noto‘g‘ri.'
      return
    }
    document.title='MEBELLA3D · Sex QR nazorati'
    const {WorkshopScan}=await import('./WorkshopScan')
    createRoot(document.getElementById('root')!).render(createElement(WorkshopScan,{releaseId,partCode}))
    return
  }
  await refreshWarehouse().catch(()=>{})
  startWarehouseRefresh()
  const defaults=await import('../src/store/project')
  const {restoreCloudSheetProfiles}=await import('../src/store/sheetProfileDefaults')
  await Promise.allSettled([defaults.restoreCloudRailDefaults(),defaults.restoreCloudCarcassDefaults(),restoreCloudSheetProfiles()])
  await import('../src/App')
  let deadline=access.endsAt
  let serverOffset=access.serverNow-Date.now()
  function expireWhenDue(){
    if(deadline===Infinity)return
    const left=deadline-(Date.now()+serverOffset)
    if(left<=0){location.reload();return}
    window.setTimeout(expireWhenDue,Math.min(left+250,2147483647))
  }
  expireWhenDue()

  async function recheck(){
    const result=await cloud!.rpc('mebella_access_status').single()
    const current=result.error||!result.data ? null : accessWindow(result.data as AccessStatus)
    if(!current||!current.active){location.reload();return}
    const previousDeadline=deadline
    deadline=current.endsAt
    serverOffset=current.serverNow-Date.now()
    if(previousDeadline===Infinity&&deadline!==Infinity)expireWhenDue()
  }
  window.setInterval(()=>void recheck(),60000)
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible')void recheck()
  })
}
start().catch(error=>{
  console.error(error)
  document.getElementById('root')!.textContent='MEBELLA3D yuklanmadi. Sahifani qayta oching.'
})
