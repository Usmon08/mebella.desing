import {account,cloud} from './cloud'
import {validWorkflowId} from '../src/core/projectVersions.js'
const table='mebella_account_documents'
function owner(){
 if(!account||!cloud)throw Error('Avval hisobingizga kiring.')
 return {id:account.id,client:cloud}
}
const versionPrefix=(job:string)=>{
 if(!validWorkflowId(job))throw Error('Loyiha identifikatori noto‘g‘ri.')
 return 'business:version-'+job+'-'
}
export async function listDraftVersions(job:string){
 const {id,client}=owner()
 const {data,error}=await client.from(table).select('document_key,document').eq('owner_id',id)
  .like('document_key',versionPrefix(job)+'%').order('updated_at',{ascending:false}).limit(100)
 if(error)throw error
 if(account?.id!==id)throw Error('Hisob o‘zgardi.')
 return (data||[]).map(row=>row.document).filter(v=>v?.job===job&&validWorkflowId(v?.id)&&v.format===1&&v.project?.jobId===job&&Array.isArray(v.parts))
}
export async function createDraftVersion(version:any){
 const {id,client}=owner()
 if(!validWorkflowId(version?.id)||version.project?.jobId!==version.job)throw Error('Versiya identifikatori noto‘g‘ri.')
 const key=versionPrefix(version.job)+version.id
 // PostgreSQL jsonb textual form may be larger than compact JSON. Preserve margin.
 if(new TextEncoder().encode(JSON.stringify(version)).length>1600000)throw Error('Bu versiya bulut hujjati uchun katta. Loyihani .m3d faylga saqlang; eski nusxalar o‘chirilmaydi.')
 const {error}=await client.from(table).insert({owner_id:id,document_key:key,revision:1,document:version})
 if(error)throw error
 if(account?.id!==id)throw Error('Hisob o‘zgardi.')
 return version
}
export const shopDocumentKey=(releaseId:string)=>{
 if(!validWorkflowId(releaseId))throw Error('Versiya identifikatori noto‘g‘ri.')
 return 'business:sex-'+releaseId
}
export async function loadWorkshopRelease(releaseId:string){
 const {id,client}=owner()
 if(!validWorkflowId(releaseId))throw Error('Etiketka noto‘g‘ri yoki eskirgan.')
 const {data,error}=await client.from('mebella_production_releases').select('release_id,document').eq('owner_id',id).eq('release_id',releaseId).maybeSingle()
 if(error)throw error
 if(account?.id!==id)throw Error('Hisob o‘zgardi.')
 if(!data||data.document?.id!==releaseId||!Array.isArray(data.document.parts))throw Error('Bu versiya hisobingizda yo‘q. Loyiha egasining hisobidan kiring; avval ZIP bulutga saqlangan bo‘lishi kerak.')
 if(new Set(data.document.parts.map((p:any)=>p.code)).size!==data.document.parts.length)throw Error('Bu versiyada takrorlangan detal kodi mavjud. QR holatini belgilash mumkin emas.')
 return data.document
}
