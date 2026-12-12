import {account,storeProject} from './cloud'
import {viewerDocument} from './viewerDocument'

const stripIllegal = (name:string)=>name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').slice(0,170)

export function download(name:string,data:BlobPart){
  const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
  const link=document.createElement('a')
  link.href=url
  link.download=stripIllegal(name)
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  return link.download
}

function openFile(){
  return new Promise<{content:string;token:null}|null>((resolve,reject)=>{
    const input=document.createElement('input')
    input.type='file'
    input.accept='.m3d,.json'
    input.hidden=true
    document.body.append(input)
    input.addEventListener('cancel',()=>{input.remove();resolve(null)},{once:true})
    input.addEventListener('change',async()=>{
      const file=input.files?.[0]
      input.remove()
      if(!file){resolve(null);return}
      try {
        if(file.size>16*1024*1024)throw Error('Loyiha fayli 16 MB dan oshgan.')
        resolve({content:await file.text(),token:null})
      } catch (error) {reject(error)}
    },{once:true})
    input.click()
  })
}

async function print(name?:string){
  const title=document.title
  if(name)document.title=stripIllegal(name)
  try {
    await document.fonts.ready
    await new Promise<void>(resolve=>{
      const done=()=>{window.removeEventListener('afterprint',done);resolve()}
      window.addEventListener('afterprint',done)
      window.print()
    })
  } finally {document.title=title}
  return null
}

export const browserStudio = {
  open:openFile,
  save:async (options:Parameters<typeof storeProject>[0]) => {
    if(account)return storeProject(options)
    if(options.token)throw Error('Bulutdagi loyihani saqlash uchun hisobga kiring.')
    return {token:null,name:download(options.name+'.m3d',options.content)}
  },
  exportFile:async (name:string,content:BlobPart)=>download(name,content),
  print:()=>print(), printPdf:(name:string)=>print(name),
  customer:{
    exportHtml:async (snapshot:any)=>download(snapshot.name.slice(0,100)+'-3D.html',await viewerDocument(snapshot)),
    openMessenger:async (service:string)=>{
      window.open(service==='telegram'?'https://web.telegram.org/':'https://web.whatsapp.com/','_blank','noopener,noreferrer')
    }
  }
}
