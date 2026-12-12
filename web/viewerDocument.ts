async function resource(path:string){
  const response=await fetch(path)
  if(!response.ok)throw Error('3D ko‘ruvchi fayli yuklanmadi.')
  return response
}

export async function viewerDocument(snapshot:any){
  const json=JSON.stringify(snapshot).replace(/[<>&\u2028\u2029]/g,char=>'\\u'+char.charCodeAt(0).toString(16).padStart(4,'0'))
  if(new TextEncoder().encode(json).byteLength>6*1024*1024)throw Error('3D loyiha hajmi chegaradan oshdi.')
  const [bundle,style,logo]=await Promise.all([
    resource('/assets/customer-view.js').then(response=>response.text()),
    resource('/src/share/viewer.css').then(response=>response.text()),
    resource('/assets/brand-mark.png').then(response=>response.blob())
  ])
  const logoUrl=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result))
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(logo)
  })
  const script=bundle.replace(/<\/script/gi,'<\\/script')
  const hash=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(script)))))
  return `<!doctype html><html lang="uz"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'">
<title>Mebel3D · 3D ko‘rinish</title><style>${style}</style></head>
<body><header><img class="brand-logo" src="${logoUrl}" alt=""><div><small>MEBEL3D · 3D</small><h1 id="customer-title">Loyiha</h1></div></header>
<main class="customer-scene" aria-label="Loyihaning 3D modeli"></main>
<footer><div class="customer-controls">
<button type="button" data-view="3d" aria-pressed="true">3D</button>
<button type="button" data-view="front" aria-pressed="false">Olddan</button>
<button type="button" data-view="top" aria-pressed="false">Yuqoridan</button>
<button type="button" id="zoom-out" aria-label="Uzoqlashtirish">−</button>
<button type="button" id="zoom-in" aria-label="Yaqinlashtirish">+</button>
<button type="button" id="fit-view">To‘liq ko‘rinish</button></div>
<p id="viewer-status" role="status">3D ko‘rinish yuklanmoqda…</p></footer>
<script id="customer-project" type="application/json">${json}</script><script>${script}</script></body></html>`
}
