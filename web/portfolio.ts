const site='https://mebella-seller.vercel.app'
let sessionKey=''

async function request(method:string,{id,key,...payload}:Record<string,any>={}){
  const mutation=method!=='GET'
  const entered=typeof key==='string'?key.trim():''
  const token=entered||sessionKey
  if(mutation&&!/^[\x21-\x7e]{16,256}$/.test(token))throw Error('Joylash kalitini kiriting.')
  const headers:Record<string,string>={}
  let body:string|undefined
  if(mutation){
    headers.Authorization='Bearer '+token
    headers['Content-Type']='application/json'
    body=JSON.stringify(payload)
    if(new TextEncoder().encode(body).length>4*1024*1024)throw Error('Loyiha hajmi 4 MB dan oshdi.')
  }
  let response:Response
  try{
    response=await fetch('/api/seller-portfolio'+(id?'?id='+encodeURIComponent(id):''),{
      method,headers,body,signal:AbortSignal.timeout(25000)
    })
  }catch{throw Error('Seller katalogiga ulanib bo‘lmadi.')}
  const result=await response.json().catch(()=>null)
  if(!response.ok||(mutation?!result?.id:!Array.isArray(result)))throw Error(result?.error||'Katalog so‘rovini bajarib bo‘lmadi.')
  if(mutation&&entered)sessionKey=entered
  return result
}

export const portfolio={
  hasKey:async()=>Boolean(sessionKey),
  open:async(id?:string)=>{window.open(id?site+'/?model='+encodeURIComponent(id):site,'_blank','noopener,noreferrer')},
  list:async()=>(await request('GET')).filter((row:{id:string})=>/^[a-f0-9-]{36}$/.test(row.id)),
  publish:async(arg:Record<string,any>)=>(await request('POST',arg)).id,
  update:(arg:Record<string,any>)=>request('PUT',arg),
  remove:(arg:Record<string,any>)=>request('DELETE',arg)
}
