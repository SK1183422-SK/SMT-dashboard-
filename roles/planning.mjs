import {reportingStatus} from './channels.mjs'
import {randomUUID} from 'node:crypto'

// Dates in reports and deadlines use Indian Standard Time. Currency is integer paise.
const localDay=ms=>new Date(ms+19800000).toISOString().slice(0,10)
const plusDays=(iso,n)=>new Date(Date.parse(iso)+n*86400000).toISOString().slice(0,10)
const shiftMonth=(m,n)=>{const d=new Date(m+'-01');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7)}
const totalOf=(rows,prop)=>rows.reduce((sum,r)=>sum+r[prop],0)
const issueTypes=['Failed post','Missing asset','Expired connection']
const outcomes=['Renewed','Lost','Reactivated']
const requestId=r=>r.post?'post-'+r.client+'-'+r.post:'task-'+r.id
const defaults={arjun:30,nina:28,isha:32,diya:32,omar:30,veer:28}
const baseEstimates={review:3,layout:8,shots:6,final:5,mobile:8,forms:4,qa:4}
const samplePrevious={
 oak:{spend:2590000,leads:102,impressions:110400},drift:{spend:1370000,leads:32,impressions:50200},
 cove:{spend:1650000,leads:51,impressions:73100},moss:{spend:1200000,leads:35,impressions:54100}
}
function planStore(extra){
 if(!extra.planning){
  const stamp=extra.started+'-01'
  extra.planning={
   capacities:{...defaults},estimates:{...baseEstimates},deadlines:{},time:[],costs:[],rates:{},
   notes:{},history:{[shiftMonth(extra.started,-1)]:samplePrevious},recorded:{},
   expected:{},scheduled:[],opening:0,events:[],audit:[],accessChecks:{},
   issues:[
    {id:'delivery',client:'oak',type:issueTypes[0],owner:'arjun',title:'Previous Reel delivery timed out',post:'loom'},
    {id:'asset',client:'cove',type:issueTypes[1],owner:'isha',title:'Carousel cover needs a replacement'},
    {id:'connection',client:'drift',type:issueTypes[2],owner:'veer',title:'Facebook Page permission expired'}
   ].map(r=>({...r,sample:true,date:stamp}))
  }
 }
 return extra.planning
}
export function adSnapshot(state,extra,now=Date.now()){
 const p=planStore(extra),month=localDay(now).slice(0,7)
 p.history[month]=Object.fromEntries(Object.entries(state.brands).map(([id,c])=>[id,{
   spend:totalOf(c.ads,'spend'),leads:totalOf(c.ads,'leads'),impressions:totalOf(c.ads,'impressions')
 }]))
 p.recorded[month]=now
}
export function summaryFor(extra,client,month){
 const p=planStore(extra),prev=shiftMonth(month,-1)
 return {month,previousMonth:prev,prior:p.history[prev]?.[client]??null,samplePrior:prev<extra.started,
  note:p.notes[client]?.[month]?.note||'',links:p.notes[client]?.[month]?.links||[],updated:p.notes[client]?.[month]?.updated||null}
}
export function clientTools(extra,view,now=Date.now()){
 const today=localDay(now),month=today.slice(0,7)
 const reminders=view.posts.filter(p=>p.state==='review').sort((a,b)=>a.due-b.due).map(p=>({
  id:p.id,title:p.title,due:p.due,revision:p.revision,
  status:p.due<=now?'New date needed':p.due-now<=86400000?'Approval due within 24h':'Revision ready'
 }))
 const adjustments=(extra.adjustments||[]).filter(a=>a.client===view.id&&view.bills?.some(b=>b.id===a.invoice))
 const simulations=(extra.deliveries||[]).filter(r=>r.client===view.id&&r.status==='Simulated').slice(0,8).map(({title,revision,completed})=>({title,revision,completed}))
 return {reminders,adjustments,simulations,reporting:reportingStatus(extra,view.id,today),report:summaryFor(extra,view.id,month),stamp:extra.revision+'-'+today+'-'+reminders.map(r=>r.status).join(',')}
}
export function managerTools(view,extra,queue,now=Date.now()){
 const p=planStore(extra),end=plusDays(view.today,6)
 for(const item of queue){
   item.key=requestId(item)
   const config=p.deadlines[item.key]
   item.estimate=p.estimates[item.key]??p.estimates[item.id]??2
   item.respondBy=config?.at??Date.parse(item.due+'T18:00:00+05:30')
   item.responded=config?.reply||''
   const blocked=item.stage==='Blocked'
   const late=item.due<view.today||(!item.responded&&item.respondBy<=now)
   item.escalation=blocked?'Blocked':late?'Overdue':null
   item.urgent=blocked||late
   item.lead=view.teams.find(t=>t.id===view.clients.find(c=>c.id===item.client)?.team)?.lead
 }
 const people=view.teams.flatMap(t=>t.people.map(o=>{
  const assigned=queue.filter(i=>i.owner===o.id&&i.due<=end)
  return {...o,team:t.id,capacity:p.capacities[o.id]??32,estimated:totalOf(assigned,'estimate'),count:assigned.length}
 }))
 const issues=p.issues.map(i=>({...i}))
 for(const c of view.clients){
  const mapped=view.teams.find(t=>t.id===c.team)?.people||[]
  for(const issue of issues.filter(i=>i.client===c.id))if(!mapped.some(o=>o.id===issue.owner))issue.owner=c.person
  if(c.reporting?.status==='Expired')issues.push({id:'permissions-'+c.id,auto:true,client:c.id,owner:c.person,type:issueTypes[2],title:'Review Meta account permissions in Meta ads',date:c.mapping.expires})
  c.report=summaryFor(extra,c.id,view.month)
  for(const post of c.posts){
   if(['published','draft','changes'].includes(post.state))continue
    const delivery=extra.deliveries?.find(r=>r.client===c.id&&r.post===post.id&&r.revision===post.revision)
    if(delivery?.status==='Failed'){
     issues.push({id:'rehearsal-'+post.id,auto:true,client:c.id,owner:c.person,post:post.id,type:issueTypes[0],title:post.title+' · '+delivery.note,date:localDay(post.due)})
     continue
    }
    if(delivery?.status==='Queued')continue
   if(!post.art||post.due<=now){
    const type=!post.art?issueTypes[1]:issueTypes[0]
    if(!issues.some(i=>!i.resolved&&i.client===c.id&&i.post===post.id&&i.type===type))issues.push({
     id:'auto-'+post.id,auto:true,client:c.id,owner:c.person,post:post.id,type,
     title:post.title+(!post.art?' · Creative required':' · Schedule elapsed without publication'),date:localDay(post.due)
    })
   }
  }
 }
 return {people,issues,end,time:p.time,escalations:queue.filter(i=>i.escalation).length}
}
export function founderTools(view,extra,invoices,payments){
 const p=planStore(extra),today=view.today,month=view.month,end=plusDays(today,29)
 const staff=view.teams.flatMap(t=>t.people)
 const rows=invoices.map(i=>({...i,expected:Object.hasOwn(p.expected,i.id)?p.expected[i.id]:i.due}))
 const incoming=rows.filter(i=>i.expected>=today&&i.expected<=end)
 const expected=totalOf(incoming,'balance')
 const planned=p.scheduled.filter(x=>x.date>=today&&x.date<=end)
 const outflow=totalOf(planned,'amount')
 let balance=p.opening
 const days=Array.from({length:30},(_,i)=>{
  const date=plusDays(today,i)
  const incomingToday=totalOf(incoming.filter(x=>x.expected===date),'balance')
  const outgoingToday=totalOf(planned.filter(x=>x.date===date),'amount')
  balance+=incomingToday-outgoingToday
  return {date,incoming:incomingToday,outgoing:outgoingToday,balance}
 })
 const profits=view.clients.map(c=>{
  const entries=p.time.filter(x=>x.client===c.id&&x.date.startsWith(month))
  const fees=totalOf(payments.filter(x=>x.clientId===c.id&&x.date.startsWith(month)),'amount')
  const direct=totalOf(p.costs.filter(x=>x.client===c.id&&x.date.startsWith(month)),'amount')
  const labour=entries.reduce((s,r)=>s+Math.round(r.hours*(p.rates[r.owner]??50000)),0)
  return {id:c.id,fees,direct,hours:totalOf(entries,'hours'),labour,profit:fees-direct-labour}
 })
 const trends=Array.from({length:6},(_,i)=>{
  const m=shiftMonth(month,i-5)
  const events=p.events.filter(e=>e.date.startsWith(m))
  const logins=extra.visits.filter(v=>localDay(v.at).startsWith(m))
  const counts=Object.fromEntries(outcomes.map(k=>[k,events.filter(e=>e.outcome===k).length]))
  return {month:m,tracked:m>=extra.started,visits:logins.length,brands:new Set(logins.map(v=>v.client)).size,...counts}
 })
 return {cash:{opening:p.opening,expected,outflow,closing:balance,days,rows,scheduled:p.scheduled,end},profits,
   rates:staff.map(o=>({...o,rate:p.rates[o.id]??50000,custom:Object.hasOwn(p.rates,o.id)})),
   costs:p.costs,time:p.time,events:p.events,trends,audit:p.audit.slice(0,40),checks:p.accessChecks}
}
const demand=(v,m='Check the form values.')=>{if(!v)throw Error(m)}
function description(v,max=120){
 demand(typeof v==='string'&&v.trim()&&v.length<=max,'Enter a description up to '+max+' characters.')
 return v.trim()
}
function dayValue(v){
 demand(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&plusDays(v,0)===v,'Choose a valid date.')
 return v
}
function hoursValue(value,max=168){
 const n=Number(value)
 demand(value!==''&&Number.isFinite(n)&&n>=0&&n<=max&&Number.isInteger(n*4),'Use quarter hours within the allowed range.')
 return n
}
function paise(n,negative=false){
 demand(Number.isSafeInteger(n)&&Math.abs(n)<1e12&&(negative||n>=0),'Enter a valid amount.')
 return n
}
function cleanSocialURL(url){
 const u=new URL(url)
 demand(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^(www\.|m\.)?(instagram\.com|facebook\.com)$/.test(u.hostname)&&u.pathname.length>1,'Use a public HTTPS Instagram or Facebook post URL.')
 return u.href
}
export function editPlan(view,extra,role,input){
 const p=planStore(extra),{op,id,owner,brand}=input
 const client=view.clients.find(c=>c.id===brand)
 const member=view.teams.find(t=>t.people.some(o=>o.id===owner))
 const record=()=>({id:randomUUID(),client:brand,date:dayValue(input.date),title:description(input.title)})
 if(role==='manager'){
  if(op==='capacity'){
   demand(member)
   p.capacities[owner]=hoursValue(input.hours)
  }else if(op==='deadline'){
   const item=view.queue.find(i=>i.key===id)
   demand(item,'This item is no longer open.')
   const at=Date.parse(input.respondBy+':00+05:30')
   demand(Number.isFinite(at)&&at>0,'Choose a response time.')
   const estimate=hoursValue(input.hours,1000)
   const reply=input.reply?.trim()?description(input.reply,500):''
   p.estimates[id]=estimate
   p.deadlines[id]={at,reply}
  }else if(op==='logTime'){
   demand(client&&member?.id===client.team,'Choose the assigned team.')
   const r=record(),hours=hoursValue(input.hours,24)
   demand(r.date<=view.today&&hours>0&&totalOf(p.time.filter(t=>t.owner===owner&&t.date===r.date),'hours')+hours<=24,'Choose a past or current day and no more than 24 hours total.')
   p.time.unshift({...r,hours,owner})
  }else if(op==='deleteTime'){
   demand(p.time.some(r=>r.id===id))
   p.time=p.time.filter(r=>r.id!==id)
  }else if(op==='incident'){
   demand(client&&member?.id===client.team&&issueTypes.includes(input.type))
   demand(!input.post||client.posts.some(r=>r.id===input.post))
   const prev=id&&p.issues.find(i=>i.id===id&&i.client===brand)
   demand(!id||prev)
   const issue={client:brand,type:input.type,owner,title:description(input.title),post:input.post||null}
   if(prev)Object.assign(prev,issue,{resolved:input.resolution?.trim()?description(input.resolution,300):null})
   else p.issues.unshift({...issue,date:view.today,id:randomUUID()})
  }else if(op==='reportNote'){
   demand(client)
   const links=(input.links||'').split('\n').map(x=>x.trim()).filter(Boolean)
   demand(links.length<=8,'Include up to eight live post links.')
   const result={note:description(input.note,450),links:links.map(cleanSocialURL),updated:Date.now()}
   p.notes[brand]??={}
   p.notes[brand][view.month]=result
  }else return false
 }else if(role==='founder'){
  if(op==='opening')p.opening=paise(input.amount,true)
  else if(op==='expected'){
   demand(view.invoices.some(r=>r.id===id))
   p.expected[id]=dayValue(input.date)
  }else if(op==='planned'||op==='direct'){
   const r={...record(),amount:paise(input.amount)}
   demand(r.amount>0)
   if(op==='direct'){
    demand(client&&r.date<=view.today)
    p.costs.unshift(r)
   }else{
    demand(r.date>=view.today,'Choose today or a future date.')
    p.scheduled.unshift(r)
   }
  }else if(op==='rate'){
   demand(member)
   p.rates[owner]=paise(input.amount)
  }else if(op==='outcome'){
   demand(client&&outcomes.includes(input.outcome))
   const r=record()
   demand(r.date<=view.today&&r.date>=extra.started+'-01','Choose a tracked day up to today.')
   demand(!p.events.some(e=>e.client===brand&&e.date===r.date),'There is already a client outcome on this day.')
   p.events.unshift({...r,outcome:input.outcome})
  }else if(op==='removePlan'){
   demand(['scheduled','events','costs'].includes(input.list)&&p[input.list].some(r=>r.id===id))
   p[input.list]=p[input.list].filter(r=>r.id!==id)
  }else if(op==='checkReady'){
   demand(['access','meta','ads','posting','billing','recovery'].includes(id))
   p.accessChecks[id]=p.accessChecks[id]?null:Date.now()
  }else return false
 }else return false
 return true
}
export function logPlanAction(extra,actor,op,brand){
 const p=planStore(extra)
 p.audit.unshift({at:Date.now(),actor,op,brand})
 p.audit.length=Math.min(200,p.audit.length)
}
