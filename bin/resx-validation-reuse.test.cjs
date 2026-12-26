'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const r=require('./resx-validation-reuse.cjs');
const current={sourceSha:'a'.repeat(40),treeSha:'b'.repeat(40),workflowSha256:'c'.repeat(64),inputKey:'d'.repeat(64)};
const receipt=()=>({schemaVersion:1,repository:'nguijoel/ontoo-resx',repositoryId:795522855,...current,sourceSha:'e'.repeat(40),platform:'linux/amd64',nodeVersion:'22.23.5',runtimeConfigurationIncluded:false,runId:'123',runAttempt:1,imageId:'sha256:'+'f'.repeat(64),archiveSha256:r.hash(Buffer.from('synthetic image archive')),databaseClosureSha256:'1'.repeat(64),applicationResult:'success',imageResult:'success'});
const artifact=()=>({id:456,expired:false,name:'resx-validated-'+current.inputKey,size_in_bytes:100,digest:'sha256:'+'2'.repeat(64),workflow_run:{id:123,head_sha:'e'.repeat(40)}});
const run=()=>({id:123,repository:{id:795522855},head_repository:{id:795522855},path:'.github/workflows/resx-ci.yml',status:'completed',conclusion:'success',run_attempt:1,event:'pull_request',head_sha:'e'.repeat(40)});
const commit=()=>({sha:'e'.repeat(40),tree:{sha:current.treeSha}});
const jobs=()=>({total_count:4,jobs:r.MANDATORY_JOBS.map(name=>({name,status:'completed',conclusion:'success',run_attempt:1,head_sha:'e'.repeat(40)}))});
test('actual Git identity ignores new commit history and untracked runtime settings, but detects changed policy bytes',()=>{
 const cp=require('node:child_process'),original=process.cwd(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'resx-identity-test-'));
 const git=(...args)=>cp.execFileSync('git',['-c','user.name=fixture','-c','user.email=fixture@example.invalid',...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 try{process.chdir(dir);git('init','--quiet');fs.mkdirSync('.github/workflows',{recursive:true});fs.writeFileSync('.github/workflows/resx-ci.yml','name: synthetic validation\n');git('add','.');git('commit','--quiet','-m','first');const a=r.identity(git('rev-parse','HEAD'));
  git('commit','--quiet','--allow-empty','-m','same content promoted');const b=r.identity(git('rev-parse','HEAD'));assert.notEqual(a.sourceSha,b.sourceSha);assert.equal(a.inputKey,b.inputKey);
  fs.writeFileSync('runtime-profile.local','synthetic runtime port only');assert.equal(r.identity(b.sourceSha).inputKey,b.inputKey);
  fs.appendFileSync('.github/workflows/resx-ci.yml','# changed quality requirements\n');git('add','.github');git('commit','--quiet','-m','changed policy');const c=r.identity(git('rev-parse','HEAD'));assert.notEqual(c.inputKey,b.inputKey);
 }finally{process.chdir(original);fs.rmSync(dir,{recursive:true});}
});
test('owner-selected empty trigger list starts no automatic validation for any changed path',()=>{
 const p=JSON.parse(fs.readFileSync(path.join(__dirname,'resx-validation-policy.json')));assert.deepEqual(p.automaticValidationTriggers,[]);
 assert.equal(r.automaticValidation(p,['api/src/main.ts','webapp/src/environments/environment.preview.ts','yarn.lock','.github/workflows/resx-ci.yml']),false);
 assert.equal(r.automaticValidation(p,[]),false);
});
test('future explicit triggers are path-bounded; unknown paths do not silently enroll',()=>{
 const p={schemaVersion:1,automaticValidationTriggers:['api/src/**','webapp/src/*.ts']};
 assert.equal(r.automaticValidation(p,['api/src/controllers/project.ts']),true);assert.equal(r.automaticValidation(p,['webapp/src/main.ts']),true);
 assert.equal(r.automaticValidation(p,['webapp/src/app/page.ts','docs/change.md']),false);
 assert.throws(()=>r.automaticValidation({schemaVersion:1,automaticValidationTriggers:['../**']},['api/src/main.ts']));
});
test('same tree accepts a new commit identity; changed input or policy never borrows old receipt',()=>{
 assert.equal(r.validateReceipt(receipt(),current).sourceSha,'e'.repeat(40));
 for(const key of ['treeSha','workflowSha256','inputKey'])assert.throws(()=>r.validateReceipt(receipt(),{...current,[key]:'0'.repeat(current[key].length)}));
 for(const mutation of [{repositoryId:634017279},{applicationResult:'skipped'},{imageResult:'failure'},{runtimeConfigurationIncluded:true},{archiveSha256:''},{runAttempt:0}])assert.throws(()=>r.validateReceipt({...receipt(),...mutation},current));
});
test('native origin requires exact repository/workflow/run/current attempt and all mandatory jobs',()=>{
 assert.equal(r.qualifyArtifact(artifact(),run(),commit(),current,jobs()).artifactId,'456');
 for(const mutation of [{path:'.github/workflows/resx-fast.yml'},{conclusion:'failure'},{status:'in_progress'},{head_repository:{id:123}},{event:'schedule'}])assert.throws(()=>r.qualifyArtifact(artifact(),{...run(),...mutation},commit(),current,jobs()));
 for(const conclusion of ['skipped','failure','cancelled','neutral']){const j=jobs();j.jobs[1].conclusion=conclusion;assert.throws(()=>r.qualifyArtifact(artifact(),run(),commit(),current,j));}
 const missing=jobs();missing.jobs.pop();missing.total_count=3;assert.throws(()=>r.qualifyArtifact(artifact(),run(),commit(),current,missing));
 const stale=jobs();stale.jobs[0].run_attempt=2;assert.throws(()=>r.qualifyArtifact(artifact(),run(),commit(),current,stale));
 assert.throws(()=>r.qualifyArtifact({...artifact(),expired:true},run(),commit(),current,jobs()));
 assert.throws(()=>r.qualifyArtifact(artifact(),run(),{...commit(),tree:{sha:'0'.repeat(40)}},current,jobs()));
});
test('no stored artifact is unavailable evidence, not automatic build or success',async()=>{
 assert.equal(await r.discover(current,async()=>({total_count:0,artifacts:[]})),null);
 await assert.rejects(()=>r.discover(current,async()=>({total_count:101,artifacts:[]})));
});
test('discovery independently loads native origin run, source tree and complete jobs',async()=>{
 const calls=[];const found=await r.discover(current,async route=>{calls.push(route);if(route.includes('/actions/artifacts?'))return{total_count:1,artifacts:[artifact()]};if(route.endsWith('/actions/runs/123'))return run();if(route.includes('/git/commits/'))return commit();if(route.endsWith('/attempts/1/jobs?per_page=100'))return jobs();throw Error('UNEXPECTED_ROUTE');});
 assert.equal(found.sourceSha,'e'.repeat(40));assert.equal(calls.length,4);
});
test('download verification rejects changed image, missing/extra members and borrowed origin',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'resx-reuse-test-'));try{
  fs.writeFileSync(path.join(dir,'validation.json'),JSON.stringify(receipt()));fs.writeFileSync(path.join(dir,'resx-image.tar'),'synthetic image archive');
  const selected=r.qualifyArtifact(artifact(),run(),commit(),current,jobs()),v=r.checkFiles(dir,current,selected);assert.equal(v.receipt.imageId,receipt().imageId);
  assert.throws(()=>r.checkFiles(dir,current,{...selected,runId:'124'}));
  fs.writeFileSync(path.join(dir,'resx-image.tar'),'corrupt');assert.throws(()=>r.checkFiles(dir,current,selected));
  fs.writeFileSync(path.join(dir,'resx-image.tar'),'synthetic image archive');fs.writeFileSync(path.join(dir,'extra'),'unexpected');assert.throws(()=>r.checkFiles(dir,current,selected));
 }finally{fs.rmSync(dir,{recursive:true});}
});
test('required check fails when evidence is missing, failed, cancelled or partially skipped',()=>{
 const base={source:'success',application:'skipped',image:'skipped',reused:'skipped',documentation:'false',reuse:'false',validationRequested:'false'};
 assert.throws(()=>r.requiredResult(base),/EXPLICIT_VALIDATION_REQUIRED/);
 assert.equal(r.requiredResult({...base,reuse:'true',reused:'success'}),true);
 assert.equal(r.requiredResult({...base,validationRequested:'true',application:'success',image:'success'}),true);
 assert.equal(r.requiredResult({...base,documentation:'true'}),true);
 for(const value of ['failure','cancelled','skipped',''])assert.throws(()=>r.requiredResult({...base,reuse:'true',reused:value}));
 assert.throws(()=>r.requiredResult({...base,reuse:'true',reused:'success',source:'failure'}));
 assert.throws(()=>r.requiredResult({...base,validationRequested:'true',application:'success'}));
});
test('workflow retains every original validation command, exact required name and no release rebuild',()=>{
 const ci=fs.readFileSync(path.join(__dirname,'../.github/workflows/resx-ci.yml'),'utf8'),release=fs.readFileSync(path.join(__dirname,'../.github/workflows/resx-release.yml'),'utf8');
 for(const command of ['yarn --cwd api test','yarn build:api','yarn --cwd webapp ng build --configuration=preview','docker build --platform linux/amd64','bin/resx-phase1.test.cjs','bin/resx-runtime.test.cjs','bin/resx-dev.test.cjs'])assert.ok(ci.includes(command),command);
 assert.match(ci,/name: RESX CI\n/);assert.match(ci,/needs: \[source, application, image, reused\]/);assert.match(ci,/validation_requested == 'true'/);assert.match(ci,/resx-validation-reuse.cjs gate/);
 assert.doesNotMatch(release,/docker build/);assert.match(release,/docker load --input/);assert.match(release,/environment: hosting-pre/);assert.match(release,/RESX_ARTIFACT_PROVENANCE_JSON/);
});
test('reused release identity includes exact provenance; legacy receipt identity stays unchanged',()=>{
 const lib=require('./resx-release.cjs'),rc={repositoryId:'795522855',sourceSha:current.sourceSha,runId:'321',runAttempt:1,registryRepository:'ghcr.io/nguijoel/ontoo-resx',registryManifestDigest:'sha256:'+'3'.repeat(64),imageId:receipt().imageId};
 const v={receipt:receipt(),receiptSha256:'4'.repeat(64)},s={sourceSha:v.receipt.sourceSha,runId:'123',runAttempt:1,artifactId:'456'},p=r.releaseProvenance(current,s,v);
 const legacy=lib.request('deploy',rc),a=lib.request('deploy',rc,undefined,undefined,p),b=lib.request('deploy',rc,undefined,undefined,{...p,validationArtifactId:'457'});
 assert.equal(legacy.releaseId,r.hash(Buffer.from(lib.canonical(rc))));assert.notEqual(a.releaseId,legacy.releaseId);assert.notEqual(a.releaseId,b.releaseId);
 assert.throws(()=>lib.request('rollback',null,'5'.repeat(64),{sourceSha:current.sourceSha,runId:'321',runAttempt:1},p));
});
test('artifact read capability stays on the official bounded HTTPS route and never enters release identity',async()=>{
 const lib=require('./resx-release.cjs'),location='https://productionresultssa7.blob.core.windows.net/actions-results/synthetic/artifact.zip?se=synthetic-expiry&sig=synthetic-signature';
 const calls=[];const got=await lib.artifactLocation({validationArtifactId:'456'},'synthetic-token',async(url,options)=>{calls.push({url,options});return{status:302,headers:{get:()=>location}};});
 assert.equal(got,location);assert.equal(calls[0].options.redirect,'manual');assert.equal(calls[0].url,'https://api.github.com/repos/nguijoel/ontoo-resx/actions/artifacts/456/zip');
 for(const u of ['http://productionresultssa7.blob.core.windows.net/a?sig=x','https://attacker.example/a?sig=x','https://user:password@productionresultssa7.blob.core.windows.net/a?sig=x','https://productionresultssa7.blob.core.windows.net:8443/a?sig=x','https://productionresultssa7.blob.core.windows.net/a?sig=x#fragment'])assert.throws(()=>lib.validateArtifactLocation(u));
 await assert.rejects(()=>lib.artifactLocation({validationArtifactId:'456'},'synthetic-token',async()=>({status:401,headers:{get:()=>null}})));
 const cli=fs.readFileSync(path.join(__dirname,'resx-release.cjs'),'utf8');assert.ok(cli.indexOf('JSON.stringify(selected.packet)')<cli.indexOf('artifactDownloadUrl: await artifactLocation'));
 assert.match(cli,/JSON.stringify\(wirePacket\) \+ '\\n', 900000/);
});
test('native storage qualification exports only host/path shape and query key names',()=>{
 const m=r.storageMetadata('https://productionresultssa7.blob.core.windows.net/actions-results/opaque/artifact.zip?se=2026-12-27T00%3A00%3A00Z&sig=synthetic-private-signature');
 assert.equal(m.hostname,'productionresultssa7.blob.core.windows.net');assert.equal(m.pathPrefix,'/actions-results/');assert.equal(m.expiryFormat,'ISO8601');assert.deepEqual(m.queryKeys,['se','sig']);
 const encoded=JSON.stringify(m);for(const privateText of ['synthetic-private-signature','opaque/artifact.zip','2026-12-27'])assert.ok(!encoded.includes(privateText));assert.equal(m.containsUrl,false);
});
test('operational storage qualification is opt-in and cannot fail original image validation',()=>{
 const ci=fs.readFileSync(path.join(__dirname,'../.github/workflows/resx-ci.yml'),'utf8'),image=ci.split('\n  image:\n')[1].split('\n  reused:\n')[0],reused=ci.split('\n  reused:\n')[1].split('\n  required:\n')[0];
 assert.ok(!image.includes('storage-metadata'));assert.match(reused,/if: inputs\.qualify_storage == true/);assert.match(reused,/continue-on-error: true/);assert.match(reused,/steps\.storage\.outcome == 'success'/);
 assert.match(ci,/qualify_storage:[\s\S]*?default: false/);assert.match(ci,/sudo apt-get update && sudo apt-get install -y --no-install-recommends nasm/);
 const docker=fs.readFileSync(path.join(__dirname,'../deploy/resx/Dockerfile'),'utf8');assert.match(docker.split(/\nFROM /)[1],/python3 make g\+\+ nasm ca-certificates/);
 assert.ok(!docker.split(/\nFROM /).slice(2).join('\nFROM ').includes('apt-get install -y --no-install-recommends python3 make g++ nasm'));
});
