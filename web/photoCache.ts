const DB_NAME='mebella-photo-cache-v1'
const STORE_NAME='latest-photo'

type SavedPhoto={id:string;image:string;savedAt:number}

function openDatabase():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined')return reject(Error('IndexedDB unavailable'))
    const request=indexedDB.open(DB_NAME,1)
    request.onupgradeneeded=()=>{
      if(!request.result.objectStoreNames.contains(STORE_NAME))
        request.result.createObjectStore(STORE_NAME,{keyPath:'id'})
    }
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error||Error('Photo cache unavailable'))
  })
}

export async function readSavedPhoto(userId:string):Promise<SavedPhoto|null>{
  const db=await openDatabase()
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE_NAME,'readonly')
      const request=tx.objectStore(STORE_NAME).get(userId)
      request.onsuccess=()=>resolve(request.result||null)
      request.onerror=()=>reject(request.error||Error('Photo cache read failed'))
    })
  }finally{db.close()}
}

export async function savePhoto(userId:string,image:string):Promise<void>{
  const db=await openDatabase()
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(STORE_NAME,'readwrite')
      tx.objectStore(STORE_NAME).put({id:userId,image,savedAt:Date.now()} satisfies SavedPhoto)
      tx.oncomplete=()=>resolve()
      tx.onerror=()=>reject(tx.error||Error('Photo cache write failed'))
      tx.onabort=()=>reject(tx.error||Error('Photo cache write aborted'))
    })
  }finally{db.close()}
}

export async function forgetPhoto(userId:string):Promise<void>{
  const db=await openDatabase()
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(STORE_NAME,'readwrite')
      tx.objectStore(STORE_NAME).delete(userId)
      tx.oncomplete=()=>resolve()
      tx.onerror=()=>reject(tx.error||Error('Photo cache delete failed'))
      tx.onabort=()=>reject(tx.error||Error('Photo cache delete aborted'))
    })
  }finally{db.close()}
}
