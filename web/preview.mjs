import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname, resolve, sep} from 'node:path'

const port = Number(process.env.PORT || 4173)
const root = resolve('dist')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'}
createServer(async (request,response)=>{
  try {
    const path = decodeURIComponent(new URL(request.url,'http://localhost').pathname)
    const file = resolve(root,'.'+(path==='/'?'/index.html':path))
    if (!file.startsWith(root+sep) || !types[extname(file)]) throw Error()
    const data = await readFile(file)
    response.writeHead(200,{'Content-Type':types[extname(file)]}).end(data)
  } catch {response.writeHead(404).end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
