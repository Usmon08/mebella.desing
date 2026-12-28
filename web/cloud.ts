import {createClient} from '@supabase/supabase-js'

declare const __SUPABASE_URL__: string
declare const __SUPABASE_KEY__: string

export const cloud = __SUPABASE_URL__ ? createClient(__SUPABASE_URL__,__SUPABASE_KEY__,{
  auth:{flowType:'pkce'}
}) : null
const table = 'mebella_projects'
const tokenFields = 'id, revision, name, owner_id'
export let account: {id:string;email?:string} | null = null
export type ProjectToken = {id:string;revision:number;owner_id:string}

export async function restoreAccount(){
  if(!cloud)return
  const {data} = await cloud.auth.getSession()
  account = data.session?.user ?? null
}

export function storageKey(key:string){
  return account ? key+'.'+account.id : key
}

function activeAccount(){
  if(!cloud || !account)throw Error('Bulut bilan ishlash uchun hisobga kiring.')
  return {client:cloud,owner:account.id}
}

export async function listProjects(){
  const {client,owner}=activeAccount()
  const {data,error}=await client.from(table).select('id, name, updated_at, document').eq('owner_id',owner)
    .order('updated_at',{ascending:false}).limit(500)
  if(error)throw error
  return data
}

export async function loadProject(id:string){
  const {client,owner}=activeAccount()
  const {data,error}=await client.from(table).select(tokenFields+', document').eq('owner_id',owner).eq('id',id).single()
  if(error)throw error
  const {document,...token}=data
  return {content:JSON.stringify(document),token}
}

export async function storeProject({name,content,token,saveAs}:{
  name:string;content:string;token:ProjectToken|null;saveAs:boolean
}){
  const {client,owner}=activeAccount()
  const document=JSON.parse(content)
  if(token && token.owner_id!==owner)throw Error('Loyiha boshqa hisobga tegishli.')
  const query = !saveAs && token
    ? client.from(table).update({name,document,revision:token.revision+1,updated_at:new Date().toISOString()})
      .eq('owner_id',owner).eq('id',token.id).eq('revision',token.revision)
    : client.from(table).insert({name,document,owner_id:owner})
  const {data,error}=await query.select(tokenFields).maybeSingle()
  if(error)throw error
  if(!data)throw Error('Bulutdagi loyiha yangilangan. Yangilangan nusxani oching yoki «Bulutga nusxa saqlash»ni tanlang.')
  return {name:data.name,token:data}
}

/** Use the existing authenticated account; never expose the OpenAI secret. */
export async function assistantHeaders(){
  if(!cloud||!account)throw Error('Avval hisobingizga kiring.')
  const {data,error}=await cloud.auth.getSession()
  if(error||!data.session?.access_token)throw Error('Sessiya tugagan. Qayta kiring.')
  return {'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token}
}
