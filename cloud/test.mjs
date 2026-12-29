import assert from 'node:assert/strict'
import {emulator} from './emulator.mjs'
const {mf,keys,name}=emulator()
try{
 const origin=(await mf.ready).origin
 const visit=(path,cookie='',body)=>fetch(origin+path,{method:body?'POST':'GET',headers:{'Origin':origin,'Cookie':cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
 async function login(audience){
   const r=await visit('/enter','',{key:keys[audience]})
   if(!r.ok)throw Error('Sign-in failed '+r.status+' '+(await r.text()).slice(0,120))
   return r.headers.get('set-cookie').split(';')[0]
 }
 const get=async(...args)=>{const r=await visit(...args);if(!r.ok)throw Error(args[0]+' '+r.status+' '+(await r.text()).slice(0,120));return r.json()}
 assert.equal((await visit('/manager/view')).status,401)
 assert.equal((await visit('/enter','',{key:'x'.repeat(32)})).status,403)
 const m=await login('manager'),f=await login('founder'),o=await login('oak')
 assert.equal((await visit('/founder/view',m)).status,401)
 assert.equal((await visit('/manager/view',o)).status,401)
 assert.equal((await visit('/client/drift/client-action',o,{op:'view'})).status,401)
 assert.equal((await visit('/founder/preview/client-action?demo=oak',f,{op:'approve'})).status,403)
 const client=await get('/client/oak/client-action',o,{op:'view',brand:'drift'})
 assert.equal(client.id,'oak')
 assert.ok(client.media['weave.webm'])
 assert.equal((await visit('/preview/weave.webm')).status,401)
 assert.equal((await visit('/preview/weave.webm',o)).status,200)
 assert.equal((await visit('/preview/coffee.webm',o)).status,401)
 const initial=await get('/founder/view',f)
 assert.equal(initial.invoices.length,5)
 const change=(role,cookie,op,values,version)=>get('/'+role+'/change',cookie,{op,version,...values})
 await change('founder',f,'request',{brand:'oak',message:'Please check schedule',due:initial.today},initial.revision)
 const manager=await get('/manager/view',m)
 const t=manager.queue.find(t=>t.founder)
 assert.equal(t.owner,'nina')
 await change('manager',m,'task',{...t,brand:'oak',stage:'Done',reply:'Checked'},manager.revision)
 const after=await get('/founder/view',f)
 assert.equal(after.requests[0].reply,'Checked')
 const view=await get('/client/oak/client-action',o,{op:'view'})
 await get('/client/oak/client-action',o,{op:'feedback',version:view.version,id:'loom',message:'Please include the brand logo'})
 assert.equal((await get('/manager/view',m)).queue.filter(t=>t.post==='loom').length,1)
 await mf.unsafeEvictDurableObject(name,'Studio',{name:'smt-review-v1'})
 const restored=await get('/manager/view',m)
 assert.equal(restored.queue.filter(t=>t.post==='loom').length,1)
 assert.equal((await get('/founder/view',f)).requests[0].reply,'Checked')
 assert.equal((await get('/client/oak/client-action',o,{op:'view'})).posts.find(p=>p.id==='loom').state,'changes')
 console.log('PASS · durable restart preserves sessions, replies and linked tasks')
 await get('/manager/logout',m,{})
 assert.equal((await visit('/manager/view',m)).status,401)
 console.log('PASS · role isolation, client scope, read-only previews, CEO requests, manager replies, feedback and logout')
}finally{await mf.dispose()}
