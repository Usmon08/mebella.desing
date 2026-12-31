import assert from 'node:assert/strict'
import {planLiveCommands,makeVoiceModule,parseLiveAction} from '../src/core/liveVoice.js'
import {catalog,createModule,materials,effectiveCatalog} from '../src/core/catalog.js'
import {partsForModule} from '../src/core/parametricEngine.js'
import {validPersonalKey,translateVoice,transcribeVoice,DEFAULT_VOICE_MODEL} from '../src/core/openRouterVoice.js'
import {encodeWav} from '../src/core/voiceCapture.js'
import {createProjectModule,makeProject,nextPosition,session,editSession,history,parseProject} from '../src/store/project.ts'
async function main(){
const actions=planLiveCommands('Yangi loyiha och. Birinchi bo‘lib 800 mm moyka qo‘y. Undan keyin to‘rtta tortmali 700 mmlik shkaf qo‘y. Keyin 600 mm ikki eshikli pastki shkaf qo‘y')
assert.equal(actions.length,4);assert.equal(actions[0].kind,'new');assert.equal(actions[1].width,800);assert.equal(actions[2].drawers,4);assert.equal(actions[2].width,700);assert.equal(actions[3].doors,2)
let tab=session(makeProject('Ovozli sinov',[],false));const stocks=effectiveCatalog(materials),create=createProjectModule
for(const action of actions.slice(1)){
 const m=makeVoiceModule(action,tab.project,tab.project.modules.at(-1),catalog,create,nextPosition,stocks)
 tab={...editSession(tab,draft=>draft.modules.push(m)),selected:m.id}
}
assert.deepEqual(tab.project.modules.map(m=>[m.w,m.x,m.drawers]),[[800,0,0],[700,800,4],[600,1500,0]])
assert.equal(partsForModule(tab.project.modules[1],tab.project).filter(p=>p.role==='drawerFront').length,4)
assert.equal(history(tab,false).project.modules.length,2)
assert.equal(parseProject(JSON.stringify(tab.project)).modules[1].drawers,4)
assert.equal(parseLiveAction('eni 60 sm yuqori shkaf qo‘y').width,600)
assert.equal(parseLiveAction('xona eni 4 metr qil').value,4000)
assert.equal(parseLiveAction('modul 2 ni tanla').index,2)
assert.throws(()=>parseLiveAction('8 mm moyka qo‘y'),/800 mm/)
assert.throws(()=>parseLiveAction('moyka qo‘y'))
assert.throws(()=>makeVoiceModule(parseLiveAction('chapiga 600 mm shkaf qo‘y'),tab.project,tab.project.modules[1],catalog,create,nextPosition,stocks))
const fakeKey='sk-or-v1-'+'x'.repeat(40)
assert(validPersonalKey(fakeKey));assert(!validPersonalKey('not a key'))
let callCount=0
const fake=async(url,opts)=>{
 callCount++;assert.equal(opts.credentials,'omit');assert.equal(opts.headers.Authorization,'Bearer '+fakeKey);assert.equal(opts.redirect,'error')
 const arg=JSON.parse(opts.body)
 if(url.endsWith('/audio/transcriptions')){assert.equal(arg.input_audio.format,'wav');return {ok:true,json:async()=>({text:'800 mm moyka qo‘y'})}}
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(arg.model,DEFAULT_VOICE_MODEL);assert.equal(arg.response_format.type,'json_schema')
 return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({commands:['4 ta tortmali 700 mm shkaf qo‘y'],question:''})}}]})}
}
const wav=encodeWav([new Float32Array(24000).fill(.1)],48000),buf=Buffer.from(wav,'base64')
assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.readUInt32LE(24),16000);assert.equal(buf.readUInt32LE(40),16000)
assert.equal(await transcribeVoice(fakeKey,wav,undefined,fake),'800 mm moyka qo‘y')
const plan=await translateVoice(fakeKey,DEFAULT_VOICE_MODEL,'4 tortmali shkaf 700 mm',undefined,fake)
assert.equal(plan.actions[0].drawers,4);assert.equal(plan.actions[0].width,700);assert.equal(callCount,2)
await assert.rejects(()=>translateVoice(fakeKey,DEFAULT_VOICE_MODEL,'sinov',undefined,async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({commands:['8 mm moyka qo‘y'],question:''})}}]})})))
console.log('PASS live voice: ordered assembly 800 + 700/four drawers + 600, undo, save, room and labels, invalid dimensions/collision, personal OpenRouter mock and WAV')

}
main().catch(e=>{console.error(e);process.exitCode=1})
