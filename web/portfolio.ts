import {cloud} from './cloud'
import {validSellerModelId} from '../src/core/sellerModelImport.js'
const site='https://mebella-seller.vercel.app'
const pendingKey='mebella.seller.pending-device'

const pendingModelKey='mebella.seller.pending-model'
export function rememberSellerModel(){
  const url=new URL(location.href),id=url.searchParams.get('sellerModel')
  if(!validSellerModelId(id))return
  try{sessionStorage.setItem(pendingModelKey,JSON.stringify({id,expires:Date.now()+30*60*1000}))}catch{}
  url.searchParams.delete('sellerModel');history.replaceState({},'',url.pathname+url.search+url.hash)
}
export function takeSellerModel(){
 try{const entry=JSON.parse(sessionStorage.getItem(pendingModelKey)||'null');sessionStorage.removeItem(pendingModelKey);if(entry?.expires>Date.now()&&validSellerModelId(entry.id))return entry.id}catch{}
 return undefined
}
export function rememberDeviceLink(){
  const match=/^#portfolio-connect=([a-f0-9]{64})$/.exec(location.hash)
  if(!match)return
  sessionStorage.setItem(pendingKey,JSON.stringify({code:match[1],expires:Date.now()+15*60*1000}))
  history.replaceState({},'',location.pathname+location.search)
}

export function deviceLink():string|undefined{
  try{
    const entry=JSON.parse(sessionStorage.getItem(pendingKey)||'null')
    if(entry?.expires>Date.now()&&/^[a-f0-9]{64}$/.test(entry.code))return entry.code
  }catch{}
  clearDeviceLink()
}

export function clearDeviceLink(){sessionStorage.removeItem(pendingKey)}

async function request(route:string,method:string,payload?:Record<string,unknown>,id?:string){
  const token=(await cloud?.auth.getSession())?.data.session?.access_token
  if(!token)throw Error('Mebella 3D hisobingizga kiring.')
  const query=new URLSearchParams({route})
  if(id)query.set('id',id)
  const headers:Record<string,string>={Authorization:'Bearer '+token}
  let body:string|undefined
  if(payload!==undefined){
    headers['Content-Type']='application/json'
    body=JSON.stringify(payload)
    if(new TextEncoder().encode(body).length>4*1024*1024)throw Error('Loyiha hajmi 4 MB dan oshdi.')
  }
  let response:Response
  try{
    response=await fetch('/api/seller-portfolio?'+query,{
      method,headers,body,signal:AbortSignal.timeout(25000)
    })
  }catch{throw Error('Seller katalogiga ulanib bo‘lmadi.')}
  const result=await response.json().catch(()=>null)
  if(!response.ok||!result)throw Error(result?.error||'Katalog so‘rovini bajarib bo‘lmadi.')
  return result
}
export const portfolio={
  open:async(id?:string)=>{window.open(id?site+'/?model='+encodeURIComponent(id):site,'_blank','noopener,noreferrer')},
  getStore:async()=>({...await request('store','GET'),connected:true}),
  saveStore:(arg:Record<string,unknown>)=>request('store','PUT',arg),
  removeStore:(arg:Record<string,unknown>)=>request('store','DELETE',arg),
  approve:(device:string)=>request('connect','POST',{device}),
  list:()=>request('mine','GET'),
  listModels:()=>request('models','GET'),
  downloadModel:(id:string)=>{if(!validSellerModelId(id))throw Error('Model havolasi noto‘g‘ri.');return request('download','GET',undefined,id)},
  feedback:(id:string)=>request('feedback','GET',undefined,id),
  publish:async(arg:Record<string,unknown>)=>(await request('projects','POST',arg)).id,
  update:({id,...payload}:{id:string;[key:string]:unknown})=>request('projects','PUT',payload,id),
  remove:({id,...payload}:{id:string;[key:string]:unknown})=>request('projects','DELETE',payload,id)
}
