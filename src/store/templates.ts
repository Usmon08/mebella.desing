import {account,cloud,type ProjectToken} from '../../web/cloud'

export type TemplateRow={
  id:string;owner_id:string;title:string;description:string;category:string;
  verified_at:string|null;clone_count:number;created_at:string
}
function session(){
  if(!cloud||!account)throw Error('Shablonlar uchun hisobga kiring.')
  return {client:cloud,owner:account.id}
}
export async function listTemplates():Promise<TemplateRow[]>{
  const {client}=session()
  const {data,error}=await client.from('mebella_templates')
    .select('id,owner_id,title,description,category,verified_at,clone_count,created_at')
    .order('created_at',{ascending:false}).limit(100)
  if(error)throw error
  return data||[]
}
export async function publishTemplate(project:any,title:string,description:string,category:string){
  const {client,owner}=session()
  const document=structuredClone(project)
  const {error}=await client.from('mebella_templates').insert({
    owner_id:owner,title:title.trim(),description:description.trim(),category,document
  })
  if(error)throw error
}
export async function removeTemplate(id:string){
  const {client,owner}=session()
  const {error}=await client.from('mebella_templates').delete().eq('id',id).eq('owner_id',owner)
  if(error)throw error
}
export async function cloneTemplate(id:string):Promise<{content:string;token:ProjectToken}>{
  const {client}=session()
  const {data,error}=await client.rpc('mebella_clone_template',{template_id:id})
  if(error)throw error
  if(!data?.id||!data?.document)throw Error('Shablon nusxasini olib bo‘lmadi.')
  return {content:JSON.stringify(data.document),token:{
    id:data.id,owner_id:data.owner_id,revision:data.revision
  }}
}
