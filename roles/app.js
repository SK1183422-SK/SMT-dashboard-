'use strict'
const role=document.documentElement.dataset.role, manager=role==='manager'
const showcaseMode=document.documentElement.dataset.showcase
const publicView=showcaseMode==='view'
const previewPath=showcaseMode?'/demo/preview/':'/preview/'
const editPublicLink=()=>`<a href="/demo/edit/${role}/">Edit public demo ${ic('up',14)}</a>`
const pages=manager?['Overview','Workboard','Clients','Meta ads','Billing','Priorities','Planning','Performance']:['Overview','Finances','Managers','Portal usage','Clients','Outlook','Insights']
const routes=pages.map(name=>name.toLowerCase().replaceAll(' ','-'))
const currentRoute=()=>Math.max(0,routes.indexOf(location.hash.slice(1)))
const stages=['To do','In progress','Blocked','Done']
const el=q=>document.querySelector(q), modal=el('#form')
const escapeText=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const h=escapeText, number=x=>x.toLocaleString('en-IN'),money=x=>x<0?'−₹'+number(-x/100):'₹'+number(x/100)
const sum=(rows,key)=>rows.reduce((a,b)=>a+b[key],0)
const pretty=(iso,options={day:'numeric',month:'short'})=>new Date(iso+'T12:00:00+05:30').toLocaleDateString('en-IN',{...options,timeZone:'Asia/Kolkata'})
const monthName=m=>pretty(m+'-01',{month:'long',year:'numeric'})
const paths={
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 board:'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M9 4v16m6-16v16',
 people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M22 21v-2a4 4 0 0 0-3-3.86M16 3.14a4 4 0 0 1 0 7.75',
 ads:'M4 20V9m5 11V4m6 16v-6m5 6V7',
 bill:'M5 3l3 1.5L12 3l4 1.5L19 3v18l-3-1.5L12 21l-4-1.5L5 21zM9 9h6m-6 4h6',
 up:'M5 19 19 5M6 5h13v13',down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',
 plus:'M5 12h14M12 5v14',close:'M5 5l14 14M19 5 5 19',
 assign:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 9h6m-3-3v6',
 cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18',
 check:'m4 12 5 5L20 6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 money:'M3 8v11q0 2 2 2h16V7H5a2 2 0 0 1 0-4h13v4M21 12h-6v4h6',
 clock:'M12 7v5l3 2M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
 edit:'m4 15 12-12 5 5-12 12-6 1zM14 5l5 5',
 eye:'M2 12Q12-4 22 12Q12 28 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
 brand:'M12 2v20M2 12h20M5 5l14 14M19 5 5 19'
}
function ic(k,size=17){return `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`}
function btn(action,html,cls='plain',label=''){
 if(publicView){
   const [op,id]=action.split(':')
   if(op==='revise')action=action.replace('revise:','inspect:')
   if(['plan','assign','request','paid','correctInvoice','create','invoice','followClient','discard','checkReady','remove'].includes(op)||
     (['task','ad','expense'].includes(op)&&!id)||
     (op==='tool'&&['logTime','direct','outcome','planned'].includes(id)))return ''
   if(op==='toggle')return `<span class="${cls}">${html}</span>`
 }
 return `<button type="button" class="${cls}" data-cmd="${h(action)}" ${label?'aria-label="'+h(label)+'"':''}>${html}</button>`
}
const empty=s=>`<p class="empty">${h(s)}</p>`
const initials=s=>s.split(' ').filter(n=>n!=='&').map(x=>x[0]).slice(0,2).join('')
const avatar=(name,key)=>`<span class="avatar ${h(key)}">${h(initials(name))}</span>`
const block=(heading,body,tools='',cls='')=>`<section class="card ${cls}"><div class="line head"><h2>${heading}</h2>${tools}</div>${body}</section>`
const tag=(text,kind='')=>`<span class="tag ${kind}">${h(text)}</span>`
const stat=(name,value,sub='')=>`<div class="stat"><span>${name}</span><b>${value}</b>${sub?' <small>'+sub+'</small>':''}</div>`
const opts=(list,sel)=>list.map(([k,label])=>`<option value="${h(k)}" ${k===sel?'selected':''}>${h(label)}</option>`).join('')
const select=(name,list,sel)=>`<select id="${name}" name="${name}" aria-label="${name.replaceAll('-',' ')}">${opts(list,sel)}</select>`
const monthSelect=()=>select('period',state.history.slice().reverse().map(x=>[x.month,monthName(x.month)]),period)
let state,page=currentRoute(),team='all',period='',pending=false,timer,filter='All',currentVersion,openClient='',currentItem=''
const clients=()=>state.clients.filter(c=>team==='all'||c.team===team)
const find=id=>state.clients.find(c=>c.id===id)
const unit=id=>state.teams.find(t=>t.id===id)
const person=id=>state.teams.flatMap(t=>t.people).find(s=>s.id===id)?.name||'SMT'
const tasks=()=>state.tasks.filter(t=>team==='all'||t.team===team)
const teamSelect=()=>select('team-filter',[['all','All teams'],...state.teams.map(t=>[t.id,t.name])],team)
const balance=b=>b.amount-sum(b.receipts,'amount')
const changes=()=>clients().flatMap(c=>c.posts.filter(p=>p.state==='changes').map(p=>({...p,client:c.id})))
const showToast=message=>{clearTimeout(timer);el('#toast').textContent=message;timer=setTimeout(()=>el('#toast').textContent='',3800)}
function mast(){
 const titles=manager?['overview','board','people','ads','bill','clock','cal','ads']:['overview','money','people','eye','board','ads','cal']
 const items=pages.map((s,i)=>btn('nav:'+i,ic(titles[i])+s,i===page?'selected':'')).join('')
 const {links}=state
 return `<header><div class="wrap line">
   <div class="logo"><img src="/media/smt.svg" alt="SetMyTrend"><span>${manager?'Manager':'Founder'}</span></div>
   <nav>${items}</nav><div class="profile"><span class="demo">DEMO</span>
   <button id="switch" type="button" data-cmd="switch" aria-expanded="false" aria-label="Switch demo dashboard">${avatar(manager?'Nina Roy':'Aarav Mehta',role)}${ic('down',15)}</button>
   <div id="menu" hidden><b>Demo dashboards</b>
   ${['client','manager','founder','office'].map((r,i)=>`<a href="${links[r]}" ${r===role?'aria-current="page"':'target="_blank" rel="noreferrer"'}>${['Client sign-in','Manager','Founder','Duplicate SMT office'][i]} ${ic(r===role?'check':'up',14)}</a>`).join('')}</div>
   </div></div></header>`
}
function heading(){
 const clientPage=pages[page]==='Clients'
 const title=page===0?(manager?'Team overview':'Company overview'):pages[page]==='Managers'?'Manager reports':pages[page]
 let tools=''
 if(page===7){
   tools=teamSelect()
 }else if(page===6){
   tools=manager?teamSelect()+btn('tool:logTime',ic('clock')+' Log time','primary'):btn('request',ic('plus')+' Raise request','primary')
 }else if(page===5){
   tools=manager?teamSelect()+btn('task',ic('plus')+' New task','primary'):btn('export',ic('download')+' Export CSV','outline')+btn('request',ic('plus')+' Raise request','primary')
 }else if(clientPage){
   tools=teamSelect()+(manager?btn('assign',ic('assign')+' Assign client','primary'):btn('request',ic('plus')+' Raise request','primary'))
 }else if(manager){
   tools=page===0?btn('assign',ic('assign')+' Assign client','outline')+btn('task',ic('plus')+' New task','primary'):
     teamSelect()+[null,btn('task',ic('plus')+' New task','primary'),null,btn('export',ic('download')+' Export CSV','primary'),btn('invoice',ic('plus')+' Send invoice','primary')][page]
 }else{
   tools=(page===1?monthSelect():'')+btn('export',ic('download')+' Export report','outline')+(page<2?btn('expense',ic('plus')+' Add expense','primary'):'')
 }
 return `<div class="line pagehead"><div><div class="eyebrow">${ic('brand')}${manager||clientPage?pretty(state.today,{weekday:'long',day:'numeric',month:'long'}):page===1?monthName(period):monthName(state.month)}</div><h1>${title}<span>.</span></h1></div><div class="tools">${tools}</div></div>`
}
function teamArt(id){
 const marketing=id==='marketing'
 // A folded ribbon and a stack of rotating rounded squares, drawn as linework.
 const rings=Array.from({length:45},(_,i)=>{
   const p=i/44,a=p*Math.PI,x=marketing?96+175*p:155+98*p,y=marketing?96+31*Math.cos(a*1.14):112-36*p
   const turn=marketing?-38+100*p:23+69*p
   const shape=marketing?`<ellipse rx="${32+26*Math.sin(a)}" ry="${97-28*Math.sin(a*1.7)}"/>`:`<rect x="-75" y="-75" width="150" height="150" rx="${13+p*12}"/>`
   return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})">${shape}</g>`
 }).join('')
 return `<svg class="sculpt" aria-hidden="true" viewBox="0 0 360 210" stroke="currentColor" stroke-width="1.15" fill="none">${rings}</svg>`
}
function teamCard(t){
 const list=state.clients.filter(c=>c.team===t.id),work=state.tasks.filter(p=>p.team===t.id),open=work.filter(p=>p.stage!=='Done')
 return `<button class="team ${t.id}" data-cmd="team:${t.id}" aria-label="View ${t.name} workboard">${teamArt(t.id)}
 <div class="teamname"><div class="tiny">${t.name==='Marketing'?'01':'02'} / Team</div><h2>${t.name}</h2><div class="lead">${avatar(person(t.lead),t.id)}${h(person(t.lead))}</div></div>
 <span class="teamopen">${ic('up',18)}</span>
 <div class="teamstats">${stat('Clients',list.length)}${stat('Open tasks',open.length)}${stat('Meta spend',money(sum(list,'spend')))}${stat('Impressions',number(sum(list,'impressions')))}</div></button>`
}
function taskLine(t,board=false){
 const c=find(t.client),done=t.stage==='Done',late=t.overdue
 const due=t.due===state.today?'Today':pretty(t.due)
 const mark=btn(t.post?'revise:'+c.id+':'+t.post:'toggle:'+t.id,t.post?ic('edit',14):done?ic('check',14):'','box '+(done?'done':''),t.post?'Handle request':(done?'Reopen ':'Complete ')+t.title)
 return `<div class="task ${board?'kanban':''}">${mark}${btn(t.post?'revise:'+c.id+':'+t.post:'task:'+t.id,`<span class="detail"><b>${h(t.title)}</b><small><i class="dot ${t.team}"></i>${h(c.name)}</small></span>
 ${board?'':tag(t.stage,'s'+stages.indexOf(t.stage))}
 <span class="due ${late?'late':''}">${ic('cal',14)}${late?'Late · ':''}${due}</span><span class="assignee" title="${h(person(t.owner))}">${avatar(person(t.owner),t.owner)}<small>${h(person(t.owner))}</small></span>`,'taskbody')} </div>`
}
function ranked(){
 return tasks().sort((a,b)=>(a.stage==='Done')-(b.stage==='Done')||a.due.localeCompare(b.due))
}
function requests(){
 const rows=changes()
 const queue=state.requests.filter(r=>r.stage!=='Done'&&clients().some(c=>c.id===r.client))
 const internal=queue.length?block('Founder requests <span class="count">'+queue.length+'</span>',queue.map(r=>`<div class="request">
 <div class="line"><b>${h(find(r.client).name)}</b>${tag(r.stage,'s'+stages.indexOf(r.stage))}</div>
 <small>${h(r.postTitle||'General request')} · Due ${pretty(r.due)}</small>
 <p>${h(r.message)}</p>${btn('task:'+r.id,'Update request '+ic('up',14),'link')}</div>`).join(''),'','requests'):''
 return '<div class="inbox">'+internal+block('Client requests <span class="count">'+rows.length+'</span>',rows.map(p=>`<div class="request">
 <div class="left"><span class="thumb ${p.art}" style="background-image:url(${previewPath}${p.art}.png)"></span><div class="detail"><b>${h(find(p.client).name)}</b><small>${h(p.title)}</small></div></div>
 <p>“${h(p.history.at(-1)?.body)}”</p>
 ${btn('revise:'+p.client+':'+p.id,'Review request '+ic('up',14),'link')}</div>`).join('')||empty('All client requests have been addressed.'),'','requests')+'</div>'
}
function teamSummary(){
 const list=ranked().filter(t=>t.stage!=='Done')
 return `<div class="teams">${state.teams.map(teamCard).join('')}</div>${signals()}<div class="split">
 <div>${block('Open tasks <span class="count">'+list.length+'</span>',list.slice(0,6).map(t=>taskLine(t)).join('')||empty('No open tasks.'),btn('nav:1','Workboard '+ic('up',15),'link'))}</div>${requests()}</div>`
}
function workboard(){
 return `<div class="board">${stages.map((stage,index)=>{
 const list=ranked().filter(t=>t.stage===stage)
 return `<section><div class="left"><i class="dot s${index}"></i><h2>${stage}</h2><span class="count">${list.length}</span></div>${list.map(t=>taskLine(t,true)).join('')||empty('No tasks here.')}</section>`
 }).join('')}</div><div class="split">${teamReport(true)}${requests()}</div>`
}

function requestRows(c){
 const list=state.requests.filter(r=>r.client===c.id)
 if(!list.length)return ''
 return `<div class="internal"><b>Founder requests</b>${list.map(r=>btn((manager?'task:':'requestInfo:')+r.id,
   `<span class="detail"><b>${h(r.postTitle||'General request')}</b><small>${h(r.message)}</small></span>
   ${tag(r.stage,'s'+stages.indexOf(r.stage))}${ic('next')}`,'postrow')).join('')}</div>`
}
const postStatus=p=>tag(({changes:'Changes',review:'For review',approved:'Approved'})[p.state]||'Scheduled',p.state==='changes'?'s2':p.state==='approved'?'s3':'s1')
function accounts(){
 if(!clients().length)return empty('No active clients on this team.')
 return `<div class="accounts">${clients().map(c=>block(`<span class="left">${avatar(c.name,c.id)}${h(c.name)}</span>`,
 `<div class="clientinfo"><div class="left">${tag(unit(c.team).name,c.team)} ${h(person(c.person))}</div>
 <div class="tools">${manager?btn('assign:'+c.id,ic('assign',15)+' Assign','outline mini')+btn('invoice:'+c.id,'Invoice','outline mini'):
 btn('request:'+c.id,ic('plus',15)+' Raise request','outline mini')+(c.enabled?`<a href="${state.links.client}/?demo=${encodeURIComponent(c.id)}&preview=founder#billing" target="_blank" rel="noreferrer" class="outline mini invoice-link">Invoices ${ic('up',13)}</a>`:'')}</div></div>
 <div class="summary">${stat('Spend',money(c.spend))}${stat('Impressions',number(c.impressions))}${stat('Open tasks',state.tasks.filter(t=>t.client===c.id&&t.stage!=='Done').length)}</div>
 ${c.reporting?.at?`<p class="note">${h(reportOrigin(c.reporting))}</p>`:''}
 ${requestRows(c)}
 <div class="head line"><b>Content calendar</b>${manager?btn('create:'+c.id,ic('plus',15)+' Schedule','link'):'<small>View only</small>'}</div>
 ${c.posts.filter(p=>p.state!=='published').map(p=>btn((manager?'revise:':'inspect:')+c.id+':'+p.id,`<span class="detail"><b>${h(p.title)}</b><small>${h(p.platform)} · ${when(p.due)}</small></span>${postStatus(p)}${ic('next')}`,'postrow')).join('')||empty('No scheduled posts.')}`,
 c.enabled?`<a href="${state.links.client}/?demo=${encodeURIComponent(c.id)}&preview=${manager?'1':'founder'}" target="_blank" rel="noreferrer" class="link">Preview ${ic('up',15)}</a>`:tag('No access'),'account')).join('')}</div>`
}
const when=at=>new Date(at).toLocaleString('en-IN',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})
function grid(cols,rows){
 return rows.length?`<div class="table"><table><thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((cell,i)=>`<td data-name="${h(cols[i])}">${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty('No records in this view.')
}
const filters=(list)=>`<div class="filter">${list.map(x=>btn('filter:'+x,x,x===filter?'picked':'')).join('')}</div>`
function reportOrigin(r){
 return [r.warning,r.source,r.month||state.month,'INR',r.at?'Imported '+when(r.at)+' IST':''].filter(Boolean).join(' · ')
}
function accountSetup(list){
 if(showcaseMode)return ''
 return block('Meta account setup',detail('Map Facebook, Instagram, Meta Ads and YouTube for each brand. Use test data here. Open Performance to load 28-day reports.')+
 grid(['Client','Permissions','Reporting source','Actions'],list.map(c=>{
   const r=c.reporting
   return [h(c.name),brief(r.status,c.mapping?.expires?'Expires '+pretty(c.mapping.expires,{month:'short',day:'numeric',year:'numeric'}):c.mapping?.youtube?'YouTube only':'No accounts yet'),
     brief(r.source,[r.warning,r.month||state.month,'INR',r.at?when(r.at)+' IST':''].filter(Boolean).join(' · ')),
     `<div class="tools">${btn('mapAccounts:'+c.id,c.mapping?'Edit accounts':'Map accounts','outline mini')}${r.status==='Manually checked'&&c.mapping.account?btn('importAds:'+c.id,'Import results','outline mini'):''}</div>`]
 })))
}
function campaigns(){
 const list=clients(),all=list.flatMap(c=>c.ads.map((a,i)=>({...a,c,i}))),rows=all.filter(a=>filter==='All'||filter===a.platform)
 const total=sum(rows,'spend'),leads=sum(rows,'leads')
 return `<section class="card summary">${stat('Meta spend',money(total),monthName(state.month))}${stat('Impressions',number(sum(rows,'impressions')))}${stat('Leads',leads)}${stat('Cost per lead',leads?money(Math.round(total/leads)):'—')}</section>`+
 accountSetup(list)+block('Campaigns',grid(['Advertisement','Client','Team','Status','Spend','Impressions','Leads',''],rows.map(a=>[
 `<b>${h(a.ad)}</b><small>${a.platform}</small>`,h(a.c.name),tag(unit(a.c.team).name,a.c.team),tag(a.status,a.status==='Active'?'s3':''),money(a.spend),number(a.impressions),number(a.leads),btn('ad:'+a.c.id+':'+a.i,ic('edit'),'plain','Edit '+a.ad)
 ])),filters(['All',...new Set(all.map(a=>a.platform))]))+
 block('Monthly budgets',grid(['Client','Budget','Spent','Budget left','Prepaid funds',''],list.map(c=>[h(c.name),money(c.budget.agreed),money(c.spend),money(c.budget.agreed-c.spend),c.budget.prepaid==null?'Unverified':money(c.budget.prepaid),btn('budget:'+c.id,'Edit budget '+ic('up',15),'link')])),btn('ad',ic('plus',15)+' Add ad','outline mini'))
}
function invoiceHistory(){
 const rows=state.adjustments.filter(r=>manager?inTeam(r):r.date.startsWith(period))
 return rows.length?block('Invoice corrections',grid(['Date','Client','Invoice','Previous total','Corrected total','Reason'],rows.map(r=>[
   pretty(r.date),h(find(r.client)?.name),brief(r.title,r.invoice+' · Revision '+r.revision),money(r.before),money(r.amount),h(r.reason)
 ]))):''
}
function billing(){
 const bills=clients().flatMap(c=>c.bills.map(b=>({...b,c}))).sort((a,b)=>a.due.localeCompare(b.due))
 const total=sum(bills,'amount'),left=bills.reduce((a,b)=>a+balance(b),0)
 const rows=bills.filter(b=>filter==='All'||(filter==='Paid')===(balance(b)===0))
 return `<section class="card summary">${stat('Agency invoices',money(total))}${stat('Collected',money(total-left))}${stat('Outstanding',money(left))}</section>`+
 block('Invoices',grid(['Client','Invoice','Due date','Amount','Balance','Status',''],rows.map(b=>[
 h(b.c.name),`<b>${h(b.title)}</b><small>${h(b.service)}</small>`,pretty(b.due,{month:'short',day:'numeric',year:'numeric'}),money(b.amount),money(balance(b)),
 balance(b)?tag(balance(b)<b.amount?'Partly paid':b.due<state.today?'Overdue':'Due','s2'):tag('Paid','s3'),
 `<div class="tools">${balance(b)?btn('paid:'+b.c.id+':'+b.id,'Record payment','outline mini'):''}${btn('correctInvoice:'+b.c.id+':'+b.id,'Correct total','outline mini')}</div>`])),filters(['All','Outstanding','Paid']))+invoiceHistory()
}

function teamReport(detail=false){
 return block(manager?'Team members':'Manager performance',state.teams.filter(t=>!manager||team==='all'||team===t.id).map(t=>{
 const work=state.tasks.filter(p=>p.team===t.id),done=work.filter(p=>p.stage==='Done').length
 const late=work.filter(p=>p.overdue).length,blocked=work.filter(p=>p.stage==='Blocked').length,rate=Math.round(100*done/(work.length||1))
 const brands=state.clients.filter(c=>c.team===t.id)
 return `<article class="leadrow"><div class="line"><div class="left">${avatar(person(t.lead),t.id)}<div class="detail"><b>${person(t.lead)}</b><small>${t.name} · ${brands.length} clients</small></div></div>
 <div class="completion"><b>${rate}%</b> <small>${done} of ${work.length} tasks done</small></div></div>
 <div class="bar ${t.id}"><div style="width:${rate}%"></div></div>
 <div class="line"><small>${blocked} blocked · ${late} overdue</small><small>${money(sum(brands,'spend'))} client ad spend</small></div>
 ${detail?grid(['Team member','Assigned','Done','Late'],t.people.map(p=>{
 const assigned=work.filter(x=>x.owner===p.id)
 return [h(p.name),assigned.length,assigned.filter(x=>x.stage==='Done').length,assigned.filter(x=>x.overdue).length]
 })):''}</article>`
 }).join(''),detail?'':btn('nav:2','View reports '+ic('up',15),'link'))
}
function managerReports(){
 return teamReport(true)+block('Client allocation',grid(['Client','Team','Manager','Task owner','Ad spend','Impressions','Leads'],state.clients.map(c=>[h(c.name),tag(unit(c.team).name,c.team),person(unit(c.team).lead),person(c.person),money(c.spend),number(c.impressions),c.leads])))+
 block('Needs attention',grid(['Task','Client','Assigned to','Due','Status'],state.tasks.filter(t=>t.overdue||t.stage==='Blocked').map(t=>[h(t.title),h(find(t.client).name),person(t.owner),pretty(t.due),tag(t.overdue?'Overdue':'Blocked','s2')])))
}
function activity(detail=false){
 const active=state.clients.filter(c=>c.visits>0).length,n=state.clients.length,percent=n?Math.round(100*active/n):0
 const visits=sum(state.clients,'visits')
 if(detail)return `<section class="summary card">${stat('Active brands',active+' / '+n)}${stat('Portal adoption',percent+'%')}${stat('Sign-ins',visits)}${stat('Inactive brands',n-active)}</section>`+
 block('Client sign-ins',grid(['Brand','Team','Status','Sign-ins','Last visit'],state.clients.map(c=>[h(c.name),tag(unit(c.team).name,c.team),tag(c.visits?'Active':'No visits',c.visits?'s3':''),c.visits,c.last?when(c.last):'—']))+`<p class="note">${monthName(state.month)} · Each brand counts once after a client signs in. Includes sample activity and sign-ins to this demo. Office previews are excluded.</p>`)
 return block('Portal usage',`<div class="donut"><svg viewBox="0 0 172 172" aria-hidden="true"><circle cx="86" cy="86" r="70" fill="none" stroke="#ebe9e5" stroke-width="17"/><circle class="ring" cx="86" cy="86" r="70" fill="none" stroke="#dd7286" stroke-width="17" stroke-linecap="round" pathLength="100" stroke-dasharray="${percent} 100"/></svg><div><strong>${percent}%</strong><small>Adoption</small></div></div>
 <div class="line numbers"><div><b>${active} of ${n}</b><small>Active clients</small></div><div><b>${visits}</b><small>Sign-ins</small></div></div>`,btn('nav:3',ic('up',19),'arrow','See portal usage'),'usage')
}
const colors=['#e98193','#9988d1','#6aaf9a','#e8ab60','#989ca9']
function costs(m){
 const list=state.expenses.filter(e=>e.date.startsWith(m)),total=sum(list,'amount')
 const data=state.categories.map((name,i)=>({name,color:colors[i],val:sum(list.filter(e=>e.category===name),'amount')})).filter(r=>r.val)
 return block('Company expenses',!data.length?empty('No expenses this month.'):`<div class="costbar">${data.map(x=>`<span style="width:${100*x.val/total}%;background:${x.color}"></span>`).join('')}</div>${data.map(x=>`<div class="line expense"><span><i class="dot" style="background:${x.color}"></i>${x.name}</span><b>${money(x.val)}</b></div>`).join('')}`,page===0?btn('nav:1','Details '+ic('up',14),'link'):'','costs')
}
function chart(m){
 const list=state.history,pick=list.find(x=>x.month===m)||list.at(-1)
 const peak=Math.max(100000,...list.flatMap(x=>[x.income,x.spend]))
 function points(k){return list.map((p,i)=>[18+i*126,152-130*p[k]/peak])}
 function curve(k,color){
 const ps=points(k)
 const line=ps.map(([x,y],i)=>i?`C${x-63},${ps[i-1][1]} ${x-63},${y} ${x},${y}`:'M'+x+','+y).join('')
 return `<defs><linearGradient id="${k}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".26"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line}V161H18Z" fill="url(#${k})"/><path class="trend" pathLength="1" d="${line}" fill="none" stroke-width="3.3" stroke="${color}"/>${ps.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${list[i]===pick?5.5:3.6}" fill="${color}" stroke="#232223" stroke-width="1.8"/>`).join('')}`
 }
 return `<section class="cash card">
 <div class="line"><h2>Cash flow</h2>${monthSelect()}</div>
 <div class="stats">${stat('<i class="dot mint"></i>Fees collected',money(pick.income))}${stat('<i class="dot pink"></i>Expenses',money(pick.spend))}${stat('Net cash flow',money(pick.income-pick.spend))}</div>
 <div class="chart"><svg viewBox="0 0 666 163" preserveAspectRatio="none" aria-label="Six months of fees and expenses"><g stroke="#ffffff22" stroke-dasharray="3 6">${[22,65,108,151].map(y=>`<path d="M0 ${y}H666"/>`).join('')}</g>${curve('income','#91e0c0')+curve('spend','#fc98a9')}</svg>
 <div class="monthlabels">${list.map((p,i)=>btn('month:'+p.month,`<span class="tooltip">${monthName(p.month)}<br>Fees ${money(p.income)}<br>Spent ${money(p.spend)}</span>${pretty(p.month+'-01',{month:'short'})}`,p===pick?'current':'',monthName(p.month))).join('')}</div></div>
 </section>`
}
function founder(){
 return `<div class="split">${chart(period)}${activity()}</div>${signals()}<div class="split">${teamReport()}${costs(state.month)}</div>`
}
function finance(){
 const m=state.history.find(a=>a.month===period),matches=x=>x.date.startsWith(period)
 const income=state.payments.filter(matches),out=state.expenses.filter(matches)
 return `<section class="summary card">${stat('Fees collected',money(m.income))}${stat('Expenses',money(m.spend))}${stat('Net cash flow',money(m.income-m.spend))}${stat('Unpaid today',money(state.outstanding))}</section>`+
 (m.archived?block('Archived sample',`<p class="note">Only monthly totals are available for this sample month. Choose ${monthName(state.month)} for individual payments and expenses.</p>`):block('Agency payments',grid(['Client','Invoice','Received','Amount'],income.map(r=>[h(r.client),h(r.title),pretty(r.date),money(r.amount)]))+
 '<p class="note">Fees are counted when payments are received. Client Meta spend is separate from agency expenses.</p>')+
 block('Expense ledger',grid(['Description','Category','Paid','Amount',''],out.map(e=>[h(e.title),e.category,pretty(e.date),money(e.amount),btn('expense:'+e.id,ic('edit')+' Edit','outline mini')]))))+invoiceHistory()
}


function render(animate=true){
 const content=(manager?[teamSummary,workboard,accounts,campaigns,billing,prioritiesPage,toolPage,()=>'<div id="analytics"></div>']:[founder,finance,managerReports,()=>activity(true),accounts,outlookPage,toolPage])[page]()
 const focus=document.activeElement?.dataset.cmd
 const selected=document.activeElement?.tagName==='SELECT'&&document.activeElement.id
 document.title=(manager?'Manager':'Founder')+' · '+pages[page]+' | SetMyTrend'
 el('#app').innerHTML=mast()+`<main id="work" class="wrap ${animate?'enter':''}">${heading()}${page===0?planStrip():''}${content}</main><footer class="line wrap"><span>SetMyTrend · ${manager?'Manager':'Founder'}</span><span>Sample data · INR · IST</span></footer>`
 if(page===7)window.SMTReports.mount((state.reports||[]).filter(r=>clients().some(c=>c.id===r.id)),{
   version:state.revision,accounts:Object.fromEntries(clients().map(c=>[c.id,c.mapping])),refresh:async()=>{await refresh(true);showToast('Performance updated')}
 })
 if(focus&&!animate)Array.from(document.querySelectorAll('[data-cmd]')).find(b=>b.dataset.cmd===focus)?.focus({preventScroll:true})
 if(selected&&!animate)document.getElementById(selected)?.focus({preventScroll:true})
 el('nav .selected')?.setAttribute('aria-current','page')
}
async function refresh(force=false){
 // A closed filter retains keyboard focus. Only pause while its options are open.
 const choosing=CSS.supports('selector(select:open)')&&el('select:open')
 if(pending||!force&&(modal.open||el('dialog.rp-dialog[open]')||document.hidden||el('#menu')?.hidden===false||choosing))return
 const prev=state?.version
 const res=await fetch(force?'/view':'/view?v='+(prev||0)+'&day='+state?.today+'&minute='+state?.minute)
 if(!res.ok)throw Error('Could not refresh the dashboard.')
 const next=await res.json()
 if(next.unchanged||!force&&(modal.open||next.version<state?.version))return
 state=next
 if(!state.history?.some(m=>m.month===period))period=state.month
 render(!prev)
}
function go(index,id='all',subset='All'){
 if(index!==currentRoute())history.pushState(null,'',index?'#'+routes[index]:location.pathname)
 page=index;team=id;filter=subset==='renewals'?'All':subset;dateMode=subset==='renewals'?subset:'All';period=state.month
 render();window.scrollTo(0,0)
}
window.addEventListener('hashchange',()=>{
 if(modal.open)modal.close()
 if(state)go(currentRoute())
 else page=currentRoute()
})
function field(title,control,wide=false){
 return `<label class="${wide?'full':''}">${title}${control}</label>`
}
const input=(name,value='',type='text',props='')=>`<input name="${name}" type="${type}" value="${h(value)}" required ${props}>`
const amount=(key,v='',extra='')=>input(key,v===''?'':v/100,'number','min="0.01" step=".01" '+extra)
const clientOptions=c=>field('Client',select('brand',state.clients.map(c=>[c.id,c.name]),c.id),true)
const ownerOptions=team=>unit(team).people.map(p=>[p.id,p.name])
const dateInput=d=>input('due',d,'date')
const longText=(name,text,limit)=>`<textarea name="${name}" required maxlength="${limit}">${h(text)}</textarea>`
const films=id=>id==='oak'?[['weave','Handwoven reel'],['linen','Linen photo'],['studio','Studio photo']]:[['coffee','Coffee reel'],['brew','Coffee photo']]
const projectOptions=c=>c.projects.map(e=>[e.id,e.title])
const modalNames={mapAccounts:'Map reporting accounts',importAds:'Import campaign results',request:'Raise request',assign:'Assign client',task:'New task',invoice:'Send invoice',correctInvoice:'Correct invoice total',paid:'Record payment',revise:'Review content',create:'Schedule content',budget:'Edit budget',ad:'Campaign details',expense:'Add expense'}
const requestOptions=c=>[['','General request'],...c.posts.map(p=>[p.id,p.title])]
const recipient=c=>'To '+person(unit(c.team).lead)+' · '+unit(c.team).name
function inspectPost(id,postId){
 const c=find(id),p=c.posts.find(p=>p.id===postId)
 if(!p)return
 modal.innerHTML=`<div class="line"><h2 id="title">${h(p.title)}</h2>${btn('close',ic('close',20),'arrow','Close')}</div>
 <div class="line note"><span>${h(c.name)} · ${h(p.platform)} · ${when(p.due)} IST</span>${postStatus(p)}</div>
 <div id="creative" class="post-art">${preview(p.art)}</div>
 <p class="copy">${h(p.caption)}</p>
 ${p.history.map(m=>`<div class="message"><b>${h(m.event)} · v${m.revision}</b><p>${h(m.body)}</p>${markedMedia(p,m)}</div>`).join('')}
 <div class="tools">${btn('close','Close','outline')}${btn('request:'+id+':'+p.id,'Request changes','primary')}</div>`
 modal.showModal()
}
function requestSummary(r){
 return `<div class="message full"><b>${h(find(r.client).name)} · ${h(r.postTitle||'General request')}${r.revision?' · v'+r.revision:''}</b>
 <small>Raised ${pretty(r.created)} · Due ${pretty(r.due)}</small><p>${h(r.message)}</p></div>`
}
function inspectRequest(id){
 const r=state.requests.find(r=>r.id===id)
 modal.innerHTML=`<div class="line"><h2 id="title">Founder request</h2>${btn('close',ic('close',20),'arrow','Close')}</div>
 <div class="line note">${h(person(r.owner))}${tag(r.stage,'s'+stages.indexOf(r.stage))}</div>
 ${requestSummary(r)}
 ${r.reply?`<div class="message"><b>Manager reply</b><p>${h(r.reply)}</p></div>`:'<p class="note">No reply yet.</p>'}`
 modal.showModal()
}
function openForm(op,id,i){
 currentVersion=state.revision??state.version
 let title=modalNames[op],fields='',send='Save changes',warn='',more=''
 const task=op==='task'&&state.tasks.find(t=>t.id===id)
 const exp=op==='expense'&&state.expenses.find(e=>e.id===id)
 const c=task?find(task.client):find(id)||clients()[0]||state.clients[0]
 openClient=c?.id;currentItem=''
 if(op==='request'){
   title=i?'Request changes':'Raise request'
   fields=(id?`<b class="full">${h(c.name)}</b>`:field('Client',select('brand',clients().map(c=>[c.id,c.name]),c.id),true))+
    field('Related post',select('post',requestOptions(c),i),true)+
    field('Request for the manager',longText('message','',800),true)+
    field('Target date',input('due',new Date(Date.parse(state.today)+86400000).toISOString().slice(0,10),'date','min="'+state.today+'"'),true)+
    `<b class="full" id="recipient">${h(recipient(c))}</b>`
   warn='Internal to SMT. This creates a task for the manager and leaves the client’s schedule unchanged.'
   send='Send request'
 }else if(op==='assign'){
   fields=clientOptions(c)+field('Team',select('team',state.teams.map(t=>[t.id,t.name]),c.team))+field('Account owner',select('owner',ownerOptions(c.team),c.person))+'<div id="projection" class="message full" aria-live="polite"></div>'
   warn='Open tasks move to this owner. Completed work keeps its original credit.'
   send='Assign client'
 }else if(op==='task'){
   if(task){title='Edit task';currentItem=task.id}
   fields=field('Task name',input('title',task?.title,'text','maxlength="120" placeholder="What needs to be done?"'),true)+
     (task?`<p class="note full">${h(c.name)} · ${unit(c.team).name}</p>`:clientOptions(c))+
     field('Assigned to',select('owner',ownerOptions(c.team),task?.owner||c.person))+field('Due date',dateInput(task?.due||state.today))+
     field('Estimated hours',input('estimate',state.queue.find(r=>r.id===task?.id&&task)?.estimate??2,'number','min="0" step=".25" max="1000"'))+
     field('Status',select('stage',stages.map(s=>[s,s]),task?.stage))
   send=task?'Save task':'Create task'
   const request=task&&state.requests.find(r=>r.id===task.id)
   if(request){
     title='Update founder request'
     fields=requestSummary(request)+fields+field('Reply to founder (optional)',`<textarea name="reply" maxlength="800">${h(request.reply)}</textarea>`,true)
     warn='Your update is visible to the founder. The client will not see this reply.'
     send='Save update'
   }
 }else if(op==='invoice'){
   fields=clientOptions(c)+field('Project',select('engagement',projectOptions(c)),true)+field('Invoice description',input('service','','text','maxlength="100" placeholder="Monthly retainer"'),true)+
     field('Agency fee (₹)',amount('amount'))+field('Due date',input('due',state.today,'date','min="'+state.today+'"'))
   warn='The invoice appears in this client’s Billing tab. No email is sent in the demo.'
   send='Send to client portal'
 }else if(op==='correctInvoice'){
   currentItem=i
   const b=c.bills.find(row=>row.id===i)
   fields=`<div class="full"><b>${h(c.name)} · ${h(b.title)}</b><p>Current total ${money(b.amount)} · Received ${money(sum(b.receipts,'amount'))}</p></div>`+
     field('New invoice total (₹)',amount('amount',b.amount),true)+field('Reason shown to the client',longText('reason','',180),true)
   warn='The client will see the revised total and reason. Existing payments and receipt references stay unchanged.'
   send='Save correction'
 }else if(op==='paid'){
   currentItem=i
   const b=c.bills.find(b=>b.id===i)
   fields=`<div class="full"><b>${h(c.name)} · ${h(b.title)}</b><p>${money(balance(b))} outstanding</p></div>`+field('Amount received (₹)',amount('amount',balance(b),'max="'+balance(b)/100+'"'),true)
   warn='This records a payment today and releases the receipt in the client portal.'
   send='Confirm payment'
 }else if(op==='revise'||op==='create'){
   const post=c.posts.find(p=>p.id===i)
   if(post)currentItem=i
   const due=new Date(Math.max(post?.due||0,Date.now()+86400000)+19800000).toISOString().slice(0,16)
   const art=post?.art||films(c.id)[0][0]
   fields=`<div class="full"><b>${h(c.name)} · ${h(post?.title||'New post')}</b>
     ${post?post.history.map(msg=>`<div class="message"><b>${h(msg.event)} · v${msg.revision}</b><p>${h(msg.body)}</p>${markedMedia(post,msg)}</div>`).join(''):''}</div>
     <div id="creative" class="full">${preview(art)}</div>`+
     (!post?field('Post title',input('title','','text','maxlength="90"'),true):'')+
     field('Channel',select('platform',[['instagram','Instagram'],['facebook','Facebook']],post?.platform))+
     field('Creative',select('art',films(c.id),art))+
     field('Schedule in IST',input('due',due,'datetime-local'),true)+field('Caption',longText('caption',post?.caption,1500),true)+
     (post?field('Reply to client',longText('message','',800),true):'')
   warn=post?'The updated post will wait for client approval.':'The client can approve this version or request changes. Queue a rehearsal in Planning after approval.'
   send=post?'Send revision':'Send for approval'
 }else if(op==='mapAccounts'){
   const m=c.mapping||{}
   const ref=(name,label)=>field(label,`<input name="${name}" value="${h(m[name]||'')}" inputmode="numeric" pattern="[1-9][0-9]{3,24}" maxlength="25" autocomplete="off">`,true)
   fields=`<b class="full">${h(c.name)}</b>`+ref('page','Facebook Page ID')+ref('instagram','Instagram professional account ID')+ref('account','Ad account ID (digits only)')+
     field('YouTube channel ID (optional)',`<input name="youtube" autocomplete="off" maxlength="24" value="${h(m.youtube||'')}" placeholder="UC…">`,true)+
     field('Meta permissions',select('permission',[['pending','Needs review'],['checked','Manually checked']],m.permission))+
     field('Meta permission expiry',`<input name="expires" value="${h(m.expires||'')}" type="date">`)
   warn='Use sample IDs for this review. Add only the channels you use. Meta accounts require a permission expiry date. Confirm each account belongs to this client.'
   send='Save accounts'
 }else if(op==='importAds'){
   const sample=[c.mapping.account,state.month,'INR'].join('\t')+'\nLaunch Reel\tInstagram\tActive\t1250.50\t8500\t24\nWeekend offer\tFacebook\tPaused\t375\t2300\t8'
   fields=`<b class="full">${h(c.name)} · ${state.month} · INR</b>
    <p class="full note">Paste spreadsheet cells separated by tabs. Start with ad account ID, month and currency. On each following row, enter campaign, platform, status, spend in rupees, impressions and leads.</p>`+
    field('Campaign rows',`<textarea name="rows" rows="6" required maxlength="8000" spellcheck="false" placeholder="${h(sample)}"></textarea>`,true)+
    `<div class="full">${btn('sampleRows','Use example rows','outline mini')}</div>`+
    `<label class="full import-confirm"><input type="checkbox" required name="confirm"> Replace the current ${c.ads.length} ads for ${h(c.name)}</label>`
   warn='This replaces this client’s campaign totals and clears unverified prepaid funds. Use sample data only. No ads are changed on Meta.'
   send='Import results'
 }else if(op==='budget'){
   fields=`<b class="full">${h(c.name)}</b>`+field('Monthly budget (₹)',input('agreed',c.budget.agreed/100,'number','min="0" step=".01"'))+
     field('Prepaid (₹, optional)',`<input type="number" name="prepaid" min="0" step=".01" value="${c.budget.prepaid==null?'':c.budget.prepaid/100}">`)
   warn='Enter verified funds only. Leave blank when unavailable.'
 }else if(op==='ad'){
   const ad=c.ads[i]
   currentItem=ad?i:'-1'
   fields=(ad?'':clientOptions(c))+field('Advertisement',input('name',ad?.ad,'text','maxlength="100"'),true)+field('Platform',select('platform',['Instagram','Facebook','Other'].map(s=>[s,s]),ad?.platform))+
    field('Status',select('status',['Active','Paused','In review','Ended'].map(s=>[s,s]),ad?.status))+
    field('Spend (₹)',input('spend',(ad?.spend||0)/100,'number','min="0" step=".01"'))+
    ['impressions','leads'].map(k=>field(k==='leads'?'Leads':'Impressions',input(k,ad?.[k]||0,'number','min="0" step="1"'))).join('')
   warn='These are demo results. No advertising account is connected.'
 }else if(op==='expense'){
   if(exp){currentItem=exp.id;title='Edit expense';more=btn('remove','Remove','danger')}
   fields=field('Description',input('title',exp?.title,'text','maxlength="95"'),true)+
     field('Category',select('category',state.categories.map(s=>[s,s]),exp?.category),true)+
     field('Amount (₹)',amount('amount',exp?.amount))+field('Paid on',input('date',exp?.date||state.today,'date','min="'+(state.history.find(r=>!r.archived)?.month||state.month)+'-01" max="'+state.today+'"'))
   send='Save expense';warn='Enter company costs only. Client ad budgets are tracked separately.'
 }
 modal.innerHTML=`<div class="line"><h2 id="title">${title}</h2>${btn('close',ic('close',20),'arrow','Close')}</div><form data-kind="${op}"><div class="fields">${fields}</div><p class="note">${warn}</p><div role="alert" class="error"></div><div class="tools">${more}${btn('close','Cancel','outline')}<button type="submit" class="primary">${send}</button></div></form>`
 if(op==='assign')updateProjection()
 if(!modal.open)modal.showModal()
 else {modal.scrollTop=0;modal.querySelector('textarea')?.focus({preventScroll:true})}
}
function preview(key){
 return ['weave','coffee'].includes(key)?`<video controls preload="metadata" playsinline poster="${previewPath}${key}.png" src="${previewPath}${key}.webm"></video>`:`<img alt="Selected artwork" src="${previewPath}${key}.png">`
}
async function save(payload){
 if(publicView)return
 if(pending)return
 pending=true
 if(modal.open)modal.querySelectorAll('button').forEach(b=>b.disabled=true)
 try{
   const res=await fetch('/change',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
   const result=await res.json()
   if(!res.ok)throw Error(result.error||'Save failed.')
   if(modal.open)modal.close()
   if(payload.op==='expense')period=payload.date.slice(0,7)
   if(payload.op==='assign'&&team!=='all')team=payload.team
   pending=false
   await refresh(true)
   showToast(({request:'Request sent to the assigned manager',invoice:'Invoice sent to the client portal',correctInvoice:'Invoice corrected in all three dashboards',importAds:'Campaign results imported',mapAccounts:'Account mapping saved',paid:'Payment recorded and receipt issued',task:'Task saved',assign:'Client and open tasks reassigned',queueDelivery:'Rehearsal queued',holdDelivery:'Rehearsal paused',create:'Post sent for approval',revise:'Revision sent for approval',expense:'Expense saved',remove:'Expense removed'})[payload.op]||'Changes saved')
 }catch(err){
   if(modal.open)modal.querySelector('.error').textContent=err.message
   else showToast(err.message)
 }finally{pending=false;modal.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
modal.addEventListener('close',()=>{modal.innerHTML='';refresh().catch(()=>{})})
modal.addEventListener('submit',e=>{
 e.preventDefault()
 const f=e.target,op=f.dataset.kind,p={version:currentVersion,op,brand:openClient,id:currentItem,...Object.fromEntries(new FormData(f))}
 for(const key of ['amount','agreed','prepaid','spend'])if(key in p)p[key]=p[key]===''?null:Math.round(Number(p[key])*100)
 if(op==='ad'){p.impressions=Number(p.impressions);p.leads=Number(p.leads);p.index=Number(currentItem)}
 if(op==='create'||op==='revise')p.due=Date.parse(p.due+':00+05:30')
 save(p)
})
document.addEventListener('change',e=>{
 const {id,value}=e.target
 if(id==='team-filter'){team=value;filter='All';render(false)}
 if(['queue-filter','age-filter','date-filter'].includes(id))changeFocus(id,value)
 if(id==='period'){period=value;render(false)}
 if(id==='art')el('#creative').innerHTML=preview(value)
 if(id==='brand'||id==='team'){
   if(id==='brand')openClient=value
   const c=find(openClient)
   if(el('#team')&&id==='brand')el('#team').value=c.team
   const group=el('#team')?.value||c.team
   if(el('#owner'))el('#owner').innerHTML=opts(ownerOptions(group),c.person)
   if(el('#engagement'))el('#engagement').innerHTML=opts(projectOptions(c))
   if(el('#post'))el('#post').innerHTML=opts(requestOptions(c))
   if(el('#recipient'))el('#recipient').textContent=recipient(c)
 }
 if(['owner','brand','team'].includes(id))updateProjection()
})
function download(){
 const rows=page===5&&!manager?outlookRows():manager?[['Client','Team','Campaign','Platform','Status','Impressions','Leads','Spend INR'],
   ...clients().flatMap(c=>c.ads.filter(a=>filter==='All'||a.platform===filter).map(a=>[c.name,unit(c.team).name,a.ad,a.platform,a.status,a.impressions,a.leads,a.spend/100]))]:
   [['Month','Fees collected INR','Expenses INR','Net cash flow INR'],...state.history.map(m=>[m.month,m.income/100,m.spend/100,(m.income-m.spend)/100]),[],
    ['Current operations',state.month],['Manager','Team','Assigned','Completed','Overdue','Blocked'],...state.teams.map(t=>{
     const ts=state.tasks.filter(a=>a.team===t.id)
     return [person(t.lead),t.name,ts.length,ts.filter(a=>a.stage==='Done').length,ts.filter(a=>a.overdue).length,ts.filter(a=>a.stage==='Blocked').length]
    }),[],['Client','Team','Portal logins','Last sign-in IST'],...state.clients.map(c=>[c.name,unit(c.team).name,c.visits,c.last?when(c.last):'']),[],['Agency expense','Category','Date','Amount INR'],...state.expenses.map(x=>[x.title,x.category,x.date,x.amount/100])]
 const csv=rows.map(r=>r.map(v=>typeof v==='number'?v:'"'+String(v).replace(/^\s*[=+@-]/,s=>"'"+s).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
 a.download='SMT-'+role+'-'+state.month+'-demo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function menu(show){
 if(!el('#menu'))return
 el('#menu').hidden=!show;el('#switch').setAttribute('aria-expanded',String(show))
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cmd]')
 if(!e.target.closest('.profile'))menu(false)
 if(!b)return
 const [op,id,index]=b.dataset.cmd.split(':')
 if(op==='nav')go(+id)
 else if(op==='toolTab'){
   planningTab=+id
   if(page===6)render(false);else go(6)
 }
 else if(op==='sampleRows'){
   const area=modal.querySelector('[name="rows"]')
   area.value=area.placeholder
   area.focus()
 }
 else if(op==='access'&&state.access)openAccess(id,index)
 else if(op==='queueDelivery'||op==='holdDelivery'){
   const p=find(id)?.posts.find(p=>p.id===index)
   if(p)save({op,brand:id,id:index,version:state.revision,revision:p.revision})
 }
 else if(op==='tool')toolForm(id,index)
 else if(op==='followClient')followClient(id)
 else if(op==='checkReady')save({op,id,version:state.revision})
 else if(op==='discard'){b.dataset.cmd='discardYes:'+id+':'+index;b.textContent='Confirm removal'}
 else if(op==='discardYes')save({op:id==='time'?'deleteTime':'removePlan',list:id,id:index,version:state.revision})
 else if(op==='signal')jumpToSignal(id)
 else if(op==='plan')planFollowUp(id,index)
 else if(op==='owner')jumpToSignal(filter==='owner-'+id?'All':'owner-'+id)
 else if(op==='inspect')inspectPost(id,index)
 else if(op==='requestInfo')inspectRequest(id)
 else if(op==='switch')menu(el('#menu').hidden)
 else if(op==='team')go(1,id)
 else if(op==='filter'){filter=id;render(false)}
 else if(op==='month'){period=id;render(false)}
 else if(op==='close')modal.close()
 else if(op==='toggle'){
   const task=state.tasks.find(t=>t.id===id),c=find(task.client)
   save({op:'task',version:state.revision??state.version,id,brand:task.client,owner:c.team===task.team?task.owner:c.person,title:task.title,due:task.due,stage:task.stage==='Done'?'To do':'Done'})
 }else if(op==='export')download()
 else if(op==='remove'){b.textContent='Confirm removal';b.dataset.cmd='confirm'}
 else if(op==='confirm')save({op:'remove',version:currentVersion,id:currentItem})
 else if(Object.hasOwn(modalNames,op))openForm(op,id,index)
 if(showcaseMode==='edit'&&modal.open&&modal.querySelector('form')){
   const note=modal.querySelector('form .note')
   if(['request','task'].includes(modal.querySelector('form').dataset.kind))note.textContent=''
   if(!modal.querySelector('.public-warning'))modal.querySelector('form').insertAdjacentHTML('afterbegin','<p class="public-warning">Public demo · Use sample data only. Anyone with the link can see your changes.</p>')
 }
 if(publicView&&modal.open&&modal.querySelector('form')){
   modal.querySelectorAll('input,textarea,select,button[type="submit"]').forEach(control=>control.disabled=true)
   modal.querySelector('form .note').textContent='View only. These sample details are managed by SMT.'
   modal.querySelector('button[data-cmd="close"]')?.focus()
 }
})
async function poll(){
 if(document.hidden)return
 try{await refresh()}catch(err){if(!state)el('#app').innerHTML=empty('Unable to connect to the local demo. Retrying…');else showToast(err.message)}
}
window.addEventListener('focus',poll)
setInterval(poll,2100)
poll()
