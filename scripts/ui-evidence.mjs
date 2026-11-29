import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
process.env.NODE_ENV='production'; process.env.DATABASE_PATH=':memory:';
process.env.AUTH_SECRET='ui-evidence-secret-at-least-thirty-two-characters';
process.env.GEMINI_ENABLED='false'; process.env.SARVAM_API_KEY=''; process.env.TTS_PROVIDER='browser';
const {app}=await import('../server/dist/index.js');
const {initDatabase,closeDb}=await import('../server/dist/db/index.js'); initDatabase();
const server=app.listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r));
const url=`http://127.0.0.1:${server.address().port}`; process.env.ALLOWED_ORIGINS=url;
const stage=process.argv[2]||'before'; const dir=path.resolve('docs/evidence/final-ui',stage); await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true});
const checks=[]; const errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
try {
await page.goto(url);
await page.getByRole('button',{name:'Create account'}).first().click();
await page.locator('[name=name]').fill('UI Review'); await page.locator('[name=email]').fill('ui@example.test'); await page.locator('[name=password]').fill('UiReviewPassword123!');
await page.getByRole('button',{name:'Create account'}).first().click(); await page.locator('.type-fallback input').waitFor();
const signInErrors=errors.splice(0); // Record existing signed-out auth probe separately from the five journey screens.
async function capture(name){for(const width of [360,390,768,1280,1920])for(const theme of ['light','dark']){
await page.setViewportSize({width,height:width===360?740:1080}); await page.locator('main.app').evaluate((el,dark)=>el.classList.toggle('dark',dark),theme==='dark'); await page.waitForTimeout(200);
if([360,768,1920].includes(width))await page.screenshot({path:path.join(dir,`${name}-${width}-${theme}.png`),fullPage:true});
if(stage==='after'){
const layout=await page.evaluate(()=>{
const visible=el=>el.checkVisibility({checkVisibilityCSS:true}) && el.getBoundingClientRect().width>0;
const all=[...document.querySelectorAll('main *')].filter(visible);
const small=all.filter(el=>[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&parseFloat(getComputedStyle(el).fontSize)<16).map(el=>el.outerHTML.slice(0,180));
const targets=all.filter(el=>el.matches('button,input,select,a,summary')).filter(el=>{const r=el.getBoundingClientRect();return r.width<44||r.height<44;}).map(el=>({html:el.outerHTML.slice(0,150),width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height}));
const mic=document.querySelector('.mic-hero-btn').getBoundingClientRect();const prompt=document.querySelector('.latest-message').getBoundingClientRect();
return {overflow:document.documentElement.scrollWidth>innerWidth,small,targets,micAboveFold:mic.top>=0&&mic.bottom<=innerHeight,promptAboveFold:prompt.top>=0&&prompt.bottom<=innerHeight,devVisible:[...document.querySelectorAll('.dev-only')].some(visible)};
});
let violations=[];
if(width===390){await page.addScriptTag({path:path.resolve('node_modules/axe-core/axe.min.js')});violations=await page.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})));}
checks.push({name,width,theme,...layout,violations});
}
}}
async function turn(id,text){return page.evaluate(async({id,text})=>{const r=await fetch('/api/turn',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:id,text,language:'en'})});if(!r.ok)throw Error(await r.text());return r.json();},{id,text});}
async function show(id){await page.evaluate(id=>sessionStorage.setItem('vy-current',id),id);await page.reload();await page.locator('.type-fallback input').waitFor();}
await capture('home');
if(process.argv.includes('--lighthouse')){
const headers={Cookie:(await page.context().cookies()).map(c=>`${c.name}=${c.value}`).join('; ')};
const target=path.join(dir,'lighthouse-authenticated');
const child=spawn(process.execPath,[path.resolve('node_modules/lighthouse/cli/index.js'),url,'--output=json','--output=html',`--output-path=${target}`,'--form-factor=mobile','--only-categories=performance,accessibility,best-practices','--chrome-flags=--headless --no-sandbox',`--extra-headers=${JSON.stringify(headers)}`,'--quiet'],{windowsHide:true,env:{...process.env,CHROME_PATH:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'},stdio:['ignore','pipe','pipe']});
let error='';child.stderr.on('data',b=>error+=b);child.stdout.resume();
const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
assert.equal(code,0,error);
const report=JSON.parse(await fs.readFile(target+'.report.json','utf8'));
const scores=Object.fromEntries(Object.entries(report.categories).map(([k,v])=>[k,Math.round(v.score*100)]));
console.log('AUTHENTICATED_LIGHTHOUSE',JSON.stringify(scores));
assert.ok(scores.performance>=90&&scores.accessibility===100&&scores['best-practices']>=95,'authenticated Lighthouse gate');
}

for(const text of ['Book a flight from Kolkata to Mumbai on 15 December 2026','one way','1 adult','Economy']){
const response=page.waitForResponse(r=>r.url().endsWith('/api/turn'));await page.locator('.type-fallback input').fill(text);await page.locator('.type-fallback input').press('Enter');await response;await page.locator('.mic-hero-btn.thinking').waitFor({state:'hidden'});
}
await page.locator('.option-card').first().waitFor(); await capture('results');
let booking; for(const text of ['Book a train from Kolkata to Delhi tomorrow','yes','1','3AC','yes','Rajdhani','yes','Aarav Demo','yes','21','yes','male','yes'])booking=await turn(booking?.sessionId,text);
await show(booking.sessionId); await capture('review');
booking=await turn(booking.sessionId,'confirm');await show(booking.sessionId);await page.getByRole('heading',{name:'Checkout'}).waitFor();await capture('payment');
await page.getByLabel('UPI ID').fill('success@demo');await page.getByRole('button',{name:'Submit test payment'}).click();await page.getByRole('group',{name:'UPI demo approval'}).getByRole('button',{name:'Approve'}).click();await page.locator('.ticket-card').waitFor();
if(await page.locator('.modal-overlay').isVisible())await page.getByRole('button',{name:'Close',exact:true}).click();
await capture('ticket');
if(stage==='after'){
await page.goto(url+'/?dev=1');await page.locator('.more-menu').evaluate(el=>el.open=true);await page.getByText('Interpreter:',{exact:false}).waitFor();
await fs.writeFile(path.join(dir,'ui-gates.json'),JSON.stringify({checks,errors,signInErrors},null,2));
assert.equal(errors.length,0,'console errors');
assert.equal(checks.filter(c=>c.overflow||c.small.length||c.targets.length||c.violations.length||c.devVisible).length,0,'layout/a11y/dev gate failures: see ui-gates.json');
assert.ok(checks.filter(c=>c.name==='home'&&c.width===360).every(c=>c.micAboveFold&&c.promptAboveFold),'mic/current prompt below fold');
}
console.log(`PASS: ${stage} screenshots, five journey states, three widths, two themes`);
}finally{await browser.close();await new Promise(r=>server.close(r));closeDb();}
