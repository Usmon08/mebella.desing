import assistant from '../src/assistant.cjs';

const requests=new Map();
function limited(key) {
 const now=Date.now();let row=requests.get(key);
 if(!row||now-row.start>60000)row={start:now,count:0};
 row.count++;requests.set(key,row);
 if(requests.size>5000)for(const [id,item] of requests)if(now-item.start>60000)requests.delete(id);
 return row.count>12;
}
export default async function handler(req,res) {
 res.setHeader('Cache-Control','no-store');
 if(req.method==='GET')return res.status(200).json({configured:Boolean(process.env.OPENAI_API_KEY)});
 if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Method not allowed'});}
 const ip=String(req.headers['x-forwarded-for']||'').split(',')[0].trim().slice(0,80)||'unknown';
 if(limited(ip))return res.status(429).json({error:'Bir daqiqada so‘rovlar soni oshdi. Keyinroq urinib ko‘ring.'});
 if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:'Sayt AI kaliti Vercel’da sozlanmagan.'});
 let input=req.body;
 if(Buffer.isBuffer(input))input=input.toString('utf8');
 if(typeof input==='string'){if(Buffer.byteLength(input)>3400000)return res.status(413).json({error:'Surat hajmi katta.'});try{input=JSON.parse(input)}catch{return res.status(400).json({error:'JSON so‘rov yaroqsiz.'})}}
 if(!input||typeof input!=='object'||Buffer.byteLength(JSON.stringify(input))>3400000)return res.status(413).json({error:'So‘rov hajmi katta.'});
 try{return res.status(200).json(await assistant.askAssistant(process.env.OPENAI_API_KEY,input))}
 catch(error){const message=String(error?.message||'AI so‘rovi bajarilmadi.');const status=message.includes('limiti')?429:message.includes('format')||message.includes('belgi')?400:502;return res.status(status).json({error:message})}
}
