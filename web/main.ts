import {createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {CloudDialog} from './CloudDialog'
import {account,restoreAccount} from './cloud'
import {allowEditor} from './billing'

async function start(){
  await restoreAccount()
  if(!account){
    createRoot(document.getElementById('root')!).render(createElement(CloudDialog,{
      authOnly:true,close:()=>{},importFile:()=>{},downloadFile:()=>{},onOpen:()=>{}
    }))
    return
  }
  if(await allowEditor())await import('../src/App')
}
start().catch(error=>{
  console.error(error)
  document.getElementById('root')!.textContent='MEBELLA3D yuklanmadi. Sahifani qayta oching.'
})

