import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { createReadinessFixture, initializeReadinessFixture } from '../support/semantic-readiness-lsp.mjs'
import { positionAt } from '../support/resident-interactive-lsp.mjs'

const main='export function run(parameter:number){return parameter}\n'
const held='const wrong:number="bad"\n'
async function until(check) {
  const end=Date.now()+7000
  while(!check()) {
    assert.ok(Date.now()<end,'controlled automatic diagnostic did not reach its expected state')
    await new Promise(resolve=>setTimeout(resolve,10))
  }
}

test('a foreground cancelled before admission cannot consume automatic diagnostic progress',
  {timeout:30000},async t=>{
  const f=createReadinessFixture(t,{
    ARKTS_BENCHMARK_CONTROL:'0',ARKTS_MEMORY_BUDGET_MB:undefined,
    ARKTS_TEST_WORKER_DIAGNOSE_HOLD_URI_SUFFIX:'/Held.ets',ARKTS_TEST_WORKER_DIAGNOSE_HOLD_MS:'1600',
    ARKTS_TEST_WORKER_DIAGNOSE_HOLD_COOPERATIVE:'1',
    NODE_OPTIONS:`--require=${JSON.stringify(path.resolve('tests/fixtures/diagnostic-yield-control.cjs'))}`,
  })
  fs.writeFileSync(path.join(f.workspace,'Main.ets'),main);fs.writeFileSync(path.join(f.workspace,'Held.ets'),held)
  await initializeReadinessFixture(f,3)
  const uri=f.uri('Main.ets'),heldUri=f.uri('Held.ets')
  f.session.openDocument({uri,version:1,text:main})
  await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===uri&&m.params.version===1,10000)
  f.session.openDocument({uri:heldUri,version:1,text:held})
  await until(()=>f.events().some(e=>e.event==='semantic.test.diagnose.hold.start'&&e.uri===heldUri))
  const params={textDocument:{uri},position:positionAt(main,main.lastIndexOf('parameter')+1)}
  fs.writeFileSync(path.join(f.directory,'diagnostic-admission-arm'),'hold this exact parent invocation')
  const id=f.session.nextRequestId++
  f.session.transport.send({jsonrpc:'2.0',id,method:'textDocument/definition',params})
  await until(()=>fs.existsSync(path.join(f.directory,'diagnostic-admission-entered')))
  f.session.transport.send({jsonrpc:'2.0',method:'$/cancelRequest',params:{id}})
  await until(()=>fs.existsSync(path.join(f.directory,'diagnostic-admission-cancelled')))
  fs.writeFileSync(path.join(f.directory,'diagnostic-admission-release'),'release original cancelled invocation')
  const cancelled=await f.session.transport.response(id,5000)
  assert.equal(cancelled.error?.code,-32800,JSON.stringify(cancelled))
  await until(()=>fs.existsSync(path.join(f.directory,'diagnostic-admission-finished')))
  assert.equal(f.events().filter(e=>e.event==='diagnostics.foreground.yield').length,0,
    'already cancelled work must not revoke a different current task')
  const fresh=await f.session.request('textDocument/definition',params)
  assert.equal(fresh.error,undefined,JSON.stringify(fresh))
  assert.deepEqual(fresh.result,[{uri,range:{start:positionAt(main,main.indexOf('parameter')),end:positionAt(main,main.indexOf('parameter')+9)}}])
  assert.equal(f.events().filter(e=>e.event==='diagnostics.foreground.yield').length,1)
  await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===heldUri&&m.params.version===1,10000)
  assert.equal(f.events().filter(e=>e.event==='semantic.worker.started').length,1)
  assert.deepEqual((await f.session.close()).exit,{code:0,signal:null})
})

test('foreground yields an automatic diagnostic once then lets the same-input retry finish',
  {timeout:30000},async t=>{
  const f=createReadinessFixture(t,{
    ARKTS_BENCHMARK_CONTROL:'0',ARKTS_MEMORY_BUDGET_MB:undefined,ARKTS_SEMANTIC_QUEUE_TRACE:'1',
    ARKTS_TEST_WORKER_DIAGNOSE_HOLD_URI_SUFFIX:'/Held.ets',ARKTS_TEST_WORKER_DIAGNOSE_HOLD_MS:'1600',
    ARKTS_TEST_WORKER_DIAGNOSE_HOLD_COOPERATIVE:'1',
    NODE_OPTIONS:`--require=${JSON.stringify(path.resolve('tests/fixtures/diagnostic-yield-control.cjs'))}`,
  })
  fs.writeFileSync(path.join(f.workspace,'Main.ets'),main)
  fs.writeFileSync(path.join(f.workspace,'Held.ets'),held)
  await initializeReadinessFixture(f,3)
  const uri=f.uri('Main.ets'),heldUri=f.uri('Held.ets')
  f.session.openDocument({uri,version:1,text:main})
  await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===uri&&m.params.version===1,10000)
  f.session.openDocument({uri:heldUri,version:1,text:held})
  const starts=()=>f.events().filter(e=>e.event==='semantic.test.diagnose.hold.start'&&e.uri===heldUri)
  const ends=()=>f.events().filter(e=>e.event==='semantic.test.diagnose.hold.end'&&e.uri===heldUri)
  await until(()=>starts().length===1)
  const params={textDocument:{uri},position:positionAt(main,main.lastIndexOf('parameter')+1)}
  const expected=[{uri,range:{start:positionAt(main,main.indexOf('parameter')),end:positionAt(main,main.indexOf('parameter')+9)}}]
  const first=await f.session.request('textDocument/definition',params)
  assert.equal(first.error,undefined,JSON.stringify(first));assert.deepEqual(first.result,expected)
  assert.equal(ends()[0]?.cancelled,true,'an interested foreground query should cooperatively release the automatic diagnosis')
  await until(()=>starts().length===2)
  const second=await f.session.request('textDocument/definition',params)
  assert.equal(second.error,undefined,JSON.stringify(second));assert.deepEqual(second.result,expected)
  assert.equal(ends()[1]?.cancelled,false,'the same-input retry must finish instead of being cancelled repeatedly')
  const diagnostic=await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===heldUri&&m.params.version===1,10000)
  assert.ok(diagnostic.params.diagnostics.some(d=>d.code===2322),'the current complete diagnosis must eventually publish')
  assert.equal(f.events().filter(e=>e.event==='diagnostics.foreground.yield').length,1)
  assert.equal(f.events().filter(e=>e.event==='semantic.worker.started').length,1)
  assert.deepEqual((await f.session.close()).exit,{code:0,signal:null})
})

for (const method of ['hover','textDocument/completion','completionItem/resolve','documentHighlight']) {
  test(`diagnostic yield follows the shared foreground classification for ${method}`,
    {timeout:30000},async t=>{
    const f=createReadinessFixture(t,{
      ARKTS_BENCHMARK_CONTROL:'0',ARKTS_MEMORY_BUDGET_MB:undefined,
      ARKTS_TEST_WORKER_DIAGNOSE_HOLD_URI_SUFFIX:'/Held.ets',ARKTS_TEST_WORKER_DIAGNOSE_HOLD_MS:'700',
      ARKTS_TEST_WORKER_DIAGNOSE_HOLD_COOPERATIVE:'1',
      NODE_OPTIONS:`--require=${JSON.stringify(path.resolve('tests/fixtures/diagnostic-yield-control.cjs'))}`,
    })
    fs.writeFileSync(path.join(f.workspace,'Main.ets'),main)
    fs.writeFileSync(path.join(f.workspace,'Held.ets'),held)
    await initializeReadinessFixture(f,3)
    const uri=f.uri('Main.ets'),heldUri=f.uri('Held.ets')
    f.session.openDocument({uri,version:1,text:main})
    await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===uri&&m.params.version===1,10000)
    const params={textDocument:{uri},position:positionAt(main,main.lastIndexOf('parameter')+3)}
    let item
    if(method==='completionItem/resolve') {
      const list=await f.session.request('textDocument/completion',params)
      assert.equal(list.error,undefined,JSON.stringify(list))
      item=list.result.items.find(x=>x.label==='parameter')
      assert.ok(item?.data,'resolve must use a real server-owned completion handle')
    }
    f.session.openDocument({uri:heldUri,version:1,text:held})
    await until(()=>f.events().some(e=>e.event==='semantic.test.diagnose.hold.start'&&e.uri===heldUri))
    const name=method==='hover'||method==='documentHighlight'?`textDocument/${method}`:method
    const response=await f.session.request(name,item??params)
    assert.equal(response.error,undefined,JSON.stringify(response))
    assert.ok(response.result,'the requested capability must return its actual result')
    if(method==='textDocument/completion') assert.ok(response.result.items.some(x=>x.label==='parameter'))
    if(method==='completionItem/resolve') assert.equal(response.result.label,'parameter')
    if(method==='documentHighlight') assert.ok(response.result.length>=2)
    const end=f.events().find(e=>e.event==='semantic.test.diagnose.hold.end'&&e.uri===heldUri)
    assert.equal(end?.cancelled,method!=='documentHighlight','automatic reads must not consume the foreground yield')
    const diagnostic=await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===heldUri&&m.params.version===1,10000)
    assert.ok(diagnostic.params.diagnostics.some(d=>d.code===2322))
    assert.equal(f.events().filter(e=>e.event==='diagnostics.foreground.yield').length,Number(method!=='documentHighlight'))
    assert.equal(f.events().filter(e=>e.event==='semantic.worker.started').length,1)
    assert.deepEqual((await f.session.close()).exit,{code:0,signal:null})
  })
}

test('new diagnostic input can yield again and closing its protected retry cannot resurrect it',
  {timeout:30000},async t=>{
  const f=createReadinessFixture(t,{
    ARKTS_BENCHMARK_CONTROL:'0',ARKTS_MEMORY_BUDGET_MB:undefined,
    ARKTS_TEST_WORKER_DIAGNOSE_HOLD_URI_SUFFIX:'/Held.ets',ARKTS_TEST_WORKER_DIAGNOSE_HOLD_MS:'700',
    ARKTS_TEST_WORKER_DIAGNOSE_HOLD_COOPERATIVE:'1',
    NODE_OPTIONS:`--require=${JSON.stringify(path.resolve('tests/fixtures/diagnostic-yield-control.cjs'))}`,
  })
  fs.writeFileSync(path.join(f.workspace,'Main.ets'),main);fs.writeFileSync(path.join(f.workspace,'Held.ets'),held)
  await initializeReadinessFixture(f,3)
  const uri=f.uri('Main.ets'),heldUri=f.uri('Held.ets')
  f.session.openDocument({uri,version:1,text:main})
  await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===uri&&m.params.version===1,10000)
  f.session.openDocument({uri:heldUri,version:1,text:held})
  const starts=()=>f.events().filter(e=>e.event==='semantic.test.diagnose.hold.start'&&e.uri===heldUri)
  const define=async()=>{
    const response=await f.session.request('textDocument/definition',{textDocument:{uri},position:positionAt(main,main.lastIndexOf('parameter')+1)})
    assert.equal(response.error,undefined,JSON.stringify(response));assert.equal(response.result.length,1)
    assert.equal(response.result[0].uri,uri)
  }
  await until(()=>starts().length===1);await define()
  await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===heldUri&&m.params.version===1,10000)
  assert.equal(starts().length,2)
  f.session.changeDocument({uri:heldUri,version:2,text:'const wrong:string=1\n'})
  await until(()=>starts().length===3);await define()
  await until(()=>starts().length===4)
  f.session.transport.send({jsonrpc:'2.0',method:'textDocument/didClose',params:{textDocument:{uri:heldUri}}})
  await define()
  const cleared=await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===heldUri&&m.params.version===undefined,10000)
  assert.deepEqual(cleared.params.diagnostics,[])
  assert.equal(starts().length,4,'a closed diagnosis must not gain another automatic retry')
  assert.equal(f.events().filter(e=>e.event==='diagnostics.foreground.yield'&&e.uri===heldUri).length,2)
  assert.equal(f.events().filter(e=>e.event==='semantic.worker.started').length,1)
  assert.deepEqual((await f.session.close()).exit,{code:0,signal:null})
})

test('foreground preserves the mutation barrier and an invalidated Program commit beyond cancellation grace',
  {timeout:30000},async t=>{
  const f=createReadinessFixture(t,{
    ARKTS_BENCHMARK_CONTROL:'0',ARKTS_MEMORY_BUDGET_MB:undefined,
    ARKTS_SEMANTIC_QUEUE_TRACE:'1',
    NODE_OPTIONS:`--require=${JSON.stringify(path.resolve('tests/fixtures/diagnostic-sync-yield-control.cjs'))}`,
  })
  fs.writeFileSync(path.join(f.workspace,'Main.ets'),main);fs.writeFileSync(path.join(f.workspace,'Held.ets'),held)
  await initializeReadinessFixture(f,3)
  const uri=f.uri('Main.ets'),heldUri=f.uri('Held.ets')
  f.session.openDocument({uri,version:1,text:main})
  await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===uri&&m.params.version===1,10000)
  fs.writeFileSync(path.join(f.directory,'diagnostic-sync-arm'),'block the next real diagnosis Program factory')
  f.session.openDocument({uri:heldUri,version:1,text:held+'let extra=0\n'})
  const entered=path.join(f.directory,'diagnostic-sync-entered')
  await until(()=>fs.existsSync(entered))
  assert.ok(JSON.parse(fs.readFileSync(entered,'utf8')).threadId>0)
  f.session.changeDocument({uri:heldUri,version:2,text:held+'let extra=1\n'})
  const response=await f.session.request('textDocument/definition',{textDocument:{uri},position:positionAt(main,main.lastIndexOf('parameter')+1)})
  assert.equal(response.error,undefined,JSON.stringify(response))
  assert.deepEqual(response.result,[{uri,range:{start:positionAt(main,main.indexOf('parameter')),end:positionAt(main,main.indexOf('parameter')+9)}}])
  assert.ok(fs.existsSync(entered+'.finished'),'the original in-place compiler commit must return before reuse')
  const diagnostic=await f.session.transport.notification('textDocument/publishDiagnostics',m=>m.params.uri===heldUri&&m.params.version===2,10000)
  assert.ok(diagnostic.params.diagnostics.some(d=>d.code===2322))
  assert.equal(f.events().filter(e=>e.event==='semantic.worker.started').length,1)
  assert.equal(f.events().filter(e=>e.event==='semantic.worker.unresponsive').length,0)
  t.diagnostic(fs.readFileSync(entered+'.eligibility','utf8'))
  assert.equal(f.events().filter(e=>e.event==='diagnostics.foreground.yield'&&e.uri===heldUri).length,0,
    'foreground must not borrow an already invalidated command or cross its pending mutation')
  assert.deepEqual((await f.session.close()).exit,{code:0,signal:null})
})
