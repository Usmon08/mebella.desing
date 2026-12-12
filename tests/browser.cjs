const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.ORBIT_PLAYWRIGHT_PATH||process.env.USERPROFILE+'/AppData/Local/Temp/orbit-browser-check/node_modules/playwright-core');
const project=JSON.parse(fs.readFileSync('.vercel/project.json.fixture','utf8'));
async function download(page,button){const waiting=page.waitForEvent('download');await button.click();const file=await waiting;return {name:file.suggestedFilename(),data:fs.readFileSync(await file.path())}}
(async()=>{const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});try{for(const width of [1400,900]){
 const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(project=>localStorage.setItem('mebel3d.workspace.2',JSON.stringify({tabs:[{project,dirty:false}],index:0})),project);
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!=='mebel.test')return route.abort();const file=path.join('dist',url.pathname==='/'?'index.html':url.pathname);return route.fulfill({path:file,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'})[path.extname(file)]})});
 await page.goto('https://mebel.test');await page.locator('[data-mode="giblab"]').click();await page.getByRole('button',{name:'GibLab .project yuklash'}).waitFor();
 const exported=await download(page,page.getByRole('button',{name:'GibLab .project yuklash'}));assert(exported.name.endsWith('.project'));
 const readProject = file => page.evaluate(text => {
   const doc = new DOMParser().parseFromString(text, 'application/xml');
   return {
     error: Boolean(doc.querySelector('parsererror')),
     parts: doc.querySelectorAll('good[typeId="product"] > part').length,
     materials: Array.from(doc.querySelectorAll('good[typeId="sheet"]'), sheet => sheet.getAttribute('code')),
     cuts: doc.querySelectorAll('operation[typeId="CS"]').length,
   };
 }, file.data.toString());
 const xml = await readProject(exported);
 assert(!xml.error && xml.parts > 20 && xml.cuts > 0);
 const picker = page.getByLabel('Material', { exact: true });
 const material = await picker.locator('option').nth(1).getAttribute('value');
 await picker.selectOption(material);
 const filtered = await readProject(await download(page, page.getByRole('button', { name: 'GibLab .project yuklash' })));
 assert.equal(filtered.error, false);
 assert.deepEqual([...new Set(filtered.materials)], [material]);
 assert(filtered.parts > 0 && filtered.parts <= xml.parts);
 assert.equal(filtered.parts, await page.locator('.rp-table tbody tr').count());

 await page.locator('[data-mode="nesting"]').click();
 const thumbs = page.locator('.rp-cut-thumb');
 await thumbs.first().waitFor();
 await page.getByRole('button', { name: 'Guillotine · rasmga mos kesish' }).click();
 assert(await thumbs.count() > 1);
 assert.equal(await thumbs.first().getAttribute('aria-pressed'), 'true');
 await thumbs.nth(1).click();
 assert.match(await page.locator('.rp-cut-main h3').textContent(), /^2-list/);
 assert.equal(await thumbs.first().getAttribute('aria-pressed'), 'false');
 assert.equal(await thumbs.nth(1).getAttribute('aria-pressed'), 'true');
 const dimensionedParts = await page.locator('.rp-cut-main svg rect[fill="#ffab00"]').evaluateAll(rectangles => {
   const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
   return rectangles.filter(rect => {
     const labels = rect.parentElement;
     return labels.querySelector('text[text-anchor="start"]')?.textContent === number.format(Number(rect.getAttribute('width'))) &&
       labels.querySelector('text[text-anchor="end"]')?.textContent === number.format(Number(rect.getAttribute('height')));
   }).length;
 });
 assert(dimensionedParts > 0, 'The selected sheet should show the cutting width and height on its parts');
 await page.screenshot({path:`.vercel/online-raskroy-${width}.png`,fullPage:true});
 await page.locator('[data-mode="estimate"]').click();const zip=await download(page,page.getByRole('button',{name:'Ishlab chiqarish ZIP',exact:true}));assert(zip.name.endsWith('.zip'));assert(zip.data.includes(Buffer.from('giblab.project')));assert(!zip.data.includes(Buffer.from('giblab.csv')));
 await page.getByRole('button',{name:'Bulut / fayl',exact:true}).click();await page.getByRole('heading',{name:'Bulutdagi loyihalar'}).waitFor();const m3d=await download(page,page.getByRole('button',{name:'.m3d nusxasini yuklab olish'}));const restored=JSON.parse(m3d.data.toString());assert.equal(restored.modules.length,10);assert.equal(restored.settings.algorithm,'guillotine');assert.deepEqual(errors,[]);
 console.log('PASS',width,'real app: .project download, XML structure, guillotine, sheet navigation, orange dimensioned map, production ZIP, browser/cloud file dialog and .m3d save');await page.close();
}}finally{await browser.close()}})().catch(error=>{console.error(error);process.exit(1)});
