const origin='https://mebella-seller.vercel.app'
const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const maxSize=4*1024*1024

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  const query=new URL(req.url,'https://mebella.vercel.app').searchParams
  const route=query.get('route')
  const id=query.get('id')
  const {method}=req
  let target
  if(!id&&route==='store'&&['GET','PUT','DELETE'].includes(method))target='/api/store'
  if(!id&&route==='mine'&&method==='GET')target='/api/store/projects'
  if(!id&&route==='connect'&&method==='POST')target='/api/store/connect'
  if(!id&&route==='projects'&&method==='POST')target='/api/projects'
  if(idPattern.test(id||'')&&route==='projects'&&['PUT','DELETE'].includes(method))target='/api/projects/'+id
  if(idPattern.test(id||'')&&route==='feedback'&&method==='GET')target='/api/store/projects/'+id+'/feedback'
  if(!target)return res.status(400).json({error:'Katalog so‘rovi noto‘g‘ri.'})
  const authorization=req.headers.authorization
  if(typeof authorization!=='string'||!/^Bearer [\w.-]{30,8192}$/.test(authorization)){
    return res.status(401).json({error:'Mebella 3D hisobingizga kiring.'})
  }
  const headers={Authorization:authorization}
  let body
  if(method!=='GET'){
    body=typeof req.body==='string'?req.body:JSON.stringify(req.body??{})
    if(Buffer.byteLength(body)>maxSize)return res.status(413).json({error:'Loyiha hajmi 4 MB dan oshdi.'})
    headers['Content-Type']='application/json'
  }
  try{
    const response=await fetch(origin+target,{
      method,headers,body,redirect:'error',signal:AbortSignal.timeout(20000)
    })
    return res.status(response.status).json(await response.json())
  }catch{
    return res.status(502).json({error:'Seller katalogiga ulanib bo‘lmadi.'})
  }
}
