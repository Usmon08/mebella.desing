import React,{useEffect,useState} from 'react'
import {assistantCatalog,assistantProject,assistantContext} from '../store/assistantProject'
import {UstaRobot,moods,type RobotMood} from './UstaRobot'
import {assistantHeaders} from '../../web/cloud'
import {previewAssistantAction} from '../core/assistantActions.js'
import {createProjectModule,nextPosition} from '../store/project'

type Mode='design'|'variants'|'advice'|'search'|'actions'
type Source={url:string,title:string}
const modes:Record<Mode,string>={design:'Loyiha yaratish',variants:'3 xil loyiha',advice:'Mebel maslahati',search:'Narx va do‘konlar',actions:'Loyihada amal bajarish'}
const variantBriefs=[
  ['Tejamkor','Oddiy materiallar va kamroq murakkab furnitura bilan ishlab chiqarish oson bo‘lgan tejamkor variant yarat.'],
  ['Qulay','Saqlash joyi, ish maydoni va kundalik foydalanish qulayligini ustun qo‘ygan variant yarat.'],
  ['Premium','Boshqacha kompozitsiya, sifatli ko‘rinish va funksional detallarga urg‘u bergan premium variant yarat.']
] as const
const desktop=()=> (window as any).studio?.assistant
let webKey=''
async function imageData(file:File){
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)
    throw Error('20 MB gacha bo‘lgan JPG, PNG yoki WebP suratni tanlang.')
  const bitmap=await createImageBitmap(file)
  try{
    const ratio=Math.min(1,1500/Math.max(bitmap.width,bitmap.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio))
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
    canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/jpeg',0.85)
  }finally{bitmap.close()}
}
export function AssistantDialog({close,onCreate,project,initialMode='design',initialPrompt='',robotMood='help',onRobotMood,selectedId,onApplyAction}:{selectedId?:string,onApplyAction:(preview:any)=>boolean,robotMood?:RobotMood;onRobotMood?:(mood:RobotMood)=>void;close:()=>void,onCreate:(p:any,keepOpen?:boolean)=>void,project:any,initialMode?:Mode,initialPrompt?:string}){
  const [mode,Mode]=useState<Mode>(initialMode),[prompt,Prompt]=useState(initialPrompt),[picture,Picture]=useState<File>()
  const [key,Key]=useState(''),[configured,Configured]=useState(Boolean(webKey)),[busy,Busy]=useState(false)
  const [error,ErrorText]=useState(''),[answer,Answer]=useState(''),[sources,Sources]=useState<Source[]>([])
  const [actionPreview,ActionPreview]=useState<any>(null)
  const [draft,Draft]=useState<ReturnType<typeof assistantProject>>()
  const [variantDrafts,VariantDrafts]=useState<{label:string;draft:ReturnType<typeof assistantProject>}[]>([])
  useEffect(()=>{
    const check=desktop()?desktop().status():fetch('/api/assistant').then(async response=>{
      const result=await response.json()
      if(!response.ok)throw Error(result.error||'AI xizmati sozlanmagan.')
      return Boolean(result.configured)
    })
    check.then(Configured).catch(e=>ErrorText(String(e.message||e)))
  },[])
  function clear(){ActionPreview(null);ErrorText('');Answer('');Sources([]);Draft(undefined);VariantDrafts([])}
  async function saveKey(remove=false){
    ErrorText('')
    const next=remove?'':key.trim()
    if (!remove&&!/^sk-[A-Za-z0-9_-]{20,300}$/.test(next)){ErrorText('OpenAI API kalitini tekshiring.');return}
    Busy(true)
    try{
      if(desktop())await desktop().setKey(next)
      else webKey=next
      Configured(Boolean(next));Key('')
    }catch(e){ErrorText(String((e as Error).message||e))}
    finally{Busy(false)}
  }
  async function run(event:React.FormEvent){
    event.preventDefault()
    clear();if(mode==='actions'){const result=previewAssistantAction(prompt,project,selectedId,createProjectModule,nextPosition);if(result.error)ErrorText(result.error);else{ActionPreview(result);onRobotMood?.('measure')}return}
    Busy(true);onRobotMood?.(mode==='design'||mode==='variants'?'design':mode==='search'?'measure':'help')
    try{
      const input:any={mode:mode==='variants'?'design':mode,prompt:prompt.trim(),context:assistantContext(project)}
      if(mode==='design'||mode==='variants'){
        input.catalog=assistantCatalog()
        if(picture)input.image=await imageData(picture)
      }
      if(mode==='variants'){
        if(!prompt.trim())throw Error('Uch variant uchun xona o‘lchami va istaklaringizni yozing.')
        const create=async([label,direction]:typeof variantBriefs[number])=>{
          const variantInput:any={...input,prompt:`${input.prompt}\n\n${direction} Qolgan variantlardan boshqa modul tarkibi yoki joylashuv tanla. Variant nomi: ${label}.`}
          for(let attempt=0;attempt<2;attempt++){
            let result:any
            if(desktop())result=await desktop().ask(variantInput)
            else{const response=await fetch('/api/assistant',{method:'POST',headers:await assistantHeaders(),body:JSON.stringify(variantInput)});result=await response.json().catch(()=>null);if(!response.ok||!result)throw Error(result?.error||'AI javob bermadi.')}
            try{return {label,draft:assistantProject(result.draft)}}
            catch(cause){if(attempt)throw cause;variantInput.feedback=String((cause as Error).message||cause).slice(0,900)}
          }
          throw Error('Variant yaratilmagan.')
        }
        const results=await Promise.allSettled(variantBriefs.map(create))
        const ready=results.filter((row):row is PromiseFulfilledResult<{label:string;draft:ReturnType<typeof assistantProject>}>=>row.status==='fulfilled').map(row=>row.value)
        VariantDrafts(ready);if(ready.length)onRobotMood?.('ready')
        if(ready.length!==3)ErrorText(`${ready.length} ta variant tayyor. Qolganlari uchun so‘rovni qayta yuboring.`)
        return
      }
      for(let attempt=0;attempt<2;attempt++){
        let result
        if(desktop())result=await desktop().ask(input)
        else{
          const response=await fetch('/api/assistant',{method:'POST',headers:await assistantHeaders(),body:JSON.stringify(input)})
          result=await response.json().catch(()=>null)
          if(!response.ok||!result)throw Error(result?.error||'AI xizmati javob bermadi.')
        }
        if(mode!=='design'){Answer(result.answer);Sources(result.sources);onRobotMood?.('ready');break}
        try{Draft(assistantProject(result.draft));onRobotMood?.('ready');break}
        catch(cause){
          if(attempt)throw cause
          input.feedback=String((cause as Error).message||cause).slice(0,900)
        }
      }
    }catch(e){ErrorText(String((e as Error).message||e).replace(/^Error invoking remote method '[^']+': Error: /,''))}
    finally{Busy(false)}
  }
  return <div className="scrim"><section className="dialog workshop-stock v5-assistant-dialog" role="dialog" aria-modal="true" aria-labelledby="assistant-title">
    <header><h2 id="assistant-title">Mebel AI yordamchi</h2><button disabled={busy} onClick={close}>Yopish</button></header>
    <div className="dialog-body workshop-form">
      <div className="v5-assistant-intro"><UstaRobot mood={robotMood} bubble/><div><small>MEBELLA · AI USTA</small><h3>Salom, usta!</h3><p>Loyiha tuzish, mebel bo‘yicha maslahat va mahsulot qidirishda yordam beraman.</p></div></div>
      <div className="usta-state-picker" role="group" aria-label="Robot animatsiyalari">{(Object.keys(moods) as RobotMood[]).map(mood=><button type="button" key={mood} disabled={busy} aria-pressed={robotMood===mood} onClick={()=>onRobotMood?.(mood)}>{moods[mood].label}</button>)}</div>
      {desktop()?<details open={!configured}>
        <summary>OpenAI API kaliti {configured?'· ulangan':''}</summary>
        <p>Kalit Windows’da shifrlab saqlanadi.</p>
        <label>API kaliti <input type="password" autoComplete="off" value={key} onChange={e=>Key(e.target.value)} disabled={busy}/></label>
        <button type="button" disabled={busy||!key.trim()} onClick={()=>saveKey()}>Kalitni ulash</button>
        {configured&&<button type="button" disabled={busy} onClick={()=>saveKey(true)}>Kalitni uzish</button>}
      </details>:<p>{configured?'Veb saytdagi AI xizmati tayyor.':'Sayt AI kaliti sozlanmagan. Administrator OpenAI kalitini Vercel’da OPENAI_API_KEY nomi bilan ulashi kerak.'}</p>}
      <div className="seg" role="group" aria-label="AI vazifasi">{Object.entries(modes).map(([id,label])=><button key={id} type="button" aria-pressed={mode===id} disabled={busy} onClick={()=>{Mode(id as Mode);Picture(undefined);clear();onRobotMood?.(id==='design'||id==='variants'?'design':id==='search'?'measure':'help')}}>{label}</button>)}</div>
      <form onSubmit={run}>
        <label htmlFor="assistant-prompt">{mode==='design'||mode==='variants'?'Xona o‘lchami, oshxona shakli va istaklaringiz':mode==='search'?'Mahsulot, shahar va o‘lcham':mode==='actions'?'Bitta buyruq yozing':'Mebel bo‘yicha savolingiz'}</label>
        <textarea id="assistant-prompt" rows={4} maxLength={3000} value={prompt} onChange={e=>{Prompt(e.target.value);if(mode==='actions')clear()}} disabled={busy} placeholder={mode==='design'?'Masalan: 3,6 × 2,8 m oshxona, L shakl, rakovina chapda, pech va 4 tortma, oq fasad, eman korpus. Shift 2,7 m.':mode==='actions'?'Masalan: enini 700 mm qil':'Savolingizni yozing...'}/>
        {(mode==='design'||mode==='variants')&&<label>Surat (ixtiyoriy) <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{Picture(e.target.files?.[0]);clear()}}/></label>}
        <button type="submit" className="primary" disabled={busy||(mode!=='actions'&&!configured)||(!prompt.trim()&&!(mode==='design'&&picture))}>{busy?'Bajarilmoqda…':mode==='variants'?'3 variant yaratish':mode==='design'?'3D loyihani yaratish':mode==='search'?'Internetdan qidirish':mode==='actions'?'Natijani ko‘rish':'So‘rash'}</button>
      </form>
      {mode==='actions'&&<small>Bu rejim bepul va lokal ishlaydi. Bir vaqtning o‘zida bitta tahrir: oldindan ko‘rish, so‘ng tasdiqlash. AI API'ga so‘rov yuborilmaydi.</small>}
      {error&&<p role="alert">{error}</p>}
      {mode==='actions'&&actionPreview&&<section className="property-set" aria-label="Amalni oldindan ko‘rish"><h3>Taklif qilinadigan amal</h3>
        <p>{actionPreview.label}</p><p>Loyiha hali o‘zgarmagan. O‘lcham, raskroy va presadkani keyin tekshiring.</p>
        <button type="button" className="primary" onClick={()=>{if(onApplyAction(actionPreview)){ActionPreview(null);Prompt('');onRobotMood?.('ready')}}}>Tasdiqlash va bajarish</button>
        <button type="button" onClick={()=>ActionPreview(null)}>Bekor qilish</button>
      </section>}
      {answer&&<div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{answer}</div>}
      {!!sources.length&&<ul>{sources.map(s=><li key={s.url}>{desktop()?<button type="button" onClick={()=>desktop().openSource(s.url).catch(()=>ErrorText('Manbani ochib bo‘lmadi.'))}>{s.title}</button>:<a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>}</li>)}</ul>}
      {draft&&<section>
        <h3>{draft.project.name}</h3>
        <p>{draft.project.modules.length} modul · {draft.project.room.w} × {draft.project.room.d} mm</p>
        <ul>{[...draft.warnings,...draft.notes].map((note,i)=><li key={i}>{note}</li>)}</ul>
        <button type="button" className="primary" onClick={()=>onCreate(draft.project)}>Konstruktorda ochish</button>
      </section>}
      {!!variantDrafts.length&&<div className="assistant-variants">{variantDrafts.map(({label,draft})=><section key={label}><h3>{label} · {draft.project.name}</h3><p>{draft.project.modules.length} modul · {draft.project.room.w} × {draft.project.room.d} mm</p><ul>{[...draft.warnings,...draft.notes].slice(0,5).map((note,i)=><li key={i}>{note}</li>)}</ul><button type="button" className="primary" onClick={()=>onCreate(draft.project,true)}>{label} variantni konstruktorda ochish</button></section>)}</div>}
    </div>
  </section></div>
}

