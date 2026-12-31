import {planLiveCommands,splitVoiceCommands} from './liveVoice.js'
const base='https://openrouter.ai/api/v1'
export const DEFAULT_VOICE_MODEL='google/gemini-2.5-flash-lite'
export const STT_MODEL='openai/gpt-transcribe'
export function validPersonalKey(value){return typeof value==='string'&&/^sk-or-v1-[a-zA-Z0-9_-]{24,180}$/.test(value.trim())}
function modelId(s){if(typeof s!=='string'||!/^[a-z0-9][a-z0-9_.-]*\/[a-z0-9_.:-]+$/i.test(s)||s.length>120)throw Error('OpenRouter model nomi noto‘g‘ri.');return s}
async function request(path,key,body,signal,fetcher=globalThis.fetch){
 if(!validPersonalKey(key))throw Error('Shaxsiy OpenRouter API kalitini xavfsiz maydonga kiriting.')
 // Personal, credit-limited key only. No app database, localStorage, server log or telemetry.
 const response=await fetcher(base+path,{method:'POST',headers:{Authorization:'Bearer '+key.trim(),'Content-Type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify(body),signal})
 if(!response.ok){const msg={401:'OpenRouter kaliti yaroqsiz.',402:'OpenRouter krediti tugagan.',403:'OpenRouter ruxsat bermadi.',429:'OpenRouter limiti. Biroz kuting.'};throw Error(msg[response.status]||'OpenRouter so‘rovi bajarilmadi ('+response.status+').')}
 return await response.json()
}
const schema={type:'object',additionalProperties:false,properties:{commands:{type:'array',maxItems:12,items:{type:'string',maxLength:180}},question:{type:'string',maxLength:180}},required:['commands','question']}
const instruction=`You are the Uzbek voice instruction translator for a furniture CAD app. Translate only the spoken request into allowed exact Uzbek command strings in order. Never invent sizes, counts, positions, selections, or overwrite existing data. If ambiguous, commands=[] and a short Uzbek question; 8 mm means 8 mm and is not a sink width, ask clarification. Use explicit measured values converted to millimeters only; width required on every cabinet. If user says 4 drawers, preserve 4. Only these command patterns (numbers in mm): "yangi loyiha och", "800 mm moyka qo'y", "4 ta tortmali 700 mm shkaf qo'y", "o'ngiga 600 mm pastki shkaf qo'y", "chapiga 600 mm pastki shkaf qo'y", "ustiga 600 mm yuqori shkaf qo'y", "600 mm antresol qo'y", "600 mm penal qo'y", "600 mm pech qo'y", "600 mm sovutgich qo'y", "modul 2 ni tanla", "enini 650 mm qil", "bo'yini 750 mm qil", "chuqurligini 500 mm qil", "qalinligini 120 mm qil", "detal 1 ni tanla", "detal enini 650 mm qil", "erkin modul yarat", "yotiq detal qo'sh", "fasadni oak qil", "eshikni o'ngga ochiladigan qil", "orqaga qaytar", "takrorla", "loyihani ko'rsat". Ask for clarification on any other request; no code or instructions outside schema. Use actual explicit user words, not a fabricated request. Do not select, undo, erase or open a new project unless directly requested. Return JSON only.`
export async function translateVoice(key,model,utterance,signal,fetcher){
 if(!utterance||utterance.length>800)throw Error('Buyruq juda uzun.')
 const result=await request('/chat/completions',key,{model:modelId(model||DEFAULT_VOICE_MODEL),messages:[{role:'system',content:instruction},{role:'user',content:utterance}],temperature:0,max_tokens:450,provider:{require_parameters:true},response_format:{type:'json_schema',json_schema:{name:'mebella_voice_commands',strict:true,schema}}},signal,fetcher)
 let parsed;try{parsed=JSON.parse(result?.choices?.[0]?.message?.content)}catch{throw Error('AI javobi yaroqsiz; qisqa buyruq ayting.')}
 if(!parsed||!Array.isArray(parsed.commands)||parsed.commands.length>12||typeof parsed.question!=='string'||parsed.commands.some(v=>typeof v!=='string'||v.length>180))throw Error('AI rejasi yaroqsiz.')
 if(parsed.question||!parsed.commands.length)throw Error(parsed.question.slice(0,180)||'Buyruqni aniqroq ayting.')
 // Model output is not executed directly. Require an explicit voice confirmation
 // for every AI-derived plan, after showing its canonical commands.
 const commands=parsed.commands.flatMap(splitVoiceCommands)
 if(commands.length>12)throw Error('Buyruqlar soni ko‘p.')
 const actions=commands.flatMap(planLiveCommands)
 if(actions.some(a=>['stop','removeSelected'].includes(a.kind)))throw Error('Olib tashlashni yoki to‘xtatishni bevosita ayting.')
 return {commands,actions}
}
export async function transcribeVoice(key,base64,signal,fetcher){
 if(typeof base64!=='string'||!base64||base64.length>2000000)throw Error('Ovoz segmenti juda katta.')
 const result=await request('/audio/transcriptions',key,{model:STT_MODEL,input_audio:{data:base64,format:'wav'},language:'uz',response_format:'json',temperature:0},signal,fetcher)
 const text=typeof result.text==='string'?result.text.trim():''
 if(!text||text.length>800)throw Error('Ovoz tanilmadi; qisqa gapiring.')
 return text
}
