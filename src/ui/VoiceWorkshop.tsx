import React,{useEffect,useRef,useState} from 'react'
import {Mic,MicOff} from 'lucide-react'
type Props={module?:any;part?:any;execute:(text:string)=>string;close:()=>void;otherAI?:()=>void;transcribe?:(audio:Uint8Array,mime:string)=>Promise<string>}
export function VoiceWorkshop({module,part,execute,close,otherAI,transcribe}:Props){
 const [listening,setListening]=useState(false),[message,setMessage]=useState('Mikrofonni yoqing va buyruq ayting.'),[heard,setHeard]=useState(''),[recording,setRecording]=useState(false)
 const current=useRef<any>(null),latest=useRef(execute),active=useRef(true),recorder=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),limit=useRef<any>(null),cancelled=useRef(false)
 latest.current=execute
 useEffect(()=>{active.current=true;return ()=>{active.current=false;cancelled.current=true;try{current.current?.abort()}catch{};try{if(recorder.current?.state==='recording')recorder.current.stop()}catch{};stream.current?.getTracks().forEach(t=>t.stop()); clearTimeout(limit.current)}},[])
 function consume(text:string){if(!active.current||cancelled.current)return;setHeard(text);try{setMessage(latest.current(text))}catch(e:any){setMessage(e?.message||'Buyruq bajarilmadi.')} }
 function stop(){cancelled.current=true;try{current.current?.abort()}catch{};setListening(false)}
 function listen(){
   const Engine=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
   if(!Engine){setMessage(transcribe?'Bu dasturda bevosita ovoz tanish yo‘q. Quyidagi API orqali ovoz tugmasini ishlating.':'Bu brauzer ovoz tanishni qo‘llamaydi. Chrome yoki Edge’da urinib ko‘ring.');return}
   try{
     cancelled.current=false;const listener=new Engine();current.current=listener
     listener.lang='uz-UZ';listener.interimResults=false;listener.continuous=false;listener.maxAlternatives=1
     listener.onresult=(event:any)=>{const r=event.results?.[event.resultIndex??0];if(r?.isFinal!==false)consume(String(r?.[0]?.transcript||''));}
     listener.onerror=(event:any)=>{if(!active.current||cancelled.current)return;setMessage(event.error==='not-allowed'?'Mikrofonga ruxsat bering.':'Ovozni tanib bo‘lmadi. '+(transcribe?'API orqali ovozni sinab ko‘ring.':'Qayta urinib ko‘ring.'))}
     listener.onend=()=>{if(active.current)setListening(false)}
     listener.start();setListening(true);setMessage('Tinglayapman…')
   }catch{setListening(false);setMessage('Mikrofonni yoqib bo‘lmadi.')}
 }
 async function record(){
   if(!transcribe)return
   cancelled.current=false;setMessage('Mikrofonga ruxsat so‘ralmoqda…')
   try{
     const input=await navigator.mediaDevices.getUserMedia({audio:true})
     if(!active.current){input.getTracks().forEach(t=>t.stop());return}
     stream.current=input;const r=new MediaRecorder(input);recorder.current=r;const chunks:Blob[]=[]
     r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
     r.onstop=async()=>{clearTimeout(limit.current);input.getTracks().forEach(t=>t.stop());if(!active.current)return;setRecording(false);if(cancelled.current)return;
       setMessage('Ovoz matnga o‘girilmoqda…');try{const blob=new Blob(chunks,{type:r.mimeType});consume(await transcribe(new Uint8Array(await blob.arrayBuffer()),r.mimeType))}catch(e:any){if(active.current)setMessage(e?.message||'Ovozni tanib bo‘lmadi.')}
     }
     r.start();setRecording(true);setMessage('Gapiring. Tugagach “Yuborish” ni bosing.');limit.current=setTimeout(()=>{if(r.state==='recording')r.stop()},15000)
   }catch{setMessage('Mikrofonga ruxsat berilmadi yoki ovozni yozib bo‘lmadi.')}
 }
 return <div className="scrim"><section className="dialog voice-workshop" role="dialog" aria-modal="true" aria-labelledby="voice-workshop-title"><header><h2 id="voice-workshop-title">Ovozli AI Usta</h2><button onClick={close}>Yopish</button></header>
 <div className="dialog-body"><p className="voice-target">{module?module.name:'Modul tanlanmagan'}{part?' / '+part.name:''}</p>
 <p>AI ovozdagi aniq buyruqni konstruktorda bajaradi. Matn yozish shart emas. Bajarilgan amalni «orqaga qaytar» deb bekor qiling.</p>
 <div className="voice-controls"><button className="primary" disabled={recording} onClick={listening?stop:listen}>{listening?<><MicOff size={18}/> To‘xtatish</>:<><Mic size={18}/> Mikrofonni yoqish</>}</button>
 {transcribe&&<><small>API orqali ovozni tanish internet va o‘zingiz ulangan API kalitini ishlatadi; so‘rov pullik bo‘lishi mumkin.</small><button className="outline" disabled={listening} onClick={recording?()=>recorder.current?.stop():record}>{recording?'Yuborish':'API orqali ovoz'}</button></>}
 </div><div className="voice-readout" role="status">{heard&&<p><b>Eshitildi:</b> {heard}</p>}<p>{message}</p></div>
 <ul><li>Erkin modul yarat</li><li>Yotiq detal qo‘sh</li><li>Detal 2 ni tanla</li><li>Detal enini 650 mm qil</li><li>Detal bo‘yini 700 mm qil</li><li>Detal chuqurligini 500 mm qil</li><li>600 mm pastki shkaf qo‘sh</li><li>Orqaga qaytar</li></ul>
 {otherAI&&<button className="outline" onClick={otherAI}>Boshqa AI vositalari</button>}
 </div></section></div>
}
