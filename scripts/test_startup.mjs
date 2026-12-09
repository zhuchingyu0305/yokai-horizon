// Startup smoke test: starts the Vite dev server, opens the game in headless Chrome and plays the
// first minute the way a player would. Fails on any console error, uncaught exception or failed
// request. Needs Google Chrome installed (or CHROME=/path/to/chrome); no extra packages. Uses the
// real graphics card; SWIFTSHADER=1 draws in software instead (machines without a GPU, CI), where
// everything is several times slower.
//   node scripts/test_startup.mjs        (or: npm test)
// Checks:
//   1. new player: indigo → "Press Start" → key → menu (New Game selected) → hero choice lists
//      Akari → choose her → page reloads into play with akari.vrm loaded and Ana.vrm never loaded
//   2. returning player: "Press Start" → key → Continue selected → Enter → play
//   3. old save with hero "Ana": loads as Akari
import {createServer} from 'vite';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const root=new URL('..',import.meta.url).pathname;
const CHROME=process.env.CHROME||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync);
if(!CHROME){console.error('Google Chrome not found; set CHROME=/path/to/chrome');process.exit(2)}
const SAVE_KEY='crown-of-eldara-crownvale-v1';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// ---- tiny Chrome DevTools Protocol client ----
async function cdp(url){
  const ws=new WebSocket(url);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
  let id=0;const pending=new Map(),handlers=new Set();
  ws.onmessage=e=>{const m=JSON.parse(e.data);
    if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(new Error(m.error.message)):p.res(m.result)}
    else for(const h of handlers)h(m)};
  return{send:(method,params={})=>new Promise((res,rej)=>{const i=++id;pending.set(i,{res,rej});ws.send(JSON.stringify({id:i,method,params}))}),
    on:h=>handlers.add(h),close:()=>ws.close()};
}

const failures=[],passes=[];
const check=(ok,label,detail='')=>{(ok?passes:failures).push(label+(ok||!detail?'':' — '+detail));console.log((ok?'  ✓ ':'  ✗ ')+label+(ok||!detail?'':' — '+detail))};

const server=await createServer({root,logLevel:'error',server:{port:5288,strictPort:false,host:'127.0.0.1'}});
await server.listen();const base=server.resolvedUrls.local[0];
const profile=mkdtempSync(join(tmpdir(),'yokai-test-'));
const chrome=spawn(CHROME,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
  '--window-size=1280,720',...(process.env.SWIFTSHADER?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]),'--autoplay-policy=no-user-gesture-required','about:blank'],{stdio:['ignore','ignore','pipe']});
let cleaned=false;
async function cleanup(){if(cleaned)return;cleaned=true;try{chrome.kill()}catch{};await server.close();await sleep(300);rmSync(profile,{recursive:true,force:true})}
process.on('SIGINT',async()=>{await cleanup();process.exit(130)});

try{
  const wsUrl=await new Promise((res,rej)=>{let buf='';const t=setTimeout(()=>rej(new Error('Chrome did not start')),20000);
    chrome.stderr.on('data',d=>{buf+=d;const m=buf.match(/DevTools listening on (ws:\S+)/);if(m){clearTimeout(t);res(m[1])}})});
  const port=new URL(wsUrl).port;
  const targets=await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page=await cdp(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  const errors=[],requests=[];
  page.on(m=>{
    if(m.method==='Runtime.exceptionThrown')errors.push('exception: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text).split('\n')[0]);
    if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push('console.error: '+m.params.args.map(a=>a.value??a.description??'').join(' ').slice(0,200));
    if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!/favicon/.test(m.params.entry.url||''))errors.push('log: '+m.params.entry.text.slice(0,200)+(m.params.entry.url?' ('+m.params.entry.url+')':''));
    if(m.method==='Network.responseReceived'){const r=m.params.response;requests.push(r.url);if(r.status>=400)errors.push(`HTTP ${r.status}: ${r.url}`)}
    if(m.method==='Network.loadingFailed'&&!m.params.canceled)errors.push('request failed: '+m.params.errorText);
  });
  for(const d of ['Runtime','Log','Network','Page'])await page.send(d+'.enable');
  await page.send('Network.setCacheDisabled',{cacheDisabled:true});

  const js=async expr=>{const r=await page.send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw new Error('evaluate failed: '+r.exceptionDetails.text+' in '+expr);return r.result.value};
  const until=async(expr,label,ms=30000)=>{const end=Date.now()+ms;
    while(Date.now()<end){if(await js(expr).catch(()=>false)){check(true,label);return true}await sleep(150)}
    check(false,label,'timed out after '+ms/1000+' s');return false};
  const key=async(k,code=k)=>{const vk={Enter:13,Escape:27,ArrowDown:40,ArrowUp:38,' ':32}[k]??k.toUpperCase().charCodeAt(0);
    for(const type of ['keyDown','keyUp'])await page.send('Input.dispatchKeyEvent',{type,key:k,code,windowsVirtualKeyCode:vk,text:type==='keyDown'&&k.length===1?k:undefined});await sleep(120)};
  const load=async(url=base)=>{await page.send('Page.navigate',{url});await sleep(300)};
  const resetErrors=()=>{errors.length=0;requests.length=0};
  const reportErrors=label=>check(!errors.length,label+': no errors',errors.slice(0,8).join('\n      '));
  const selected=`document.querySelector('.title-menu [aria-current=true]')?.textContent.trim()`;
  const playing=`document.querySelector('#world')?.dataset.screen==='play'&&document.querySelector('#loader').classList.contains('hidden')`;
  const canvasOk=`(()=>{const c=document.querySelector('#game canvas')||document.querySelector('canvas');return !!c&&c.width>0&&c.height>0})()`;
  const startScreen=async label=>{
    if(!await until(`document.querySelector('.title-prompt span')?.textContent.trim()==='Press Start'`,label+': "Press Start" shown',20000))return false;
    check(await js(`getComputedStyle(document.documentElement).backgroundColor`)==='rgb(29, 31, 61)',label+': indigo page background');
    check(!await js(`!!document.querySelector('.title-screen.awake')`),label+': menu hidden until a key is pressed');
    await sleep(700);await key('x');
    return until(`!!document.querySelector('.title-screen.awake')&&!!(${selected})`,label+': key opens the menu',5000);
  };

  // 1. New player.
  console.log('1. New player');
  await load();await js(`localStorage.clear(),sessionStorage.clear()`);resetErrors();await load();
  if(await startScreen('new player')){
    check(await js(selected)==='New Game','"New Game" selected (no save)',await js(selected));
    await key('Enter');
    if(await until(`document.querySelector('#world').dataset.screen==='choose'`,'New Game opens the hero choice',5000)){
      const heroes=await js(`[...document.querySelectorAll('.title-menu li')].map(li=>li.textContent.trim())`);
      check(heroes.some(h=>h.startsWith('Akari')),'hero choice lists Akari',JSON.stringify(heroes));
      check(!heroes.some(h=>/^Ana\b/.test(h)),'hero choice has no Ana',JSON.stringify(heroes));
      for(let i=0;i<8&&!(await js(selected))?.startsWith('Akari');i++)await key('ArrowDown');
      await key('Enter');
      if(await until(playing,'choosing Akari loads into play',120000)){
        check(await js(canvasOk),'game canvas has a size');
        await until(`performance.getEntriesByType('resource').some(e=>/akari\\.vrm/i.test(e.name))`,'akari.vrm loaded',60000);
        check(!await js(`performance.getEntriesByType('resource').some(e=>/\\/ana\\.vrm/i.test(e.name))`),'Ana.vrm not loaded');
        await sleep(3000);
        check(await js(`JSON.parse(localStorage.getItem('${SAVE_KEY}')||'{}').hero`)==='Akari','save records Akari');
      }
    }
  }
  reportErrors('new player');

  // 2. Returning player (the save written above).
  console.log('2. Returning player');
  await js(`sessionStorage.clear()`);resetErrors();await load();
  if(await startScreen('returning player')){
    check((await js(selected))?.startsWith('Continue'),'"Continue" selected',await js(selected));
    await sleep(+(process.env.ESC_DELAY??800));
    const state=`[document.querySelector('.title-screen')?.className,document.querySelector('#loader').className,document.activeElement?.tagName]`;
    const before=await js(state);const escAt=Date.now();await key('Escape');
    if(await until(`!document.querySelector('.title-screen.awake')`,'Esc returns to the start screen',10000))console.log(`      (took ${Date.now()-escAt} ms)`);else console.log('      before Esc:',JSON.stringify(before),' after:',JSON.stringify(await js(state)));
    await sleep(600);await key('x');await until(`!!document.querySelector('.title-screen.awake')`,'menu reopens',5000);await sleep(500);
    await key('Enter');
    if(await until(playing,'Continue loads into play',120000))check(await js(canvasOk),'game canvas has a size');
  }
  reportErrors('returning player');

  // 3. Old save from before the rename.
  console.log('3. Old save with hero "Ana"');
  await js(`(()=>{const s=JSON.parse(localStorage.getItem('${SAVE_KEY}'));s.hero='Ana';localStorage.setItem('${SAVE_KEY}',JSON.stringify(s));sessionStorage.clear()})()`);
  resetErrors();await load();
  if(await startScreen('old save')){
    await key('Enter');
    if(await until(playing,'old save loads into play',120000)){
      await until(`performance.getEntriesByType('resource').some(e=>/akari\\.vrm/i.test(e.name))`,'old save loads akari.vrm',60000);
      check(!await js(`performance.getEntriesByType('resource').some(e=>/\\/ana\\.vrm/i.test(e.name))`),'old save does not load Ana.vrm');
    }
  }
  reportErrors('old save');
  page.close();
}catch(e){check(false,'test run',e.stack||String(e))}
finally{await cleanup()}

console.log(`\n${passes.length} passed, ${failures.length} failed`);
process.exit(failures.length?1:0);
