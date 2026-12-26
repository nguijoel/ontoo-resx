'use strict';
// Exact-content reuse only. This module cannot approve, merge or deploy.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const REPOSITORY='nguijoel/ontoo-resx',REPOSITORY_ID=795522855,WORKFLOW='.github/workflows/resx-ci.yml';
const SHA=/^[a-f0-9]{40}$/,HEX=/^[a-f0-9]{64}$/,ID=/^[1-9][0-9]{0,19}$/;
const MAX_IMAGE_BYTES=512*1024*1024;
function need(v){if(!v)throw Error('RESX_VALIDATION_REUSE_REJECTED');}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const git=(...args)=>cp.execFileSync('git',args,{encoding:'utf8',maxBuffer:2*1024*1024}).trim();
function automaticValidation(policy,changedPaths){
 need(policy&&policy.schemaVersion===1&&Array.isArray(policy.automaticValidationTriggers));
 need(Array.isArray(changedPaths)&&changedPaths.every(p=>typeof p==='string'&&!p.includes('..')&&!p.startsWith('/')));
 const triggers=policy.automaticValidationTriggers;need(triggers.length<=100&&new Set(triggers).size===triggers.length);
 for(const trigger of triggers)need(typeof trigger==='string'&&/^[A-Za-z0-9_./*-]+$/.test(trigger)&&!trigger.includes('..')&&!trigger.startsWith('/')&&!trigger.includes('***'));
 return triggers.some(trigger=>{
  const escaped=trigger.split('**').map(part=>part.split('*').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('[^/]*')).join('.*');
  return changedPaths.some(p=>new RegExp('^'+escaped+'$').test(p));
 });
}
function identity(sourceSha){
 need(SHA.test(sourceSha));const treeSha=git('rev-parse',sourceSha+'^{tree}');need(SHA.test(treeSha));
 // Deliberately conservative: every tracked blob, including policy/test/build
 // definitions, participates. Target-injected runtime values are not in Git.
 const workflowSha256=hash(cp.execFileSync('git',['show',sourceSha+':'+WORKFLOW],{maxBuffer:1024*1024}));
 const inputKey=hash(Buffer.from(JSON.stringify({version:1,repositoryId:REPOSITORY_ID,treeSha,workflowSha256,platform:'linux/amd64',node:'22.23.5'})));
 return{sourceSha,treeSha,workflowSha256,inputKey};
}
function validateReceipt(r,current){
 need(r&&r.schemaVersion===1&&r.repository===REPOSITORY&&r.repositoryId===REPOSITORY_ID);
 need(Object.keys(r).sort().join(',')==='applicationResult,archiveSha256,databaseClosureSha256,imageId,imageResult,inputKey,nodeVersion,platform,repository,repositoryId,runAttempt,runId,runtimeConfigurationIncluded,schemaVersion,sourceSha,treeSha,workflowSha256');
 need(SHA.test(r.treeSha)&&HEX.test(r.workflowSha256)&&HEX.test(r.inputKey));
 need(SHA.test(r.sourceSha)&&r.treeSha===current.treeSha&&r.workflowSha256===current.workflowSha256&&r.inputKey===current.inputKey);
 need(r.platform==='linux/amd64'&&r.nodeVersion==='22.23.5'&&r.runtimeConfigurationIncluded===false);
 need(ID.test(r.runId)&&Number.isSafeInteger(r.runAttempt)&&r.runAttempt>0&&r.runAttempt<=2147483647);
 need(/^sha256:[a-f0-9]{64}$/.test(r.imageId)&&HEX.test(r.archiveSha256)&&HEX.test(r.databaseClosureSha256));
 need(r.applicationResult==='success'&&r.imageResult==='success');return r;
}
const MANDATORY_JOBS=['RESX source controls','RESX application tests and build','RESX Linux image qualification','RESX CI'];
function qualifyArtifact(a,run,commit,current,jobs){
 need(a&&ID.test(String(a.id))&&a.expired===false&&a.name==='resx-validated-'+current.inputKey&&a.size_in_bytes>0&&a.size_in_bytes<=MAX_IMAGE_BYTES);
 need(/^sha256:[a-f0-9]{64}$/.test(a.digest||'')&&a.workflow_run?.id===run.id&&a.workflow_run?.head_sha===run.head_sha);
 need(run.repository?.id===REPOSITORY_ID&&run.head_repository?.id===REPOSITORY_ID&&run.path===WORKFLOW);
 need(run.status==='completed'&&run.conclusion==='success'&&Number.isSafeInteger(run.run_attempt)&&run.run_attempt>0);
 need(['pull_request','push','workflow_dispatch'].includes(run.event));
 if(run.event==='push')need(['dev','staging'].includes(run.head_branch));
 if(run.event==='workflow_dispatch')need(['dev','staging'].includes(run.head_branch)||/^codex\/[A-Za-z0-9][A-Za-z0-9._/-]{0,100}$/.test(run.head_branch||''));
 need(SHA.test(run.head_sha)&&commit.sha===run.head_sha&&commit.tree?.sha===current.treeSha);
 need(jobs&&Array.isArray(jobs.jobs)&&Number.isSafeInteger(jobs.total_count)&&jobs.total_count===jobs.jobs.length&&jobs.total_count<=100);
 for(const name of MANDATORY_JOBS){const rows=jobs.jobs.filter(j=>j.name===name);need(rows.length===1&&rows[0].status==='completed'&&rows[0].conclusion==='success'&&rows[0].run_attempt===run.run_attempt&&rows[0].head_sha===run.head_sha);}
 return{artifactId:String(a.id),artifactDigest:a.digest,runId:String(run.id),runAttempt:run.run_attempt,sourceSha:run.head_sha,treeSha:current.treeSha};
}
function apiClient(token){
 need(typeof token==='string'&&token.length>0);
 return async route=>{
  need(typeof route==='string'&&route.startsWith('/repos/'+REPOSITORY+'/')&&!route.includes('..')&&!route.includes('#'));
  const response=await fetch('https://api.github.com'+route,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:AbortSignal.timeout(20000)});
  need(response.ok);const text=await response.text();need(Buffer.byteLength(text)<=4*1024*1024);return JSON.parse(text);
 };
}
async function discover(current,api){
 const root='/repos/'+REPOSITORY;
 const list=await api(root+'/actions/artifacts?name='+encodeURIComponent('resx-validated-'+current.inputKey)+'&per_page=100');
 need(Array.isArray(list.artifacts)&&Number.isSafeInteger(list.total_count)&&list.total_count<=100);
 for(const a of [...list.artifacts].sort((a,b)=>b.id-a.id)){
  if(a.expired||a.name!=='resx-validated-'+current.inputKey)continue;
  need(a.workflow_run&&ID.test(String(a.workflow_run.id)));
  const run=await api(root+'/actions/runs/'+a.workflow_run.id);
  // A failed, incomplete or superseded attempt is never reusable.
  if(run.status!=='completed'||run.conclusion!=='success')continue;
  need(SHA.test(run.head_sha)&&ID.test(String(run.id))&&Number.isSafeInteger(run.run_attempt)&&run.run_attempt>0);
  const commit=await api(root+'/git/commits/'+run.head_sha),jobs=await api(root+'/actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs?per_page=100');
  return qualifyArtifact(a,run,commit,current,jobs);
 }
 return null;
}
function checkFiles(directory,current,selection){
 const names=fs.readdirSync(directory).sort();need(names.join(',')==='resx-image.tar,validation.json');
 for(const n of names){const s=fs.lstatSync(path.join(directory,n));need(s.isFile()&&!s.isSymbolicLink());}
 const receiptRaw=fs.readFileSync(path.join(directory,'validation.json'));need(receiptRaw.length<16384);
 const receipt=validateReceipt(JSON.parse(receiptRaw),current);
 need(receipt.sourceSha===selection.sourceSha&&receipt.runId===selection.runId&&receipt.runAttempt===selection.runAttempt);
 const imagePath=path.join(directory,'resx-image.tar'),size=fs.statSync(imagePath).size;need(size>0&&size<=MAX_IMAGE_BYTES);
 // Streaming SHA avoids loading an entire image into the JS heap.
 const digest=crypto.createHash('sha256'),fd=fs.openSync(imagePath,'r');try{const b=Buffer.alloc(1024*1024);let n;while((n=fs.readSync(fd,b,0,b.length,null))>0)digest.update(b.subarray(0,n));}finally{fs.closeSync(fd);}
 need(digest.digest('hex')===receipt.archiveSha256);
 return{receipt,receiptSha256:hash(receiptRaw),imagePath};
}
function emit(values){for(const[k,v]of Object.entries(values)){need(/^[a-z_]+$/.test(k)&&!String(v).includes('\n'));if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,k+'='+v+'\n');}console.log(JSON.stringify(values));}
function releaseProvenance(current,selection,verified){
 need(current.treeSha===verified.receipt.treeSha&&selection.sourceSha===verified.receipt.sourceSha);
 return{schemaVersion:1,validationSourceSha:verified.receipt.sourceSha,validationTreeSha:current.treeSha,validationRunId:selection.runId,validationRunAttempt:selection.runAttempt,validationArtifactId:selection.artifactId,validationReceiptSha256:verified.receiptSha256,archiveSha256:verified.receipt.archiveSha256};
}
function requiredResult(r){
 need(r.source==='success');
 if(r.documentation==='true')need(r.application==='skipped'&&r.image==='skipped'&&r.reused==='skipped');
 else if(r.reuse==='true')need(r.application==='skipped'&&r.image==='skipped'&&r.reused==='success');
 else if(r.validationRequested==='true')need(r.application==='success'&&r.image==='success'&&r.reused==='skipped');
 else throw Error('EXPLICIT_VALIDATION_REQUIRED_NO_AUTOMATIC_TRIGGER');
 return true;
}
function storageMetadata(location){
 const u=new URL(location);need(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(!u.port||u.port==='443'));
 return{source:'official-GitHub-artifact-redirect',hostname:u.hostname,port:443,pathPrefix:u.pathname.startsWith('/actions-results/')?'/actions-results/':'unclassified',queryKeys:[...new Set(u.searchParams.keys())].sort().filter(k=>/^[A-Za-z0-9_-]{1,64}$/.test(k)),expiryFormat:u.searchParams.has('se')&&!Number.isNaN(Date.parse(u.searchParams.get('se')))?'ISO8601':'unclassified',containsUrl:false,containsQueryValues:false};
}
async function main(){
 const [mode]=process.argv.slice(2);need(process.argv.length===3);
 if(mode==='gate'){requiredResult({source:process.env.SOURCE_RESULT,application:process.env.APPLICATION_RESULT,image:process.env.IMAGE_RESULT,reused:process.env.REUSED_RESULT,documentation:process.env.DOCUMENTATION,reuse:process.env.REUSE,validationRequested:process.env.VALIDATION_REQUESTED});console.log('RESX CI complete: exact-content proof or explicit validation required.');return;}
 if(mode==='storage-metadata'){
  need(ID.test(process.env.VALIDATION_ARTIFACT_ID||'')&&typeof process.env.GH_TOKEN==='string'&&process.env.GH_TOKEN.length>0);
  const response=await fetch('https://api.github.com/repos/'+REPOSITORY+'/actions/artifacts/'+process.env.VALIDATION_ARTIFACT_ID+'/zip',{headers:{Authorization:'Bearer '+process.env.GH_TOKEN,Accept:'application/vnd.github+json'},redirect:'manual',signal:AbortSignal.timeout(20000)});
  try{if(response.status!==302)throw Error('STORAGE_METADATA_HTTP_'+response.status);const metadata=storageMetadata(response.headers.get('location'));fs.writeFileSync(path.join(process.env.RUNNER_TEMP,'resx-artifact-storage-metadata.json'),JSON.stringify(metadata),{flag:'wx',mode:0o600});console.log(JSON.stringify(metadata));}finally{if(response.body)await response.body.cancel();}return;
 }
 const current=identity(process.env.SOURCE_SHA);
 if(mode==='discover'){
  const selection=await discover(current,apiClient(process.env.GH_TOKEN));
  if(process.env.EXPECTED_ARTIFACT_ID)need(selection?.artifactId===process.env.EXPECTED_ARTIFACT_ID&&selection?.runId===process.env.EXPECTED_ORIGIN_RUN_ID);
  const file=path.join(process.env.RUNNER_TEMP,'resx-reuse-selection.json');fs.writeFileSync(file,JSON.stringify({current,selection}),{flag:'wx'});
  let changed=[];if(process.env.BASE_SHA){need(SHA.test(process.env.BASE_SHA));changed=git('diff','--name-only',process.env.BASE_SHA,current.sourceSha).split(/\r?\n/).filter(Boolean);}
  const policy=JSON.parse(fs.readFileSync(path.join(__dirname,'resx-validation-policy.json')));
  const explicit=process.env.VALIDATION_REQUESTED==='true';if(explicit)need(process.env.GITHUB_EVENT_NAME==='workflow_dispatch'&&process.env.EXPECTED_SHA===current.sourceSha);
  emit({reuse:!!selection,validation_requested:!selection&&(explicit||automaticValidation(policy,changed)),input_key:current.inputKey,selection_file:file,artifact_id:selection?.artifactId||'',origin_run_id:selection?.runId||''});return;
 }
 if(mode==='record'){
  need(process.env.APPLICATION_RESULT==='success'&&process.env.SOURCE_RESULT==='success');
  const dir=process.env.VALIDATION_DIRECTORY;need(path.isAbsolute(dir));fs.mkdirSync(dir,{recursive:true});
  const archive=path.join(dir,'resx-image.tar'),data=JSON.parse(fs.readFileSync(process.env.CONTEXT_RECEIPT));
  need(data.sourceSha===current.sourceSha&&HEX.test(data.contextSha256)&&fs.statSync(archive).size>0&&fs.statSync(archive).size<=MAX_IMAGE_BYTES);
  const archiveHash=crypto.createHash('sha256'),stream=fs.createReadStream(archive);for await(const b of stream)archiveHash.update(b);
  const r={schemaVersion:1,repository:REPOSITORY,repositoryId:REPOSITORY_ID,...current,platform:'linux/amd64',nodeVersion:'22.23.5',runtimeConfigurationIncluded:false,runId:process.env.GITHUB_RUN_ID,runAttempt:Number(process.env.GITHUB_RUN_ATTEMPT),imageId:fs.readFileSync(process.env.IMAGE_ID_FILE,'utf8').trim(),archiveSha256:archiveHash.digest('hex'),databaseClosureSha256:data.databaseClosure?.sha256,applicationResult:'success',imageResult:'success'};
  validateReceipt(r,current);fs.writeFileSync(path.join(dir,'validation.json'),JSON.stringify(r),{flag:'wx'});emit({input_key:current.inputKey});return;
 }
 if(mode==='verify'){
  const saved=JSON.parse(fs.readFileSync(path.join(process.env.RUNNER_TEMP,'resx-reuse-selection.json')));need(saved.current.sourceSha===current.sourceSha&&saved.current.inputKey===current.inputKey&&saved.selection);
  // Refresh provenance after download. Never trust a job output alone.
  const api=apiClient(process.env.GH_TOKEN),a=await api('/repos/'+REPOSITORY+'/actions/artifacts/'+saved.selection.artifactId),run=await api('/repos/'+REPOSITORY+'/actions/runs/'+saved.selection.runId);need(SHA.test(run.head_sha)&&Number.isSafeInteger(run.run_attempt)&&run.run_attempt>0);
  const commit=await api('/repos/'+REPOSITORY+'/git/commits/'+run.head_sha),jobs=await api('/repos/'+REPOSITORY+'/actions/runs/'+saved.selection.runId+'/attempts/'+run.run_attempt+'/jobs?per_page=100');
  const fresh=qualifyArtifact(a,run,commit,current,jobs);need(JSON.stringify(fresh)===JSON.stringify(saved.selection));
  const verified=checkFiles(process.env.VALIDATION_DIRECTORY,current,fresh);
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP,'resx-reused-validation.json'),JSON.stringify({sourceSha:current.sourceSha,treeSha:current.treeSha,origin:fresh,validationReceiptSha256:verified.receiptSha256,reused:true}),{flag:'wx'});
  const artifactProvenance=releaseProvenance(current,fresh,verified);
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP,'resx-artifact-provenance.json'),JSON.stringify(artifactProvenance),{flag:'wx'});
  emit({verified:true,validation_source_sha:verified.receipt.sourceSha,image_id:verified.receipt.imageId,artifact_provenance_json:JSON.stringify(artifactProvenance)});return;
 }
 throw Error('RESX_VALIDATION_REUSE_REJECTED');
}
if(require.main===module)main().catch(error=>{console.error(/^(?:STORAGE_METADATA_HTTP_[0-9]{3}|EXPLICIT_VALIDATION_REQUIRED_NO_AUTOMATIC_TRIGGER)$/.test(error.message)?error.message:'RESX_VALIDATION_REUSE_REJECTED');process.exitCode=1;});
module.exports={identity,automaticValidation,validateReceipt,qualifyArtifact,discover,checkFiles,releaseProvenance,requiredResult,storageMetadata,hash,MANDATORY_JOBS};
