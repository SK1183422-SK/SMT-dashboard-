import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createWorkspace} from '../workspace.mjs'
import {seed,overview,change,date} from './data.mjs'
import {milestones,pacing,receivables} from './insights.mjs'

// A D1-compatible subset keeps these checks isolated from every running demo.
async function setup(t,checkpoint){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const api=createWorkspace()
  await api.initialize({
    prepare(sql){
      const item={
        params:[],
        bind(...params){item.params=params;return item},
        first(){return db.prepare(sql).get(...item.params)},
        all(){return {results:db.prepare(sql).all(...item.params)}},
        run(){db.prepare(sql).run(...item.params)}
      }
      return item
    },
    batch(steps){for(const q of steps)q.run()}
  },checkpoint)
  const extra=checkpoint?.extra||await seed(api)
  function notify(client){extra.version++;if(client)extra.visits.push({client,at:Date.now()})}
  api.observe(notify)
  const save=(op,values,role='manager')=>change(api,extra,role,{op,version:extra.version,...values},notify)
  async function client(email,preview=false){
    const code=await api.action({op:'code',email})
    const {session}=await api.action({op:'login',...code,preview})
    return (op='view',values={})=>api.action({op,...values,session})
  }
  return {api,extra,save,client,manager:()=>overview(api.snapshot(),extra,'manager'),founder:()=>overview(api.snapshot(),extra,'founder')}
}

test('Manager assignments transfer open work and preserve completed credit across restarts',async t=>{
 const {api,extra,save,manager}=await setup(t)
 const task=id=>manager().tasks.find(t=>t.id===id)
 await save('assign',{brand:'oak',team:'tech',owner:'diya'})
 assert.equal(task('review').owner,'diya')
 assert.equal(task('cut').team,'marketing')
 await save('task',{title:'QA landing page',stage:'Blocked',due:date(),owner:'omar',brand:'oak'})
 const restored=await setup(t,JSON.parse(JSON.stringify({...api.snapshot(),extra})))
 const after=restored.manager()
 assert.equal(after.clients.find(c=>c.id==='oak').team,'tech')
 assert.equal(after.tasks.find(t=>t.title==='QA landing page').stage,'Blocked')
 await assert.rejects(save('task',{owner:'arjun',brand:'oak'}),/assigned team/)
})
test('Fees, costs and client media spend stay distinct, including part payments',async t=>{
 const {save,manager,founder,client}=await setup(t),start=founder()
 const meera=await client('meera@example.test')
 await save('invoice',{brand:'oak',service:'Campaign production',engagement:'films',due:date(),amount:850000})
 const invoice=(await meera()).bills.at(-1)
 assert.equal(founder().income,start.income)
 assert.equal(invoice.amount,850000)
 await save('paid',{brand:'oak',amount:100000,id:invoice.id})
 assert.equal(founder().income,start.income+100000)
 assert.equal(founder().outstanding,start.outstanding+750000)
 await assert.rejects(save('paid',{brand:'oak',amount:800000,id:invoice.id}),/exceeds/)
 await save('expense',{title:'Office',category:'Studio',date:date(),amount:230000},'founder')
 assert.equal(founder().spend,start.spend+230000)
 assert.equal(founder().clients[0].spend,start.clients[0].spend)
 assert.equal(manager().expenses,undefined)
 assert.equal(founder().clients[0].bills,undefined)
 assert.equal((await meera()).tasks,undefined)
 await assert.rejects(save('invoice',{brand:'oak'},'founder'),/expenses/)
 await assert.rejects(save('expense',{brand:'oak'}))
})
test('Only standalone client sessions add portal activity and repeated visits count once for adoption',async t=>{
 const {client,founder}=await setup(t)
 const active=()=>founder().clients.filter(c=>c.visits).length
 const baseline=active()
 await client('anya@example.test',true)
 assert.equal(active(),baseline)
 await client('anya@example.test')
 await client('anya@example.test')
 assert.equal(active(),baseline+1)
 assert.equal(founder().clients.find(c=>c.id==='moss').visits,2)
})
test('A request reaches the manager and a revision reaches only the right client',async t=>{
 const {client,manager,save}=await setup(t)
 const oak=await client('meera@example.test'),drift=await client('kabir@example.test')
 await oak('feedback',{id:'loom',message:'Add a logo',version:(await oak()).version})
 assert.ok(manager().tasks.some(r=>r.post==='loom'&&r.stage!=='Done'))
 assert.equal(manager().queue.filter(r=>r.post==='loom').length,1)
 assert.ok(!(await drift()).posts.some(p=>p.id==='loom'))
 await save('revise',{brand:'oak',id:'loom',caption:'New',message:'Updated logo',due:Date.now()+86400000,platform:'instagram',art:'weave'})
 assert.ok(manager().tasks.some(r=>r.post==='loom'&&r.stage==='Done'))
 assert.ok(!manager().queue.some(r=>r.post==='loom'))
 await oak('approve',{id:'loom',version:(await oak()).version})
 assert.equal(manager().clients.find(c=>c.id==='oak').posts.find(p=>p.id==='loom').state,'approved')
})

test('Founder previews show the client calendar without edit or approval access',async t=>{
 const {manager,founder,client,save}=await setup(t)
 const original=manager().clients.find(c=>c.id==='oak')
 const card=founder().clients.find(c=>c.id==='oak')
 assert.ok(card.enabled)
 assert.deepEqual(card.posts.map(p=>p.id),original.posts.map(p=>p.id))
 const preview=await client('meera@example.test','founder')
 const {version}=await preview()
 await assert.rejects(preview('feedback',{id:'loom',message:'A private note',version}),/read-only/)
 await assert.rejects(preview('approve',{id:'linen',version}),/read-only/)
 for(const op of ['assign','invoice','create','revise','ad','budget','task','paid']){
   await assert.rejects(save(op,{brand:'oak'},'founder'),/expenses/)
 }
 assert.deepEqual(manager().clients.find(c=>c.id==='oak').posts,original.posts)
})
test('Founder requests go to the right lead and private replies survive restart',async t=>{
 const {save,manager,founder,client,api,extra}=await setup(t)
 const oak=await client('meera@example.test')
 const original=await oak()
 const message='Please check the colour treatment before delivery.'
 const input={brand:'oak',message,post:'loom',due:date(3)}
 await assert.rejects(save('request',{...input,brand:'drift'},'founder'),/post/)
 await assert.rejects(save('request',{...input,message:'  '},'founder'),/description/)
 await save('request',input,'founder')
 const req=manager().requests[0]
 assert.equal(req.owner,'nina')
 assert.equal(req.postTitle,'Loom to living room')
 const task=manager().tasks.find(t=>t.id===req.id)
 assert.equal(task.stage,'To do')
 await save('task',{...task,brand:'oak',stage:'Done',reply:'Checked with the designer.'})
 assert.equal(founder().requests[0].stage,'Done')
 const after=await oak()
 assert.deepEqual(after.posts,original.posts)
 assert.ok(!JSON.stringify(after).includes(message))
 await save('request',{brand:'drift',message:'Confirm targets',due:date(2)},'founder')
 assert.equal(manager().requests[0].owner,'veer')
 const reloaded=await setup(t,JSON.parse(JSON.stringify({...api.snapshot(),extra})))
 assert.equal(reloaded.founder().requests.find(r=>r.id===req.id).reply,'Checked with the designer.')
})

test('Outlook updates overdue fees and the watchlist after partial and full payments',async t=>{
 const {founder,manager,save}=await setup(t)
 const before=founder(),row=before.invoices.find(i=>i.client==='cove'&&i.bucket==='late')
 assert.ok(row)
 const flagged=()=>founder().watchlist.some(w=>w.client==='cove'&&w.issues.includes('Overdue payment'))
 assert.ok(flagged())
 await save('paid',{brand:'cove',id:'deposit-social',amount:250000})
 const after=founder()
 assert.equal(after.invoices.find(i=>i.client==='cove'&&i.bucket==='late').balance,row.balance-250000)
 assert.equal(after.income,before.income+250000)
 assert.equal(after.outstanding,before.outstanding-250000)
 await save('paid',{brand:'cove',id:'deposit-social',amount:row.balance-250000})
 assert.equal(flagged(),false)
 assert.equal(manager().invoices,undefined)
 assert.equal(founder().queue,undefined)
})

test('A founder follow-up appears in the correct queue and disappears when resolved',async t=>{
 const {founder,manager,save}=await setup(t)
 await save('request',{brand:'moss',message:'Check the renewal date',due:date()},'founder')
 const row=manager().queue.find(p=>p.founder)
 assert.equal(row.owner,'veer')
 await save('task',{...row,brand:'moss',stage:'Done',reply:'Checked'})
 assert.ok(!manager().queue.some(p=>p.id===row.id))
 assert.equal(founder().requests[0].reply,'Checked')
})

test('Due dates across month boundaries and active client renewals use calendar days',()=>{
 const today='2026-12-29'
 const installments=['2026-12-28','2026-12-29','2027-01-05','2027-01-06'].map((due,id)=>({id,due,amount:100}))
 const rows=receivables({installments,receipts:[],engagements:[],clients:[]},today)
 assert.deepEqual(rows.map(r=>r.bucket),['late','soon','soon','later'])
 const e={title:'Monthly work',status:'Active',client:'oak',due:today,renewal:'2027-01-28'}
 const dates=milestones([e,{...e,status:'Closed'},{...e,client:'other'},{...e,due:null,renewal:'2027-01-29'}],[{id:'oak'}],today)
 assert.deepEqual(dates.map(e=>e.kind),['Delivery','Renewal'])
})

test('Ad pacing uses month length and distinguishes unknown funds from zero',()=>{
 const check=(spend,prepaid,agreed=1000)=>pacing({spend,budget:{prepaid,agreed}},'2026-04-15').issues
 assert.deepEqual(check(500,null),[])
 assert.deepEqual(check(350,0),['Behind pace','Prepaid empty'])
 assert.deepEqual(check(650,100),['Ahead of pace','Prepaid low'])
 assert.deepEqual(check(1100,101),['Over budget'])
 assert.deepEqual(check(500,null,0),['No budget'])
 assert.equal(pacing({spend:100,budget:{agreed:200}},'2028-02-29').elapsed,1)
})
