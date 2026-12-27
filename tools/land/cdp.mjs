import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const S=path.resolve(import.meta.dirname,'..');
export async function open({port=8457,w=1600,h=900,debug=9357,dir='land',query=''}={}){
  const srv=spawn(process.execPath,[path.join(S,dir,'server.mjs')],{env:{...process.env,STARSHIP_PORT:port},stdio:'ignore'});
  const ch=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+debug,'--user-data-dir='+path.join(S,'prof'),`--window-size=${w},${h}`,'--no-first-run','--mute-audio','--force-high-performance-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],{stdio:'ignore'});
  const kill=()=>{try{ws?.send(JSON.stringify({id:999999,method:'Browser.close'}))}catch{} setTimeout(()=>{ch.kill();srv.kill()},1500)}; let ws;
  let t;for(let i=0;i<60;i++){try{t=(await(await fetch(`http://127.0.0.1:${debug}/json`)).json()).find(x=>x.type==='page');if(t)break}catch{}await new Promise(r=>setTimeout(r,250))}
  ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const wait={},logs=[];
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){wait[d.id]?.(d);delete wait[d.id]}else if(d.method==='Runtime.consoleAPICalled'&&/error|warning/.test(d.params.type))logs.push(d.params.type+': '+d.params.args.map(a=>a.value??a.description).join(' ').slice(0,1500));else if(d.method==='Runtime.exceptionThrown')logs.push('EXC '+(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text).slice(0,1500))};
  const cmd=(method,params={})=>new Promise(r=>{wait[++id]=r;ws.send(JSON.stringify({id,method,params}))});
  const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text);return r.result?.result?.value};
  await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await cmd('Page.navigate',{url:`http://localhost:${port}/${query}`});
  const t0=Date.now();for(;;){await new Promise(r=>setTimeout(r,500));if(await ev('return !!(window.ship?.warmed&&ship.frames>3)').catch(()=>0))break;if(Date.now()-t0>180e3){console.log(logs.join('\n'));kill();throw Error('no start')}}
  console.log('started in',Date.now()-t0,'ms');
  const shot=async f=>{const r=await cmd('Page.captureScreenshot',{format:f.endsWith('jpg')?'jpeg':'png',quality:88});fs.writeFileSync(path.join(S,'shots',f),Buffer.from(r.result.data,'base64'))};
  return{cmd,ev,shot,logs,kill,sleep:ms=>new Promise(r=>setTimeout(r,ms))};
}
