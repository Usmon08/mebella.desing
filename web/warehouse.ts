import {account,cloud,storageKey} from './cloud'

export type WarehouseKind='materials'|'offcuts'|'hardware'
const kinds:WarehouseKind[]=['materials','offcuts','hardware']
const legacyKeys={materials:'mebella.materialStock.1',offcuts:'mebel3d.workshop.stock.v1',hardware:'mebel3d.hardwareStock.1'}
const empty=(kind:WarehouseKind):any=>kind==='materials'?{items:{},reservations:{}}:kind==='offcuts'?{pieces:[],cuts:[]}:{}
type Row={owner_id:string;kind:WarehouseKind;revision:number;document:any;updated_at?:string}
const rows=new Map<WarehouseKind,Row>(),ready=new Set<WarehouseKind>()
const queues=new Map<WarehouseKind,Promise<any>>()
let owner='',status='Ombor bulutdan yuklanmoqda…',pending=0
export const warehouseStatus=()=>({message:status,busy:pending>0,ready:ready.size===3})
function notify(){window.dispatchEvent(new Event('warehouse-status'))}
function cacheKey(kind:WarehouseKind){return storageKey('mebella.warehouse.cache.1.'+kind)}
function parse(key:string,fallback:any){const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback}
function checkOwner(){
 if(!account||!cloud)throw Error('Ombor uchun hisobga kiring.')
 if(owner!==account.id){owner=account.id;rows.clear();ready.clear()}
 return owner
}
export function warehouseRevision(kind:WarehouseKind){return rows.get(kind)?.revision||0}
export function readWarehouse(kind:WarehouseKind){
 let row=rows.get(kind)
 if(row?.owner_id!==account?.id)row=undefined
 if(!row){try{const cached=parse(cacheKey(kind),null);if(cached?.owner_id===account?.id)row=cached}catch{}}
 let doc:any
 if(row)doc=structuredClone(row.document)
 else {try{doc=parse(storageKey(legacyKeys[kind]),empty(kind))}catch{doc=empty(kind)}}
 return kind==='hardware'?doc:{...doc,rev:row?.revision??doc.rev??0}
}
function accept(row:Row,expectedOwner:string){
 if(account?.id!==expectedOwner||row.owner_id!==expectedOwner)throw Error('Hisob o‘zgardi. Sahifani qayta oching.')
 rows.set(row.kind,row);ready.add(row.kind)
 // Keep pre-cloud localStorage records untouched as the migration backup.
 try{localStorage.setItem(cacheKey(row.kind),JSON.stringify(row))}catch{status='Bulut saqlandi. Qurilma keshini saqlab bo‘lmadi.'}
 window.dispatchEvent(new CustomEvent('warehouse-updated',{detail:{kind:row.kind}}))
 if(row.kind==='offcuts')window.dispatchEvent(new Event('stock-updated'))
}
function serialized<T>(kind:WarehouseKind,action:()=>Promise<T>):Promise<T>{
 const prior=queues.get(kind)||Promise.resolve()
 const next=prior.catch(()=>{}).then(async()=>{
  const run=async()=>{pending++;notify();try{return await action()}finally{pending--;notify()}}
  return navigator.locks?navigator.locks.request(storageKey('mebella.warehouse.lock.'+kind),run):run()
 })
 queues.set(kind,next);return next
}
async function fetchRow(kind:WarehouseKind,expectedOwner:string){
 const {data,error}=await cloud!.from('mebella_warehouse').select('owner_id,kind,revision,document,updated_at').eq('owner_id',expectedOwner).eq('kind',kind).maybeSingle()
 if(error)throw error
 return data as Row|null
}
function documentFor(kind:WarehouseKind,value:any){
 const copy=structuredClone(value)
 if(kind!=='hardware')delete copy.rev
 if(!copy||typeof copy!=='object'||Array.isArray(copy))throw Error('Ombor ma’lumoti noto‘g‘ri.')
 return copy
}
async function fetchOrSeed(kind:WarehouseKind,expectedOwner:string){
 let row=await fetchRow(kind,expectedOwner)
 if(!row){
  const raw=localStorage.getItem(storageKey(legacyKeys[kind]))
  const legacy=documentFor(kind,raw?JSON.parse(raw):empty(kind))
  const populated=kind==='materials'?Object.keys(legacy.items||{}).length||Object.keys(legacy.reservations||{}).length:kind==='offcuts'?(legacy.pieces?.length||legacy.cuts?.length):Object.keys(legacy).length
  if(!populated){row={owner_id:expectedOwner,kind,revision:0,document:empty(kind)};accept(row,expectedOwner);return row}
  const {data,error}=await cloud!.rpc('mebella_save_warehouse',{p_kind:kind,p_expected_revision:0,p_document:legacy}).single()
  if(error){if(error.message.includes('WAREHOUSE_CONFLICT'))row=await fetchRow(kind,expectedOwner);else throw error}
  else row=data as Row
 }
 if(!row)throw Error('Ombor yuklanmadi.')
 accept(row,expectedOwner);return row
}
export async function refreshWarehouse(){
 const expectedOwner=checkOwner()
 const results=await Promise.allSettled(kinds.map(kind=>serialized(kind,()=>fetchOrSeed(kind,expectedOwner))))
 const failed=results.find(r=>r.status==='rejected') as PromiseRejectedResult|undefined
 status=failed?'Ombor bulutga ulanmagan. Internetni tekshirib «Yangilash»ni bosing.':'Ombor bulut bilan sinxronlandi.';notify()
 if(failed)throw failed.reason
}
export async function saveWarehouse(kind:WarehouseKind,revision:number,document:any){
 const expectedOwner=checkOwner()
 return serialized(kind,async()=>{
  if(!ready.has(kind))throw Error('Ombor hali bulutdan yuklanmagan. Avval «Yangilash»ni bosing.')
  if(!navigator.onLine)throw Error('Internet yo‘q. O‘zgarish bulutga saqlanmadi.')
  const {data,error}=await cloud!.rpc('mebella_save_warehouse',{p_kind:kind,p_expected_revision:revision,p_document:documentFor(kind,document)}).single()
  if(error){
   if(error.message.includes('WAREHOUSE_CONFLICT')){
    const latest=await fetchRow(kind,expectedOwner);if(latest)accept(latest,expectedOwner)
    status='Ombor boshqa qurilmada yangilangan. Yangi qoldiqni tekshiring.';notify()
    throw Error('Ombor boshqa qurilmada yangilangan. Kiritgan qiymatlaringiz yuborilmadi. «Yangilash»ni bosib yangi qoldiqni ko‘ring.')
   }
   status='Ombor bulutga saqlanmadi. Qayta urinib ko‘ring.';notify();throw error
  }
  accept(data as Row,expectedOwner);status='Ombor bulutga saqlandi.';notify()
  return readWarehouse(kind)
 })
}
let started=false
export function startWarehouseRefresh(){
 if(started)return;started=true
 const refresh=()=>{if(document.visibilityState==='visible'&&navigator.onLine&&pending===0)void refreshWarehouse().catch(()=>{})}
 window.addEventListener('focus',refresh);window.addEventListener('online',refresh)
 document.addEventListener('visibilitychange',refresh)
 window.setInterval(refresh,30000)
}
