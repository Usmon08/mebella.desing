import {AutoProcessor,AutoModelForVision2Seq,TextStreamer,load_image,env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

// Cache model weights and WASM across page reloads when the browser permits it.
env.useBrowserCache=true;
env.useWasmCache=true;
const modelId='HuggingFaceTB/SmolVLM-256M-Instruct';
let loading;
let loadedDevice;
function report(message){self.postMessage({type:'progress',message})}
async function instance(device){
  if(loading && loadedDevice!==device){
    try{const [,oldModel]=await loading;await oldModel?.dispose?.()}catch{}
    loading=null;
  }
  if(!loading){
    loadedDevice=device;
    loading=Promise.all([
    AutoProcessor.from_pretrained(modelId,{progress_callback:x=>{
      if(x.status==='progress' && Number.isFinite(x.progress))report('Model yuklanmoqda: '+Math.round(x.progress)+'%');
    }}),
    AutoModelForVision2Seq.from_pretrained(modelId,{
      dtype:device==='wasm'?'q4':'fp32',
      ...(device==='wasm'?{}:{device:'webgpu'}),
      progress_callback:x=>{
      if(x.status==='progress' && Number.isFinite(x.progress))report('Model yuklanmoqda: '+Math.round(x.progress)+'%');
    }})
    ]).catch(error=>{loading=null;throw error});
  }
  return loading;
}
self.onmessage=async event=>{
  if(event.data?.type!=='analyze')return;
  try{
    const device=event.data.device==='wasm'?'wasm':'webgpu';
    const [processor,model]=await instance(device);
    report('Surat tahlil qilinmoqda…');
    const image=await load_image(event.data.image);
    const messages=[{role:'user',content:[
      {type:'image'},
      {type:'text',text:'Inspect the kitchen photo. Reply with exactly five separate lines using the keys sink, oven, fridge, drawers, upper. Each value must be either yes or no. Example line: sink: no. Say yes only if that item is clearly visible. Upper means wall cabinets. Do not guess dimensions or add explanation.'}
    ]}];
    const prompt=processor.apply_chat_template(messages,{add_generation_prompt:true});
    const inputs=await processor(prompt,[image],{do_image_splitting:false});
    let streamed='';
    const streamer=new TextStreamer(processor.tokenizer,{skip_prompt:true,skip_special_tokens:true,
      callback_function:chunk=>{streamed+=String(chunk||'')}});
    const output=await model.generate({...inputs,do_sample:false,max_new_tokens:96,streamer});
    const decoded=processor.batch_decode(output,{skip_special_tokens:true})?.[0]||'';
    const answer=streamed.trim()||decoded.split(/assistant\s*[:\n]/i).at(-1).trim();
    self.postMessage({type:'result',text:answer});
  }catch(error){self.postMessage({type:'error',message:String(error?.message||error).slice(0,300)})}
};