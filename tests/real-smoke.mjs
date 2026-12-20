// Opt-in integration test. Uses the installed CLI/account; may consume usage.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixtureRoot=process.env.SQUAD_SMOKE_ROOT||tmpdir();
mkdirSync(fixtureRoot,{recursive:true});
const isolated=mkdtempSync(path.join(fixtureRoot,'squad-real-'));
const port=Number(process.env.SQUAD_SMOKE_PORT)||4500+Math.floor(Math.random()*200),base=`http://127.0.0.1:${port}`;
const backend=process.env.SQUAD_SMOKE_BACKEND||'default',model=process.env.SQUAD_SMOKE_MODEL||'';
assert.ok(['default','lmstudio'].includes(backend),'Unknown backend');
assert.ok(backend!=='lmstudio'||model,'Local testing requires SQUAD_SMOKE_MODEL (already installed)');
const server=spawn(process.execPath,[path.join(root,'server.js'),'--port',String(port)],{
  cwd:root,windowsHide:true,env:{...process.env,SQUAD_PROJECTS_DIR:path.join(isolated,'projects'),SQUAD_DATA_DIR:path.join(isolated,'data')},stdio:['ignore','pipe','pipe']
});
let diagnostic='';server.stdout.on('data',()=>{});server.stderr.on('data',d=>diagnostic=(diagnostic+d).slice(-1500));
let token,active;
async function api(p,body){const r=await fetch(base+p,{method:body?'POST':'GET',headers:{'content-type':'application/json','x-squad-token':token},body:body?JSON.stringify(body):undefined});assert.ok(r.ok,await r.clone().text());return r.json();}
async function run(prompt,readOnly=false){
  const started=await api('/api/runs',{prompt,options:{project:'smoke-code',codexBackend:backend,model,readOnly,codexEffort:process.env.SQUAD_SMOKE_EFFORT||'',timeoutSec:180}});active=started.runId;
  const response=await fetch(base+`/api/runs/${active}/events`,{headers:{'x-squad-token':token},signal:AbortSignal.timeout(200000)});
  assert.ok(response.ok);
  const events=(await response.text()).split('\n').filter(l=>l.startsWith('data: ')).map(l=>JSON.parse(l.slice(6)));
  writeFileSync(path.join(isolated,readOnly?'review-events.json':'coding-events.json'),JSON.stringify(events,null,2));active=null;const exit=events.at(-1);assert.equal(exit.status,'done',exit.error||exit.result);
  return {events,exit,cwd:started.cwd};
}
try {
  for(let i=0;i<80;i++){
    if(server.exitCode!==null)throw Error('Bridge exited: '+diagnostic);
    try {const r=await fetch(base);if(r.ok){token=(await r.text()).match(/name="squad-bridge-token" content="([a-f0-9]+)"/)[1];break;}}catch{}
    await new Promise(r=>setTimeout(r,100));
  }
  assert.ok(token,'Bridge did not become reachable');
  const health=await api('/api/health');assert.ok(health.codexVersion,health.codexError);
  console.log(`Verified bridge HTTP 200; ${health.codexVersion}; backend=${backend}`);
  const coding=await run('Work only in this current empty project. Do not install software, access the network, change configuration or create commits. Create sum.mjs exporting function sum(a,b) that adds two numbers, and sum.test.mjs using node:test and node:assert/strict, testing positive and negative numbers. Use your file editing tools, then run node --test sum.test.mjs. Finish with a short handoff stating the files and observed test result.');
  const dir=coding.cwd;
  if(process.platform==='win32') {
    assert.ok(coding.events[0].args.includes('windows.sandbox=mxc'),'Bridge did not require MXC');
    assert.equal(coding.events[0].args[coding.events[0].args.indexOf('--sandbox')+1],'workspace-write');
  }
  console.log('Coding handoff: '+coding.exit.result);
  assert.ok(readdirSync(dir).includes('sum.mjs')&&readdirSync(dir).includes('sum.test.mjs'),'Codex did not create the expected files; see the handoff above and the isolated coding-events.json.');
  assert.ok(readFileSync(path.join(dir,'sum.mjs'),'utf8').includes('sum'));
  const output=execFileSync(process.execPath,['--test','sum.test.mjs'],{cwd:dir,encoding:'utf8',windowsHide:true});
  assert.match(output,/(?:pass|passed)/i);
  const blocks=coding.events.flatMap(e=>e.message?.content||[]);
  assert.ok(blocks.some(b=>b.type==='tool_use'&&b.name==='Bash'),'No terminal tool event observed');
  assert.ok(blocks.some(b=>b.type==='tool_use'&&b.name==='Edit'),'No file-change event observed');
  const snapshot=()=>readdirSync(dir).filter(f=>f!=='.git').sort().map(f=>[f,readFileSync(path.join(dir,f),'utf8')]);
  const before=snapshot();
  console.log('Programming: files created, edit/terminal events translated, independent Node tests passed.');
  const review=await run('Read sum.mjs and sum.test.mjs from the previous specialist. Review the implementation and run node --test sum.test.mjs. Do not write or change any files, install software, use the network or create commits. If the tests pass and sum handles negative numbers, include CODE_REVIEW_OK in your final handoff; otherwise explain the issue.',true);
  assert.match(review.exit.result,/CODE_REVIEW_OK/);
  assert.equal(review.events[0].args[review.events[0].args.indexOf('--sandbox')+1],'read-only');
  assert.ok(review.events.flatMap(e=>e.message?.content||[]).some(b=>b.type==='tool_use'&&b.name==='Bash'),'Reviewer did not invoke a terminal command');
  assert.deepEqual(snapshot(),before,'Read-only review changed project files');
  console.log('Handoff: a separate read-only Codex session read the files and returned CODE_REVIEW_OK; files unchanged.');
  console.log(JSON.stringify({backend,cli:health.codexVersion,programming:true,independentTests:true,toolEvents:true,readOnlyHandoff:true}));
} finally {
  if(active&&token)try{await api(`/api/runs/${active}/cancel`,{});}catch{}
  server.kill();
  // Keep the isolated fixture in OS temp for inspection; never touch the user's workspace/database.
}
