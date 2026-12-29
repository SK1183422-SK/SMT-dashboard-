'use strict'
// The two role views share navigation and existing editor / request dialogs.
let dateMode='All'
const feeBuckets=[['late','Overdue'],['soon','Within 7 days'],['later','Later']]
const queueModes=[['All','All open work'],['urgent','Late or blocked'],['today','Due today'],['week','Next 7 days'],['feedback','Client changes'],['founder','Founder requests']]
function queueFor(mode){
 return state.queue.filter(t=>{
   if(team!=='all'&&find(t.client).team!==team)return false
   if(mode.startsWith('owner-'))return t.owner===mode.slice(6)
   if(mode==='urgent')return t.urgent
   if(mode==='today')return t.due===state.today
   if(mode==='week')return t.due>state.today&&Date.parse(t.due)-Date.parse(state.today)<=7*86400000
   if(mode==='feedback')return !!t.post
   if(mode==='founder')return t.founder
   return true
 })
}
const feesIn=key=>state.invoices.filter(i=>i.bucket===key)
const datesInView=()=>state.milestones.filter(e=>team==='all'||find(e.client).team===team)
function signals(){
 const items=manager?[
   ['urgent','clock','Late or blocked',queueFor('urgent').length],
   ['today','cal','Due today',queueFor('today').length],
   ['feedback','edit','Client changes',queueFor('feedback').length],
   ['budgets','ads','Budget alerts',clients().filter(c=>c.pace.issues.length).length]
 ]:[
   ['late','bill','Overdue fees',money(sum(feesIn('late'),'balance'))],
   ['soon','money','Due in 0–7 days',money(sum(feesIn('soon'),'balance'))],
   ['watch','people','Clients to review',state.watchlist.length],
   ['renewals','cal','Renewals in 30 days',datesInView().filter(e=>e.kind==='Renewal').length]
 ]
 return `<div class="signals ${page===0?'compact':''}">${items.map(([k,icon,label,value])=>btn('signal:'+k,
  `<span class="signal-icon">${ic(icon,20)}</span><span><small>${label}</small><b>${value}</b></span>${ic('up',15)}`,
  'signal'+(page===5&&(filter===k||dateMode===k)?' active':''))).join('')}</div>`
}
function jumpToSignal(key){
 if(page!==5)go(5,'all',key)
 else{
   if(key==='renewals')dateMode=key
   else filter=key
   render(false)
 }
 const part=manager?(key==='budgets'?'budgets':'queue'):key==='watch'?'watch':key==='renewals'?'dates':'invoices'
 const item=el('.focus-'+part)
 item.tabIndex=-1
 item.focus({preventScroll:true})
 item.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function changeFocus(id,value){
 if(id==='date-filter')dateMode=value
 else filter=value
 render(false)
 el('#'+id)?.focus({preventScroll:true})
}
function planFollowUp(kind,index){
 let id,topic,due
 if(kind==='date'){
   const e=state.milestones[index]
   id=e.client
   topic=(e.kind==='Renewal'?'Discuss renewal for ':'Confirm delivery of ')+e.title+' by '+pretty(e.due)
   due=e.due
 }else if(kind==='invoice'){
   const i=state.invoices[index]
   id=i.client
   topic='Follow up on '+i.project+' · '+i.title+' ('+money(i.balance)+' outstanding, due '+pretty(i.due)+') and confirm the payment date.'
 }else{
   const w=state.watchlist[index]
   id=w.client
   topic='Please review '+w.issues.join(', ').toLowerCase()+' for '+find(id).name+' and share a plan with the next update date.'
 }
 openForm(manager?'task':'request',id)
 el(manager?'#form input[name=title]':'#form textarea[name=message]').value=topic.slice(0,manager?120:800)
 if(due)el('#form input[name=due]').value=due
}
function datesCard(){
 const selected=dateMode
 const events=datesInView().filter(e=>selected==='All'||e.kind==='Renewal')
 return block('Key dates',events.map(e=>{
   const c=find(e.client),verb=manager?'Create task':'Raise request'
   return `<div class="date-item focus-row">
    <div class="stamp ${e.kind==='Renewal'?'renew':''}"><span>${pretty(e.due,{month:'short'})}</span><b>${e.due.slice(-2)}</b></div>
    <div><b>${h(c.name)}</b><small>${e.kind} · ${h(e.title)}</small>
    ${btn('plan:date:'+state.milestones.indexOf(e),verb+' '+ic('up',13),'link',verb+' for '+c.name+' '+e.kind.toLowerCase())}</div></div>`
 }).join('')||empty('No matching dates in the next 30 days.'),
 select('date-filter',[['All','Next 30 days'],['renewals','Renewals']],selected),'focus-dates')
}
function owners(){
 return state.teams.filter(g=>team==='all'||team===g.id).flatMap(g=>g.people.map(p=>({...p,team:g.id})))
}
function workload(){
 const list=owners().map(p=>({...p,items:queueFor('owner-'+p.id)})).sort((a,b)=>b.items.length-a.items.length)
 const peak=Math.max(1,...list.map(p=>p.items.length))
 return block('Work by owner',list.map(p=>{
   const urgent=p.items.filter(t=>t.urgent).length
   return btn('owner:'+p.id,`${avatar(p.name,p.team)}<span><span class="line"><b>${h(p.name)}</b>${urgent?'<small>'+urgent+' urgent</small>':''}</span>
   <span class="track"><i class="${p.team}" style="width:${100*p.items.length/peak}%"></i></span></span>
   <b>${p.items.length}</b>${ic('next',14)}`,'workload focus-row'+(filter==='owner-'+p.id?' picked':''),'Open work for '+p.name+', '+p.items.length+' items')
 }).join('')+'<p class="note">Select a teammate to see their tasks and client changes. Urgent work is late or blocked.</p>',tag(queueFor('All').length+' open'),'focus-load')
}
function actionQueue(){
 const mode=filter==='budgets'?'All':filter,items=queueFor(mode)
 const options=[...queueModes,...owners().map(p=>['owner-'+p.id,p.name])]
 const rows=items.map(t=>{
   const c=find(t.client),late=t.due<state.today
   const status=t.post?'Changes':t.stage
   const due=t.due===state.today?'Today':(late?'Late · ':'')+pretty(t.due)
   return btn(t.post?'revise:'+t.client+':'+t.post:'task:'+t.id,
    `<span class="identity">${avatar(c.name,c.id)}<span><b>${h(t.title)}</b><small>${h(c.name)} · ${h(person(t.owner))}</small></span></span>
    ${tag(status,t.post?'s2':'s'+stages.indexOf(status))}
    <span class="due ${late?'late':''}">${due}</span>${ic('next',15)}`,'queue-item focus-row')
 }).join('')
 return block('Action queue <span class="count">'+items.length+'</span>',rows||empty('No open work matches this filter.'),select('queue-filter',options,mode),'focus-queue')
}
function budgetsCard(){
 const rows=clients().sort((a,b)=>b.pace.issues.length-a.pace.issues.length)
 const elapsed=rows[0]?.pace.elapsed
 return block('Ad budget pacing',rows.map(c=>{
   const {used,issues}=c.pace
   const pct=used===null?'—':Math.round(used*100)+'%'
   return btn('budget:'+c.id,`<span><b>${h(c.name)}</b><small>${money(c.spend)} of ${money(c.budget.agreed)}</small>
   <small>Prepaid · ${c.budget.prepaid==null?'Unverified':money(c.budget.prepaid)}</small></span>
   <span class="pace"><b>${pct}</b><span class="track"><i class="${c.team}" style="width:${Math.min(100,(used||0)*100)}%"></i><em style="left:${100*elapsed}%"></em></span></span>
   <span class="flags">${issues.map(s=>tag(s,'s2')).join('')||tag('On pace','s3')}</span>${ic('edit',15)}`,'pace-row focus-row')
 }).join('')+(rows.length?`<p class="note">The marker shows how far we are through the month (${Math.round(100*elapsed)}%). We flag spending 15 percentage points above or below that pace and verified prepaid funds at 10% of budget or less.</p>`:empty('No clients on this team.')),
 btn('nav:3','Campaigns '+ic('up',14),'link'),'focus-budgets')
}
function prioritiesPage(){
 return signals()+`<div class="focus-grid"><div>${actionQueue()}${budgetsCard()}</div><div>${workload()}${datesCard()}</div></div>`
}

function watchCard(){
 const rows=state.watchlist.map(({client,issues},i)=>{
   const c=find(client)
   const requests=state.requests.filter(r=>r.client===client&&r.stage!=='Done')
   return `<div class="watch-row focus-row">
    <div class="identity">${avatar(c.name,c.id)}<div><b>${h(c.name)}</b><small>${h(person(unit(c.team).lead))}</small></div></div>
    <div class="flags">${issues.map(issue=>tag(issue,issue.startsWith('No ')?'':issue==='Changes requested'?'s1':'s2')).join('')}</div>
    <div class="follow">${btn('plan:watch:'+i,ic('plus',14)+' Raise request','outline mini','Raise request for '+c.name)}
    ${requests.map(r=>btn('requestInfo:'+r.id,h(r.stage)+' · '+pretty(r.due)+' '+ic('next',12),'link','Check request for '+c.name+' due '+r.due)).join('')}</div></div>`
 }).join('')
 return block('Client watchlist',rows||empty('No clients have current flags.'),btn('nav:4','All clients '+ic('up',14),'link'),'focus-watch')
}
function invoicesCard(){
 const selected=feeBuckets.some(([id])=>id===filter)?filter:'All'
 const list=selected==='All'?state.invoices:feesIn(selected)
 const totals=feeBuckets.map(([k,name])=>({key:k,name,value:sum(feesIn(k),'balance')}))
 const chart=`<div class="costbar">${totals.map(({value},i)=>`<span style="width:${100*value/(state.outstanding||1)}%;background:${colors[i]}"></span>`).join('')}</div>
 <div class="invoice-totals">${totals.map(({key,name,value},i)=>btn('signal:'+(selected===key?'All':key),
 `<small><i class="dot" style="background:${colors[i]}"></i>${name}</small><b>${money(value)}</b>`,selected===key?'chosen':'')).join('')}</div>`
 const rows=list.map(i=>{
   const age=i.days<0?`${-i.days} day${i.days===-1?'':'s'} late`:i.days===0?'Due today':'Due '+pretty(i.due)
   return `<div class="invoice-row focus-row"><div><b>${h(i.name)}</b><small>${h(i.project)} · ${h(i.title)}</small></div>
   <div><b>${money(i.balance)}</b><small class="${i.days<0?'late':''}">${age}</small></div>
   ${find(i.client)?btn('plan:invoice:'+state.invoices.indexOf(i),'Follow up '+ic('up',14),'link','Follow up with manager for '+i.name+' '+i.title):tag('Archived')}</div>`
 }).join('')
 return block('Unpaid fees · '+money(state.outstanding),chart+(rows||empty('No unpaid invoices in this period.'))+
 '<p class="note">Each balance excludes payments already received. Due dates show when fees are owed. Actual collections appear in Finances.</p>',
 select('age-filter',[['All','All due dates'],...feeBuckets],selected),'focus-invoices')
}
function feeMix(){
 const totals=new Map()
 for(const p of state.payments.filter(p=>p.date.startsWith(state.month))){
   const id=p.clientId||p.client
   if(!totals.has(id))totals.set(id,{name:p.client,amount:0})
   totals.get(id).amount+=p.amount
 }
 return [...totals.values()].sort((a,b)=>b.amount-a.amount).map(t=>({...t,percent:Math.round(100*t.amount/(state.income||1))}))
}
function mixCard(){
 const mix=feeMix()
 const rows=mix.map((p,i)=>`<div class="mix-row"><div class="line"><b><i class="dot" style="background:${colors[i%colors.length]}"></i>${h(p.name)}</b><b>${p.percent}%</b></div>
 <small>${money(p.amount)}</small></div>`).join('')
 return block('Fees by client',mix.length?`<strong>${money(state.income)}</strong><small>Collected in ${monthName(state.month)}</small>
 <div class="costbar">${mix.map((p,i)=>`<span style="width:${100*p.amount/state.income}%;background:${colors[i%colors.length]}"></span>`).join('')}</div>
 ${rows}`:empty('No fees collected this month.'),btn('nav:1',ic('up',18),'arrow','Open finances'),'focus-mix')
}
function outlookPage(){
 return signals()+`<div class="focus-grid"><div>${watchCard()}${invoicesCard()}</div><div>${mixCard()}${datesCard()}</div></div>`
}
function outlookRows(){
 return [['SMT outlook',state.today],['Client','Manager','Review reasons'],
 ...state.watchlist.map(w=>[find(w.client).name,person(unit(find(w.client).team).lead),w.issues.join(', ')]),[],
 ['Client','Project','Invoice','Due','Balance INR','Days overdue'],...state.invoices.map(i=>[i.name,i.project,i.title,i.due,i.balance/100,Math.max(0,-i.days)]),[],
 ['Client','Fees received INR in '+state.month,'Share (%)'],...feeMix().map(p=>[p.name,p.amount/100,p.percent]),[],
 ['Client','Project','Milestone','Date'],...state.milestones.map(m=>[find(m.client).name,m.title,m.kind,m.due])]
}
