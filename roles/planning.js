'use strict'
let planningTab=0
const planButton=(op,title,id='')=>btn('tool:'+op+':'+id,title,'outline mini')
const brief=(title,subtitle)=>`<div class="plan-label"> <b>${h(title)}</b><small>${h(subtitle)}</small></div>`
const detail=text=>`<p class="plan-detail">${h(text)}</p>`
const inTeam=row=>clients().some(c=>c.id===row.client)
const clientName=row=>find(row.client)?.name||'Archived client'
const removeEntry=(list,id)=>btn('discard:'+list+':'+id,'Remove','outline mini')
const hourInput=(value,max=1000)=>input('hours',value,'number','min="0" step=".25" max="'+max+'"')
const timeInput=at=>new Date(at+19800000).toISOString().slice(0,16)
const available=(est,cap)=>est>cap?tag((est-cap)+' h over','s2'):tag((cap-est)+' h free','s3')
function planStrip(){
 const p=state.plan
 const open=manager?p.issues.filter(x=>!x.resolved).length:0
 const title=manager?p.escalations+' escalations · '+open+' publishing alerts':'30-day forecast · '+money(p.cash.closing)+' projected closing cash'
 return `<div class="plan-strip">${ic(manager?'clock':'money',19)}<span>${title}</span>${btn('toolTab:0',(manager?'Review deadlines':'Cash forecast')+ic('up',14),'outline mini')}${btn('toolTab:'+(manager?2:1),(manager?'Publishing':'Client profitability')+ic('up',14),'outline mini')}</div>`
}
function toolPage(){
 const tabs=manager?['Deadlines','Capacity & time','Publishing','Client reports']:['Cash forecast','Profitability','Retention','Launch checks']
 const views=manager?[deadlinesView,capacityView,issuesView,reportsView]:[cashView,profitView,retentionView,checksView]
 if(state.access){tabs.push('People & access');views.push(peopleView)}
 if(!views[planningTab])planningTab=0
 return `<div class="tool-tabs">${tabs.map((t,i)=>btn('toolTab:'+i,t+(manager&&i===2?' · '+state.plan.issues.filter(r=>inTeam(r)&&!r.resolved).length:''),i===planningTab?'primary':'outline')).join('')}</div><div class="planning">${views[planningTab]()}</div>`
}
function deadlinesView(){
 const all=state.queue.filter(inTeam).sort((a,b)=>Number(b.urgent)-Number(a.urgent)||a.respondBy-b.respondBy)
 const alerts=all.filter(i=>i.escalation)
 const list=state.teams.filter(t=>team==='all'||team===t.id).map(t=>{
  const flagged=alerts.filter(a=>a.lead===t.lead)
  return `<div class="lead-alert"><div class="line">${brief(person(t.lead),t.name+' · Team lead')}${tag(flagged.length+' escalated',flagged.length?'s2':'s3')}</div>${flagged.map(r=>btn('tool:deadline:'+r.key,h(clientName(r))+' · '+h(r.title)+ic('next',13),'alert-link')).join('')||detail('No blocked or overdue work.')}</div>`
 }).join('')
 return block('Team lead notifications',detail('Blocked work, missed response times and overdue tasks appear here automatically. Times are in IST.')+`<div class="lead-alerts">${list}</div>`)+
  block('Response deadlines',grid(['Request','Owner','Respond by','Status','Actions'],all.map(i=>[
   brief(i.title,clientName(i)+' · '+(i.founder?'Founder request':i.post?'Content change':'Task')),h(person(i.owner)),
   brief(when(i.respondBy),i.estimate+' h estimated'),tag(i.escalation||(i.responded?'Responded':'Waiting'),i.escalation?'s2':i.responded?'s3':'s1'),
   `<div class="tools">${planButton('deadline','Set / reply',i.key)}${btn(i.post?'revise:'+i.client+':'+i.post:'task:'+i.id,'Open','outline mini')}</div>`
  ])))
}
function capacityView(){
 const list=state.plan.people.filter(o=>team==='all'||o.team===team)
 const rows=list.map(o=>{
  const n=o.capacity?Math.min(100,100*o.estimated/o.capacity):o.estimated?100:0
  return `<div class="member-load"><div class="line">${brief(o.name,unit(o.team).name+' · '+o.count+' open')}${available(o.estimated,o.capacity)}</div><div class="hours-track"><div style="width:${n}%;background:${o.estimated>o.capacity?'#ed705f':'#7970bc'}"></div></div><div class="line"><span>${o.estimated} / ${o.capacity} h</span>${planButton('capacity','Set hours',o.id)}</div></div>`
 }).join('')
 return block('Next seven days',detail('Open estimates through '+pretty(state.plan.end)+', including overdue work. Edit estimates under Deadlines. Recorded time is used for client cost calculations.')+`<div class="load-grid">${rows}</div>`,btn('assign',ic('assign')+' Assign client','outline mini'))+
 block('Time recorded',grid(['Client','Team member','Work','Date','Hours','Action'],state.plan.time.filter(inTeam).map(r=>[h(clientName(r)),h(person(r.owner)),h(r.title),r.date,r.hours,removeEntry('time',r.id)])),planButton('logTime','Log time'))
}
function deliveryView(){
 if(!state.deliveries)return ''
 const active=clients().flatMap(c=>c.posts.filter(p=>p.state==='approved').map(p=>{
   const row=state.deliveries.find(r=>r.client===c.id&&r.post===p.id&&r.revision===p.revision)
   const queued=row?.status==='Queued',retry=row?.status==='Failed'
   const action=!queued&&!retry&&p.due<=Date.now()?btn('revise:'+c.id+':'+p.id,'Reschedule','outline mini'):
     btn((queued?'holdDelivery':'queueDelivery')+':'+c.id+':'+p.id,queued?'Pause':retry?'Retry demo':'Queue demo','outline mini')
   return [brief(p.title,c.name+' · v'+p.revision),when(p.due),tag(row?.status||'Approved',retry?'s2':'s3'),h(row?.note||'Ready for rehearsal'),action]
 }))
 const recent=state.deliveries.filter(r=>inTeam(r)&&!activePost(r)).slice(0,10)
 function activePost(r){return find(r.client)?.posts.some(p=>p.id===r.post&&p.revision===r.revision&&p.state==='approved')}
 return block('Publishing rehearsal',detail('Queue an approved version to simulate delivery at its scheduled time. Client feedback or a revision stops it. Completed demos move out of the upcoming calendar. Nothing is sent to Meta.')+
   (active.length?grid(['Approved post','Scheduled · IST','Status','Details','Action'],active):empty('No approved posts ready. Send a post to a client from Clients.')))+
   (recent.length?block('Recent rehearsals',grid(['Post','Time · IST','Status','Details'],recent.map(r=>[
     brief(r.title,clientName(r)+' · v'+r.revision),when(r.completed||r.due),tag(r.status,r.status==='Simulated'?'s3':'s2'),h(r.note)
   ]))):'')
}
function issuesView(){
 const issues=state.plan.issues.filter(inTeam).sort((a,b)=>Number(!!a.resolved)-Number(!!b.resolved))
 return deliveryView()+block('Publishing alerts',detail('Manage manual incidents and simulated delivery checks. Open the post to fix an elapsed schedule. The demo does not publish to Meta.')+
 grid(['Issue','Details','Owner','Status','Actions'],issues.map(r=>[
  brief(r.type,clientName(r)+(r.sample?' · Sample':'')),brief(r.title,r.resolved||r.date),h(person(r.owner)),tag(r.resolved?'Resolved':'Open',r.resolved?'s3':'s2'),
  `<div class="tools">${r.auto?'':planButton('incident',r.resolved?'Review':'Manage',r.id)}${r.post?btn('revise:'+r.client+':'+r.post,'Open post','outline mini'):''}</div>`
 ])),planButton('incident','Add alert'))
}
function reportsView(){
 return block('Client summaries',detail('Save SMT’s recommendation and published links for '+monthName(state.month)+'. The client can download the updated PDF in their portal.')+
 grid(['Client','Spend','Leads','Recommendation','Live links','Summary'],clients().map(c=>[
  h(c.name),money(c.spend),number(c.leads),c.report.note?h(c.report.note):tag('Automatic suggestion','s1'),c.report.links.length,planButton('reportNote','Edit summary',c.id)
 ])))
}
function updateProjection(){
 const box=el('#projection')
 if(!box)return
 const o=state.plan.people.find(p=>p.id===el('#owner').value)
 const work=state.queue.filter(i=>i.client===openClient&&i.due<=state.plan.end)
 const base=o.estimated-sum(work.filter(i=>i.owner===o.id),'estimate'),added=sum(work,'estimate')
 box.innerHTML=`<b>Next seven days · ${h(o.name)}</b><p>${base} h other work + ${added} h for ${h(find(openClient).name)}. Projected total ${base+added} of ${o.capacity} h.</p>${available(base+added,o.capacity)}`
}
function markedMedia(post,msg){
 const m=msg.mark
 if(!m)return ''
 const v=[...(post.versions||[]),post].find(v=>v.revision===msg.revision)
 if(!v)return ''
 if(m.time!=null)return `<details class="pin-view"><summary>Reel at ${m.time.toFixed(1)}s · v${v.revision}</summary><video preload="metadata" playsinline controls src="${previewPath}${h(v.art)}.webm#t=${m.time}"></video></details>`
 return `<details class="pin-view"><summary>View image pin · v${v.revision}</summary><div><img alt="Annotated creative" src="${previewPath}${h(v.art)}.png"><i style="left:${m.x*100}%;top:${m.y*100}%"></i></div></details>`
}

function cashView(){
 const c=state.plan.cash,balances=c.days.map(r=>r.balance)
 const low=Math.min(0,...balances),high=Math.max(0,...balances),range=high-low||1
 const zero=-low/range*100
 const chart=c.days.map(r=>`<div class="forecast-day" title="${r.date} · ${money(r.balance)}"><i style="height:${Math.max(.75,Math.abs(r.balance)/range*100)}%;${r.balance<0?'top:'+(100-zero)+'%;background:#e77869':'bottom:'+zero+'%'}"></i></div>`).join('')
 const lowest=c.days.reduce((lo,r)=>r.balance<lo.balance?r:lo)
 return block('30-day cash forecast',`<div class="summary">${stat('Opening cash',money(c.opening),pretty(state.today))}${stat('Expected payments',money(c.expected),'Unpaid balances')}${stat('Planned expenses',money(c.outflow),'Next 30 days')}${stat('Projected closing cash',money(c.closing),pretty(c.end))}</div>
 <div class="forecast" style="--axis:${100-zero}%" aria-hidden="true">${chart}</div><div class="line forecast-label"><span>${pretty(state.today)}</span><b>Lowest balance ${money(lowest.balance)} on ${pretty(lowest.date)}</b><span>${pretty(c.end)}</span></div>
 <details class="plan-days"><summary>Daily cash movements</summary>${grid(['Date','Payments','Expenses','Balance'],c.days.map(r=>[r.date,money(r.incoming),money(r.outgoing),money(r.balance)]))}</details>`+
 detail('Update opening cash as of today. Each invoice uses its due date until you set an expected payment date. Past dates are excluded until rescheduled.'),planButton('opening','Set opening cash'))+
 block('Unpaid invoices',grid(['Client / invoice','Balance','Due','Expected','Forecast','Action'],c.rows.map(i=>[brief(i.name,i.title),money(i.balance),i.due,i.expected,i.expected<state.today?tag('Date needed','s2'):i.expected>c.end?tag('Later'):tag('Included','s3'),planButton('expected','Set date',i.id)])))+
 block('Planned expenses',detail('These estimates stay separate from paid expenses in Finances.')+grid(['Description','Date','Amount','Action'],c.scheduled.map(r=>[h(r.title),r.date,money(r.amount),removeEntry('scheduled',r.id)])),planButton('planned','Plan expense'))
}
function profitView(){
 const p=state.plan
 return block('Client profitability',detail(monthName(state.month)+' · Fees collected less direct delivery costs and recorded hours at the current hourly rate. Excludes client ad spend and unallocated overhead. Log time under Manager → Planning.')+
 grid(['Client','Fees collected','Direct costs','Time','Staff cost','Contribution','Margin'],p.profits.map(r=>[
  h(find(r.id).name),money(r.fees),money(r.direct),r.hours+' h',money(r.labour),tag(money(r.profit),r.profit<0?'s2':'s3'),r.fees?(r.profit/r.fees*100).toFixed(1)+'%':'—'
 ])),planButton('direct','Add direct cost'))+
 block('Delivery costs',detail('Allocate direct costs here once. These entries do not change the company expense ledger.')+grid(['Client','Description','Date','Amount','Action'],p.costs.map(r=>[h(clientName(r)),h(r.title),r.date,money(r.amount),removeEntry('costs',r.id)])))+
 block('Staff rates',grid(['Team member','Hourly cost','Source','Action'],p.rates.map(o=>[h(o.name),money(o.rate),o.custom?'Founder entry':'Sample rate',planButton('rate','Edit rate',o.id)])))+
 block('Time entries',grid(['Client','Staff','Date','Description','Hours'],p.time.map(r=>[h(clientName(r)),h(person(r.owner)),r.date,h(r.title),r.hours])))
}
function retentionView(){
 const p=state.plan
 const history=p.trends.filter(r=>r.tracked).map((r,i,list)=>[monthName(r.month),r.Renewed,r.Lost,r.Reactivated,r.brands,r.visits,i?((r.visits>list[i-1].visits?'+':'')+(r.visits-list[i-1].visits)):'—']).reverse()
 return block('Retention and portal use',detail('Up to six tracked months. Outcomes count recorded events. A brand counts as active after a client sign-in. The current month is partial.')+grid(['Period','Renewed','Lost','Reactivated','Active brands','Sign-ins','Change in sign-ins'],history),planButton('outcome','Record outcome'))+
 block('Client follow-ups',grid(['Client','Renewal in 30 days','Last outcome','Portal visits this month','Team lead','Action'],state.clients.map(c=>{
  const latest=p.events.filter(e=>e.client===c.id).sort((a,b)=>b.date.localeCompare(a.date))[0]
  const dates=state.milestones.filter(e=>e.client===c.id&&e.kind==='Renewal').map(r=>pretty(r.due))
  return [h(c.name),dates.join(', ')||'—',latest?brief(latest.outcome,latest.date):'—',c.visits,h(person(unit(c.team).lead)),btn('followClient:'+c.id,'Set follow-up','outline mini')]
 })))+
 block('Manager follow-ups',grid(['Client','Manager','Target','Status','Action'],state.requests.filter(r=>r.retention).map(r=>[h(clientName(r)),h(person(r.owner)),r.due,tag(r.stage,'s'+stages.indexOf(r.stage)),btn('requestInfo:'+r.id,'View reply','outline mini')])))+
 block('Account history',grid(['Client','Date','Outcome','Notes','Action'],p.events.map(r=>[h(clientName(r)),r.date,h(r.outcome),h(r.title),removeEntry('events',r.id)])))
}
function checksView(){
 const rows=[
 ['access','Individual access','Verify client identity, staff MFA, brand isolation and revocation.'],
 ['meta','Meta permissions','Approve the app and verify each brand’s Page, Instagram profile and ad account.'],
 ['ads','Reporting accuracy','Compare spend, delivery and timestamps with Ads Manager. Confirm prepaid balances separately.'],
 ['posting','Publishing','Verify private media, approval locks, scheduling, duplicate prevention and retry behaviour.'],
 ['billing','Finance sign-off','Check invoice templates, corrections, part payments, receipts and exports.'],
 ['recovery','Data recovery','Test backup restoration, retention, access logs and incident response.']]
 const checks=state.plan.checks
 const activity=state.deliveries||[]
 const overview=state.deliveries?block('Pilot activity',detail('Private review only. Account checks are manual and deliveries are simulated.')+
  grid(['Client','Meta permissions','Ad data','Queued','Failed','Simulated'],clients().map(c=>{
   const count=s=>activity.filter(r=>r.client===c.id&&r.status===s).length
   return [h(c.name),tag(c.reporting.status,c.reporting.status==='Expired'?'s2':c.reporting.status==='Manually checked'?'s3':'s1'),h(reportOrigin(c.reporting)),count('Queued'),count('Failed'),count('Simulated')]
  }))):''
 return overview+block('Pilot checklist',detail('Track manual reviews for one brand and one billing cycle. Checking an item does not enable a service or validate a connection.')+grid(['Area','What to confirm','Last review','Action'],rows.map(([id,title,note])=>[h(title),h(note),checks[id]?when(checks[id]):tag('Pending','s1'),btn('checkReady:'+id,checks[id]?'Reopen':'Mark reviewed','outline mini')])))+
 block('Recent changes',detail('Latest 40 actions in this review workspace.')+grid(['Time · IST','Changed by','Action','Client'],state.plan.audit.map(r=>[when(r.at),h(r.actor),h(r.op.replace(/[A-Z]/g,l=>' '+l.toLowerCase())),h(find(r.brand)?.name||'—')])))
}
function followClient(id){
 openForm('request',id)
 modal.querySelector('form').insertAdjacentHTML('beforeend','<input type="hidden" name="retention" value="yes">')
 modal.querySelector('textarea').value='Follow up with '+find(id).name+' about renewal and portal use. Please report the next step.'
 modal.querySelector('h2').textContent='Retention follow-up'
}


function toolForm(op,id){
 const plan=state.plan
 currentVersion=state.revision??state.version
 currentItem=id||'';openClient=''
 let title='',fields='',note=''
 const row=op==='incident'?plan.issues.find(r=>r.id===id):op==='deadline'?state.queue.find(r=>r.key===id):op==='expected'?plan.cash.rows.find(r=>r.id===id):null
 const c=find(row?.client)||find(id)||clients()[0]||state.clients[0]
 const pickClient=()=>clientOptions(c)
 const desc=(label,value='')=>field(label,input('title',value,'text','maxlength="120"'),true)
 const dateField=(label,value=state.today,attrs='')=>field(label,input('date',value,'date',attrs))
 const chooseOwner=()=>field('Owner',select('owner',ownerOptions(c.team),row?.owner||c.person))
 const hidden=(key,value)=>`<input type="hidden" name="${key}" value="${h(value)}">`
 const optional=(name,value,max)=>`<textarea name="${name}" maxlength="${max}">${h(value)}</textarea>`
 if(op==='capacity'){
  const o=plan.people.find(x=>x.id===id)
  title='Available hours'
  fields=hidden('owner',id)+field(h(o.name)+' · Next seven days',hourInput(o.capacity,168),true)
  note='Enter hours available for client work after leave and other commitments.'
 }else if(op==='deadline'){
  title='Response deadline';openClient=c.id
  fields=`<div class="message full"><b>${h(row.title)}</b><p>${h(c.name)} · ${h(person(row.owner))} · Lead ${h(person(row.lead))}</p></div>`+
   field('Respond by · IST',input('respondBy',timeInput(row.respondBy),'datetime-local'),true)+
   field('Estimated hours',hourInput(row.estimate),true)+field('Internal response (optional)',optional('reply',row.responded,500),true)
  note='A response clears the response timer. Blocked or overdue work stays escalated until the task is updated.'
 }else if(op==='logTime'){
  title='Log delivery time'
  fields=pickClient()+chooseOwner()+field('Hours',hourInput(1,24))+dateField('Work date',state.today,'max="'+state.today+'"')+desc('Work completed')
  note='Use quarter hours. The founder sees this entry in client profitability.'
 }else if(op==='incident'){
  title=row?'Manage alert':'New publishing alert'
  const types=['Failed post','Missing asset','Expired connection']
  if(row)openClient=c.id
  fields=(row?`<b class="full">${h(c.name)}</b>`:pickClient())+chooseOwner()+field('Issue',select('type',types.map(x=>[x,x]),row?.type))+
   field('Related post',select('post',requestOptions(c),row?.post),true)+desc('Details',row?.title)+
   (row?field('Resolution (leave empty to keep open)',optional('resolution',row.resolved,300),true):'')
  note='This tracks an incident in the review app. No publishing request is sent.'
 }else if(op==='reportNote'){
  title='Monthly summary';openClient=c.id
  fields=`<b class="full">${h(c.name)} · ${monthName(state.month)}</b>`+
   field('SMT recommendation',longText('note',c.report.note,450),true)+
   field('Live posts (optional)',optional('links',c.report.links.join('\n'),3000),true)
  note='Add up to eight HTTPS Instagram or Facebook post links, one per line. Changes are visible in the portal and PDF.'
 }else if(op==='opening'){
  title='Opening cash'
  fields=field('Available today (₹)',input('amount',plan.cash.opening/100,'number','step=".01"'),true)
 }else if(op==='expected'){
  title='Expected payment'
  openClient=row.client
  fields=`<b class="full">${h(row.name)} · ${money(row.balance)}</b>`+dateField('Expected date',row.expected,'min="'+state.today+'"')
  note='This changes only the forecast. The invoice due date stays the same.'
 }else if(op==='direct'||op==='planned'){
  const direct=op==='direct'
  title=direct?'Add direct cost':'Plan expense'
  fields=(direct?pickClient():'')+desc('Description')+dateField(direct?'Paid on':'Planned date',state.today,(direct?'max':'min')+'="'+state.today+'"')+field('Amount (₹)',amount('amount'))
  note=direct?'Exclude client ad spend and staff time already recorded.':'This appears in the cash forecast when the date falls within the next 30 days.'
 }else if(op==='rate'){
  const o=plan.rates.find(r=>r.id===id)
  title='Staff cost'
  fields=hidden('owner',id)+field(h(o.name)+' · Hourly cost (₹)',input('amount',o.rate/100,'number','step=".01" min="0"'),true)
  note='This rate applies to all hours for the current profitability calculation.'
 }else if(op==='outcome'){
  title='Account outcome'
  fields=pickClient()+field('Outcome',select('outcome',['Renewed','Lost','Reactivated'].map(x=>[x,x])))+
   dateField('Date',state.today,'min="'+plan.trends.find(r=>r.tracked).month+'-01" max="'+state.today+'"')+desc('Notes')
  note='One entry per brand per day. This records history only. Portal access and client records stay unchanged.'
 }else return
 modal.innerHTML=`<div class="line"><h2 id="title">${title}</h2>${btn('close',ic('close',20),'arrow','Close')}</div><form data-kind="${op}"><div class="fields">${fields}</div><p class="note">${note}</p><div role="alert" class="error"></div><div class="tools">${btn('close','Cancel','outline')}<button type="submit" class="primary">Save</button></div></form>`
 modal.showModal()
}
