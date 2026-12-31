// Local voice activity detection: the microphone opens only during explicit live
// sessions, no silent-audio API uploads, stop/visibility change ends capture.
export function encodeWav(chunks,sampleRate){
 const original=chunks.reduce((n,c)=>n+c.length,0),rate=16000,total=Math.floor(original*rate/sampleRate)
 const floats=new Float32Array(original);let offset=0;for(const chunk of chunks){floats.set(chunk,offset);offset+=chunk.length}
 const b=new ArrayBuffer(44+total*2),view=new DataView(b)
 const label=(i,s)=>{for(let k=0;k<s.length;k++)view.setUint8(i+k,s.charCodeAt(k))}
 label(0,'RIFF');view.setUint32(4,b.byteLength-8,true);label(8,'WAVE');label(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);label(36,'data');view.setUint32(40,total*2,true)
 for(let i=0;i<total;i++){let p=i*sampleRate/rate,ix=Math.floor(p),f=p-ix,s=(floats[ix]||0)*(1-f)+(floats[ix+1]||0)*f;s=Math.max(-1,Math.min(1,s));view.setInt16(44+2*i,s<0?s*32768:s*32767,true)}
 const bytes=new Uint8Array(b);let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str)
}
export async function startVoiceCapture(onClip,onState,shouldContinue){
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
 if(!Audio||!navigator.mediaDevices?.getUserMedia)throw Error('Mikrofon bu qurilmada qo‘llanmaydi.')
 const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
 if(!shouldContinue()){stream.getTracks().forEach(t=>t.stop());return ()=>{}}
 let ctx,source,processor,sink,stopped=false
 const stop=()=>{if(stopped)return;stopped=true;try{processor?.disconnect();source?.disconnect();sink?.disconnect()}catch{};stream.getTracks().forEach(t=>t.stop());void ctx?.close().catch(()=>{})}
 try{
  ctx=new Audio();await ctx.resume();if(!shouldContinue()){stop();return stop}
  source=ctx.createMediaStreamSource(stream);processor=ctx.createScriptProcessor(2048,1,1);sink=ctx.createGain();sink.gain.value=0;source.connect(processor);processor.connect(sink);sink.connect(ctx.destination)
  let chunks=[],pre=[],voiceTime=0,silence=0,elapsed=0,busy=false,noise=.008
  processor.onaudioprocess=event=>{
   if(stopped||busy||!shouldContinue())return
   const input=event.inputBuffer.getChannelData(0);let sum=0;for(const v of input)sum+=v*v
   const rms=Math.sqrt(sum/input.length),dt=input.length/ctx.sampleRate,threshold=Math.max(.014,noise*2.8)
   const speaking=rms>threshold
   if(!chunks.length&&!speaking){noise=noise*.985+rms*.015;pre.push(new Float32Array(input));if(pre.length*dt>.3)pre.shift();return}
   if(!chunks.length){chunks=pre;pre=[];onState('Gapiryapsiz…')}
   chunks.push(new Float32Array(input));elapsed+=dt;if(speaking){voiceTime+=dt;silence=0}else silence+=dt
   if(silence>.8||elapsed>=12){
    const captured=chunks,duration=voiceTime;chunks=[];pre=[];voiceTime=0;silence=0;elapsed=0
    if(duration<.23){onState('Tinglayapman…');return}
    busy=true;onState('Ovoz tanilmoqda…')
    Promise.resolve().then(()=>onClip(encodeWav(captured,ctx.sampleRate))).catch(()=>{}).finally(()=>{busy=false;if(shouldContinue())onState('Tinglayapman…')})
   }
  }
  onState('Tinglayapman…');return stop
 }catch(e){stop();throw e}
}
