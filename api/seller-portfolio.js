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
  const modelId=/^(?:namuna-[1-3]|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/
  if(!id&&route==='models'&&method==='GET')target='/api/projects'
  if(modelId.test(id||'')&&route==='download'&&method==='GET')target='/api/projects/'+id+'/download'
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
  const headers=['models','download'].includes(route)?{}:{Authorization:authorization}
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
    const data=await response.json()
    if(route==='models'&&response.ok){if(!Array.isArray(data))return res.status(502).json({error:'Seller katalogi javobi noto‘g‘ri.'});return res.status(200).json(data.filter(row=>row.canDownload===true&&modelId.test(row.id)).map(row=>({id:row.id,title:String(row.title||'Model').slice(0,100),category:String(row.category||'').slice(0,80),store:String(row.store?.name||'MEBELLA').slice(0,100)})))}
    return res.status(response.status).json(data)
  }catch{
    return res.status(502).json({error:'Seller katalogiga ulanib bo‘lmadi.'})
  }
}
