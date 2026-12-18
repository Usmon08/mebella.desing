import {createClient} from '@supabase/supabase-js'
import {FurnitureScene} from '../src/scene/index.js'

declare const __SUPABASE_URL__:string
declare const __SUPABASE_KEY__:string

const token=new URLSearchParams(location.search).get('share')||''
const root=document.getElementById('root')!
root.innerHTML=`<main class="public-share"><header class="ps-header"><img src="/assets/brand-mark.png" alt=""><div><small>MEBELLA3D · MIJOZ KO‘RIGI</small><h1>Loyiha yuklanmoqda…</h1></div></header><section class="ps-view"><div class="ps-scene" aria-label="Mebel loyihasining 3D ko‘rinishi"></div><div class="ps-controls"><button data-view="3d" aria-pressed="true">3D</button><button data-view="front" aria-pressed="false">Olddan</button><button data-view="top" aria-pressed="false">Yuqoridan</button><button data-zoom="out" aria-label="Uzoqlashtirish">−</button><button data-zoom="in" aria-label="Yaqinlashtirish">+</button><button data-fit>To‘liq ko‘rinish</button></div></section><section class="ps-info"><p class="ps-price"></p><p class="ps-expiry"></p><p class="ps-status" role="status">3D ko‘rinish ochilmoqda…</p><label class="ps-note-label">Izoh yoki o‘zgartirish talabi<textarea maxlength="500" rows="3" placeholder="O‘lcham, rang yoki boshqa izoh"></textarea></label><div class="ps-actions"><button class="ps-approve">Loyihani tasdiqlash</button><button class="ps-change">O‘zgartirish so‘rash</button></div><small>Tasdiqlashdan oldin o‘lcham va materiallarni sotuvchi bilan yakuniy tekshiring.</small></section></main>`
const style=document.createElement('style')
style.textContent=`:root{color-scheme:light;font:15px/1.45 system-ui,sans-serif;color:#202528;background:#f3f1ec}*{box-sizing:border-box}body{margin:0}.public-share{min-height:100dvh;max-width:1100px;margin:auto;padding:clamp(12px,3vw,28px);display:grid;grid-template-rows:auto minmax(320px,58vh) auto;gap:14px}.ps-header{display:flex;align-items:center;gap:12px;padding:8px}.ps-header img{width:42px;height:42px;object-fit:contain}.ps-header small{font-size:10px;letter-spacing:.14em;color:#8a6939;font-weight:700}.ps-header h1{font-size:clamp(18px,3vw,28px);margin:2px 0}.ps-view{position:relative;min-height:320px;overflow:hidden;border:1px solid #d1cec7;border-radius:16px;background:#e9e6de;box-shadow:0 12px 40px #26201512}.ps-scene{position:absolute;inset:0}.ps-controls{position:absolute;z-index:2;bottom:12px;left:50%;transform:translateX(-50%);display:flex;gap:5px;padding:5px;background:#fffE;border:1px solid #dedbd3;border-radius:12px;box-shadow:0 4px 18px #211c1630}.ps-controls button,.ps-actions button{min-height:44px;padding:8px 12px;border:1px solid #d4d0c6;border-radius:8px;background:#fff;color:#252b2e;font-weight:600;cursor:pointer}.ps-controls button[aria-pressed=true]{background:#292e30;color:#fff}.ps-info{padding:16px;border:1px solid #dedbd3;border-radius:14px;background:#fff;box-shadow:0 8px 30px #2620150b}.ps-price{font-size:18px;font-weight:750;margin:0 0 3px}.ps-expiry,.ps-status{color:#64696c;font-size:13px;margin:3px 0}.ps-note-label{display:grid;gap:6px;margin:14px 0 10px;font-weight:650;font-size:13px}.ps-note-label textarea{width:100%;resize:vertical;border:1px solid #c9c5bc;border-radius:8px;padding:10px;font:inherit}.ps-actions{display:flex;gap:8px;flex-wrap:wrap}.ps-actions .ps-approve{background:#255d44;color:#fff;border-color:#255d44}.ps-actions .ps-change{background:#fff7e7;border-color:#e5c991}.ps-info>small{display:block;margin-top:12px;color:#73777a;font-size:11px}@media(max-width:620px){.public-share{grid-template-rows:auto 50dvh auto;padding:10px}.ps-controls{width:calc(100% - 16px);left:8px;transform:none;overflow-x:auto;justify-content:flex-start}.ps-controls button{flex:none;padding-inline:10px}.ps-actions button{flex:1}.ps-info{padding:13px}}`
document.head.append(style)

async function start(){
  if(!token||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(token))throw Error('Ulash havolasi noto‘g‘ri.')
  if(!__SUPABASE_URL__||!__SUPABASE_KEY__)throw Error('Bulut ko‘rish uchun sozlanmagan.')
  const cloud=createClient(__SUPABASE_URL__,__SUPABASE_KEY__,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data,error}=await cloud.rpc('mebella_get_client_share',{p_token:token})
  const row=Array.isArray(data)?data[0]:data
  if(row?.snapshot?.kind==='assembly-guide-v1'){
    const guide=new URL('/',location.origin)
    guide.searchParams.set('assembly',token)
    location.replace(guide.href)
    return
  }
  if(error||!row)throw Error('Havola topilmadi yoki 30 kunlik muddati tugagan.')
  const title=root.querySelector('h1')!
  title.textContent=row.project_name
  root.querySelector('.ps-price')!.textContent='Loyiha smetasi: '+new Intl.NumberFormat('uz-UZ').format(row.price_uzs||0)+' so‘m'
  root.querySelector('.ps-expiry')!.textContent='Havola muddati: '+new Date(row.expires_at).toLocaleDateString('uz-UZ')+' gacha'
  const status=root.querySelector('.ps-status')!
  const scene=new FurnitureScene(root.querySelector('.ps-scene') as HTMLElement)
  scene.update(row.snapshot);scene.setDisplay({grid:false,dimensions:false});scene.setTool('open')
  root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(button=>button.addEventListener('click',()=>{
    root.querySelectorAll('[data-view]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)))
    scene.setView(button.dataset.view)
  }))
  root.querySelector<HTMLButtonElement>('[data-zoom="in"]')!.onclick=()=>scene.zoom(1.2)
  root.querySelector<HTMLButtonElement>('[data-zoom="out"]')!.onclick=()=>scene.zoom(1/1.2)
  root.querySelector<HTMLButtonElement>('[data-fit]')!.onclick=()=>scene.resetView()
  const note=root.querySelector('textarea') as HTMLTextAreaElement
  const approve=root.querySelector<HTMLButtonElement>('.ps-approve')!
  const change=root.querySelector<HTMLButtonElement>('.ps-change')!
  const setState=(value:string)=>{
    const closed=value!=='pending'
    approve.disabled=closed;change.disabled=closed;note.disabled=closed
    status.textContent=value==='approved'?'Loyiha tasdiqlangan.':value==='changes_requested'?'O‘zgartirish talabi yuborilgan.':'Javobingizni tanlang.'
  }
  const send=async(action:'approved'|'changes_requested')=>{
    approve.disabled=true;change.disabled=true;status.textContent='Javob yuborilmoqda…'
    const {data,error}=await cloud.rpc('mebella_respond_to_client_share',{p_token:token,p_action:action,p_note:note.value.trim()})
    if(error){approve.disabled=false;change.disabled=false;status.textContent='Javob yuborilmadi. Havola muddati tugagan yoki javob avval yuborilgan.';return}
    setState(String(data||action))
  }
  approve.onclick=()=>void send('approved');change.onclick=()=>void send('changes_requested')
  setState(row.status)
  if(row.response_note)note.value=row.response_note
}
start().catch(error=>{
  root.innerHTML=`<main class="public-share"><section class="ps-info"><h1>Mijoz havolasi ochilmadi</h1><p class="ps-status"></p></section></main>`
  root.querySelector('.ps-status')!.textContent=error?.message||'Keyinroq qayta urinib ko‘ring.'
})

