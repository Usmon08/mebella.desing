import {restoreAccount} from './cloud'

async function start(){
  await restoreAccount()
  await import('../src/App')
}
start().catch(error=>{
  console.error(error)
  document.getElementById('root')!.textContent='MEBELLA3D yuklanmadi. Sahifani qayta oching.'
})
