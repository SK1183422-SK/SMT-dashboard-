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

test('Only an assigned contact sees revision reminders, preserved images and time marks',async t=>{
 const {client,extra,save,manager}=await setup(t)
 const {clientTools}=await import('./planning.mjs')
 const oak=await client('meera@example.test'),drift=await client('kabir@example.test')
 const view=await oak(),image=view.posts.find(x=>x.id==='linen')
 const reminders=(v,at)=>clientTools(extra,v,at).reminders.find(i=>i.id===image.id)
 assert.equal(reminders(view,image.due-3600000).status,'Approval due within 24h')
 assert.equal(reminders(view,image.due).status,'New date needed')
 assert.equal(reminders(await drift()),undefined)
 const mark={x:.2,y:.7}
 await assert.rejects(oak('feedback',{id:'linen',version:view.version,message:'Invalid',mark:{x:3,y:.2}}),/image/)
 await oak('feedback',{id:'linen',version:view.version,message:'Move the text',mark})
 assert.equal(reminders(await oak()),undefined)
 await save('revise',{brand:'oak',id:'linen',caption:'Updated layout',message:'Check this',art:'studio',due:Date.now()+172800000,platform:'facebook'})
 const updated=await oak(),revised=updated.posts.find(p=>p.id==='linen')
 assert.equal(reminders(updated).status,'Revision ready')
 assert.equal(revised.versions.at(-1).caption,image.caption)
 assert.equal(revised.versions.at(-1).art,image.art)
 assert.deepEqual(revised.history.at(-2).mark,mark)
 await oak('feedback',{id:'loom',version:updated.version,message:'Shorten here',mark:{time:2.5}})
 assert.equal(manager().clients.find(c=>c.id==='oak').posts.find(p=>p.id==='loom').history.at(-1).mark.time,2.5)
})
test('Monthly report notes and links are scoped to a brand, with a recorded previous period',async t=>{
 const {api,extra,manager,save}=await setup(t)
 const {adSnapshot,summaryFor}=await import('./planning.mjs')
 const note='Check qualified leads before increasing spend.',url='https://www.instagram.com/p/TestPost/'
 await assert.rejects(save('reportNote',{brand:'oak',note,links:'https://instagram.com.example.test/p/'}),/HTTPS/)
 await save('reportNote',{brand:'oak',note,links:url})
 const {month,clients}=manager(),oak=clients.find(c=>c.id==='oak')
 assert.deepEqual(oak.report.links,[url])
 assert.equal(oak.report.note,note)
 assert.equal(clients.find(c=>c.id==='drift').report.note,'')
 adSnapshot(api.snapshot().state,extra)
 const next=new Date(month+'-01');next.setUTCMonth(next.getUTCMonth()+1)
 const result=summaryFor(extra,'oak',next.toISOString().slice(0,7))
 assert.equal(result.prior.spend,oak.spend)
 assert.equal(result.note,'')
})
test('Response timers, blocked alerts, projected hours and publishing ownership',async t=>{
 const {manager,save}=await setup(t)
 await save('task',{brand:'oak',owner:'arjun',title:'Review draft',estimate:4.25,due:date(2),stage:'To do'})
 const row=()=>manager().queue.find(r=>r.title==='Review draft')
 const load=()=>manager().plan.people.find(o=>o.id==='arjun')
 assert.equal(row().estimate,4.25)
 const initial=load().estimated
 const values={id:row().key,hours:6,respondBy:date(-1)+'T10:00'}
 await save('deadline',values)
 assert.equal(row().escalation,'Overdue')
 assert.equal(row().lead,'nina')
 assert.equal(load().estimated,initial+1.75)
 await save('deadline',{...values,reply:'Contacted client'})
 assert.equal(row().escalation,null)
 await save('task',{brand:'oak',id:row().id,owner:'arjun',stage:'Blocked',title:'Review draft',due:date(2)})
 assert.equal(row().escalation,'Blocked')
 await save('capacity',{owner:'arjun',hours:2})
 assert.ok(load().estimated>load().capacity)
 const alert={brand:'oak',type:'Expired connection',owner:'arjun',title:'Check access'}
 await save('incident',alert)
 const item=manager().plan.issues.find(x=>x.title===alert.title)
 await save('incident',{...alert,id:item.id,resolution:'Reconnected'})
 assert.equal(manager().plan.issues.find(x=>x.id===item.id).resolved,'Reconnected')
 await assert.rejects(save('incident',{...alert,owner:'omar'}))
 await assert.rejects(save('capacity',{owner:'arjun',hours:50},'founder'))
})
test('Forecast includes the next 30 days, adjusts for part payments and keeps invoice dates unchanged',async t=>{
 const {save,founder}=await setup(t)
 const forecast=()=>founder().plan.cash
 const row=forecast().rows[0],base=forecast().expected-(row.expected>=date()&&row.expected<=date(29)?row.balance:0)
 await save('expected',{id:row.id,date:date(30)},'founder')
 assert.equal(forecast().expected,base)
 await save('expected',{id:row.id,date:date(29)},'founder')
 await save('opening',{amount:50000},'founder')
 await save('planned',{title:'Studio',amount:12000,date:date()},'founder')
 await save('paid',{brand:row.client,id:row.id,amount:1000})
 const c=forecast()
 assert.equal(c.rows.find(r=>r.id===row.id).due,row.due)
 assert.equal(c.days.length,30)
 assert.equal(c.closing,base+row.balance-1000+50000-12000)
 assert.equal(c.days.at(-1).balance,c.closing)
 await assert.rejects(save('opening',{amount:999}))
})
test('Profitability excludes media, includes time and direct costs, and keeps staff rates private',async t=>{
 const {save,founder,manager,client}=await setup(t)
 const profit=()=>founder().plan.profits.find(x=>x.id==='oak')
 const fees=profit().fees
 const work={brand:'oak',title:'Delivery',date:date(),hours:2.5,owner:'arjun'}
 await save('logTime',work)
 await assert.rejects(save('logTime',{...work,hours:22}))
 await save('rate',{owner:'arjun',amount:70000},'founder')
 await save('direct',{brand:'oak',title:'Equipment',date:date(),amount:25000},'founder')
 assert.equal(profit().profit,fees-175000-25000)
 assert.equal(manager().plan.rates,undefined)
 assert.equal((await (await client('meera@example.test'))()).plan,undefined)
 await save('deleteTime',{id:manager().plan.time[0].id})
 assert.equal(profit().profit,fees-25000)
})
test('Retention uses client visits, excludes preview sessions and assigns dated follow-ups',async t=>{
 const {save,founder,manager,client}=await setup(t)
 const period=()=>founder().plan.trends.at(-1),before=period().visits
 await client('meera@example.test','founder')
 await client('meera@example.test')
 assert.equal(period().visits,before+1)
 for(const [brand,outcome] of [['oak','Renewed'],['moss','Lost']])await save('outcome',{brand,outcome,title:'Contract',date:date()},'founder')
 assert.equal(period().Renewed,1)
 assert.equal(period().Lost,1)
 await save('request',{brand:'oak',message:'Call before renewal',retention:true,due:date(3)},'founder')
 const follow=manager().requests.find(r=>r.retention)
 assert.equal(follow.owner,'nina')
 assert.equal(follow.due,date(3))
})

test('Corrections preserve payments and reconcile across client, manager and founder after restore',async t=>{
 const {client,manager,founder,api,extra,save}=await setup(t)
 const {clientTools}=await import('./planning.mjs')
 const meera=await client('meera@example.test')
 const start=founder()
 await save('invoice',{brand:'oak',service:'Video editing',engagement:'films',due:date(),amount:850000})
 const id=(await meera()).bills.at(-1).id
 await save('paid',{id,brand:'oak',amount:100000})
 const receipt=(await meera()).bills.find(b=>b.id===id).receipts[0]
 const edit={id,brand:'oak',amount:750000,reason:'Removed the optional cutdown'}
 await assert.rejects(save('correctInvoice',{...edit,amount:99999}),/below payments/)
 await assert.rejects(save('correctInvoice',{...edit,brand:'drift'}),/invoice for this client/)
 await assert.rejects(save('correctInvoice',edit,'founder'),/expenses/)
 await assert.rejects(save('correctInvoice',{...edit,reason:' '}),/description/)
 await save('correctInvoice',edit)
 const updated=await meera()
 const bill=updated.bills.find(b=>b.id===id)
 assert.equal(bill.amount,750000)
 assert.deepEqual(bill.receipts,[receipt])
 assert.equal(clientTools(extra,updated).adjustments[0].reason,edit.reason)
 assert.deepEqual(clientTools(extra,{id:'drift',bills:[bill],posts:[]}).adjustments,[])
 assert.equal(manager().clients.find(c=>c.id==='oak').bills.find(b=>b.id===id).amount,bill.amount)
 assert.equal(founder().income,start.income+100000)
 assert.equal(founder().outstanding,start.outstanding+650000)
 assert.equal(founder().adjustments[0].before,850000)
 const restored=await setup(t,JSON.parse(JSON.stringify({...api.snapshot(),extra})))
 assert.deepEqual(restored.founder().adjustments,founder().adjustments)
 assert.equal(restored.founder().outstanding,founder().outstanding)
 await restored.save('paid',{id,brand:'oak',amount:650000})
 assert.equal(restored.founder().outstanding,start.outstanding)
})

test('Manual Meta reconciliation blocks the wrong brand, expired grants, duplicate rows and partial imports',async t=>{
 const {client,founder,manager,save,extra}=await setup(t)
 const {clientTools}=await import('./planning.mjs')
 const portal=await client('meera@example.test')
 const mapping={brand:'oak',page:'900000001',instagram:'900000002',account:'900000003',permission:'checked',expires:date(4)}
 const batch={brand:'oak',rows:[mapping.account,manager().month,'INR'].join('\t')+'\nReel test\tInstagram\tActive\t258.33\t2000\t20\nWeekend\tFacebook\tPaused\t200\t500\t3'}
 const oak=()=>manager().clients.find(c=>c.id==='oak')
 const old=oak().spend
 await assert.rejects(save('mapAccounts',mapping,'founder'),/expenses/)
 await assert.rejects(save('importAds',batch),/mapping/)
 await save('mapAccounts',{...mapping,expires:date(-2)})
 assert.ok(manager().plan.issues.some(row=>row.id==='permissions-oak'))
 await assert.rejects(save('importAds',batch),/mapping/)
 await save('mapAccounts',mapping)
 await assert.rejects(save('mapAccounts',{...mapping,brand:'drift'}),/different client/)
 await assert.rejects(save('importAds',{...batch,rows:batch.rows.replace(mapping.account,'900000004')}),/does not match/)
 await assert.rejects(save('importAds',{...batch,rows:batch.rows.replace('INR','USD')}),/INR/)
 await assert.rejects(save('importAds',{...batch,rows:batch.rows+'\n'+batch.rows.split('\n')[1]}),/Duplicate/)
 await assert.rejects(save('importAds',{...batch,rows:batch.rows.replace('Paused','unknown')}),/status/)
 assert.equal(oak().spend,old)
 await save('importAds',batch)
 const after=await portal(),stats=clientTools(extra,after)
 assert.equal(after.budget.prepaid,null)
 assert.equal(after.ads[0].spend,25833)
 assert.equal(oak().spend,45833)
 assert.equal(oak().leads,23)
 assert.equal(stats.reporting.source,'Spreadsheet')
 assert.equal(stats.reporting.month,manager().month)
 assert.equal(JSON.stringify(stats).includes(mapping.account),false)
 assert.equal(founder().clients.find(c=>c.id==='oak').impressions,2500)
 assert.equal(JSON.stringify(founder()).includes(mapping.account),false)
 await save('mapAccounts',{...mapping,account:'900000005'})
 assert.equal(oak().reporting.warning,'Previous account')
})
