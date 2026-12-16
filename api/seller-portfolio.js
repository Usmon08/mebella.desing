const upstream='https://mebella-seller.vercel.app/api/projects'
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const maxSize=4*1024*1024

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  const id=new URL(req.url,'https://mebella.vercel.app').searchParams.get('id')
  const {method}=req
  const editing=method==='PUT'||method==='DELETE'
  if(editing? !idPattern.test(id||'') : id!==null||!['GET','POST'].includes(method)){
    return res.status(400).json({error:'Katalog so‘rovi noto‘g‘ri.'})
  }
  const headers={}
  let body
  if(method!=='GET'){
    const authorization=req.headers.authorization
    if(typeof authorization!=='string'||!/^Bearer [\x21-\x7e]{16,256}$/.test(authorization)){
      return res.status(401).json({error:'Joylash kalitini kiriting.'})
    }
    body=typeof req.body==='string'?req.body:JSON.stringify(req.body??{})
    if(Buffer.byteLength(body)>maxSize)return res.status(413).json({error:'Loyiha hajmi 4 MB dan oshdi.'})
    headers.Authorization=authorization
    headers['Content-Type']='application/json'
  }
  try{
    const response=await fetch(upstream+(editing?'/'+id:''),{
      method,headers,body,redirect:'error',signal:AbortSignal.timeout(20000)
    })
    const result=await response.json()
    return res.status(response.status).json(result)
  }catch{
    return res.status(502).json({error:'Seller katalogiga ulanib bo‘lmadi.'})
  }
}
