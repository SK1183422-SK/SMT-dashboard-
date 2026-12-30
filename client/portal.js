'use strict'
const $=q=>document.querySelector(q), shell=$('#shell'),dialog=$('#detail')
const embed=parent!==window,officeOrigin='http://127.0.0.1:'+(Number(location.port)+1)
document.body.classList.toggle('embedded',embed)
const h=s=>String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]))
const icons={
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
  chat:'<path d="M21 12a8 8 0 0 1-8 8h-2a9 9 0 0 1-4-.9L3 21l1.1-4.5A8.5 8.5 0 0 1 3 12a9 9 0 1 1 18 0ZM8 10h8m-8 4h5"/>',
  bars:'<path d="M4 20v-7m6 7V7m6 13V3m5 17H2"/>',
  bill:'<path d="M5 3l3 1.5L12 3l4 1.5L19 3v18l-3-1.5L12 21l-4-1.5L5 21Zm4 5h6m-6 4h6m-6 4h3"/>',
  exit:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',go:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  next:'<path d="m9 6 6 6-6 6"/>',prev:'<path d="m15 6-6 6 6 6"/>',
  out:'<path d="M5 19 19 5M6 5h13v13"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  play:'<path fill="currentColor" stroke="none" d="M6 4q0-2 2-1l13 8q2 1 0 2L8 21q-2 1-2-1Z"/>',
  pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  wallet:'<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 1 0 0 6h15v10H6a3 3 0 0 1-3-3V7m18 6h-6v4h6"/>',
  people:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-8 14-8 14 0m0-15a3.5 3.5 0 0 1 0 6m2 3a5 5 0 0 1 4 6"/>',
  ig:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.9" r="1" stroke="none" fill="currentColor"/>',
  fb:'<path stroke="none" fill="currentColor" d="M14 22v-9h3l.6-3.5H14V8c0-1.6.6-2.4 2.5-2.4H18V2.3a20 20 0 0 0-3-.3c-3.6 0-5.2 2-5.2 5.5v2H7V13h2.8v9Z"/>',
  picture:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 5-4 3 2 4-5 5 5"/>',
  arrow:'<path d="M4 15 10 9l4 4 7-8m-6 0h6v6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  check:'<path d="m4 12 5 5L20 6"/>', replay:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  burst:'<path stroke-width="2.5" d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5"/>',
  rupee:'<path d="M5 4h14M5 9h14M8 4c8 0 8 9 0 9H6l9 8"/>',
  ring:'<path d="M12 3a9 9 0 1 1-9 9M3 8a10 10 0 0 1 5-5M12 3v9l7 5"/>'
}
function icon(k,size=18){return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[k]||''}</svg>`}
const mark=`<img class="agency" src="/media/smt.svg" alt="SetMyTrend">`
const action=(op,label,style='',props='')=>`<button type="button" class="${style}" data-act="${h(op)}" ${props}>${label}</button>`
const circle=(op,k,title)=>action(op,icon(k),'circle','aria-label="'+title+'" title="'+title+'"')
const val=n=>n==null?'':n/100
const money=n=>n==null?'Unavailable':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:n%100?2:0,maximumFractionDigits:2}).format(n/100)
const sum=(a,key='amount')=>a.reduce((s,x)=>s+x[key],0)
const num=n=>n.toLocaleString('en-IN')
const showDate=(d,opts)=>new Date(d).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',...opts})
const pretty=d=>showDate(d,{day:'numeric',month:'short'})
const iso=d=>new Date(d+19800000).toISOString().slice(0,10)
const time=d=>showDate(d,{hour:'numeric',minute:'2-digit',hour12:true}).toUpperCase()
const fmt=d=>pretty(d)+' · '+time(d)+' IST'
const dueDate=s=>showDate(s+'T12:00:00+05:30',{day:'numeric',month:'short',year:'numeric'})
const tabs=['Overview','Calendar','Requests','Ads & spend','Billing','Insights']
const routes=['','calendar','requests','ads','billing','performance']
const linkedTab=()=>Math.max(0,routes.indexOf(location.hash.slice(1)))
const glyph=['grid','calendar','chat','bars','bill','arrow']
const names={scheduled:'Scheduled',changes:'Changes requested',review:'For approval',approved:'Approved'}
let session='',ticket='',data=null,brand='',assets={},section=0,filter='All',day='',notice,seq=0,opened='',stopStrip,hasSignedIn=false
const badge=(text,kind='')=>`<span class="badge ${kind}">${h(text)}</span>`
const status=p=>badge(names[p.state],p.state)
const needsReview=p=>p.state==='review'||p.state==='changes'
let postFilter='all'
const posts=()=>[...data.posts].sort((a,b)=>a.due-b.due)
const platform=p=>p.platform==='instagram'?'Instagram':'Facebook'
const social=p=>`<i class="social ${p.platform}">${icon(p.platform==='instagram'?'ig':'fb',14)}</i>`
const titleize=s=>s.charAt(0).toUpperCase()+s.slice(1)
function say(text){
 clearTimeout(notice);$('#toast').textContent=text;notice=setTimeout(()=>$('#toast').textContent='',3400)
}
async function request(payload){
 const r=await fetch('/client-action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,known:Object.keys(assets)})})
 const out=await r.json()
 if(!r.ok||out.error)throw Error(out.error||'Could not connect. Please try again.')
 if(out.media&&session&&payload.session===session){Object.assign(assets,out.media);delete out.media}
 if(out.ok&&embed)parent.postMessage('smt-view-changed',officeOrigin)
 return out
}
const studioMode=document.documentElement.dataset.studio==='yes'
const founderPreview=studioMode&&new URLSearchParams(location.search).get('preview')==='founder'
const sample={oak:'meera@example.test',drift:'kabir@example.test',cove:'riya@example.test',moss:'anya@example.test',other:'uninvited@example.test'}
function login(message=''){
 disconnect()
 shell.innerHTML=`<main id="view" class="signin">
  <div class="auth-head"><div>${mark}<span>Client portal</span></div>${action('replay',icon('replay',16)+' Replay intro','soft replay')}</div>
  <div class="sign-grid">
    <section class="showcase"><div class="topline">${icon('burst',19)} SETMYTREND STUDIOS</div>
    <h1>Your brand,<br><em>in motion.</em></h1>
    <div class="gallery"><div id="strip" aria-hidden="true"></div><button type="button" id="pause-film" class="circle"></button></div>
    </section>
    <section class="login-box"><div class="topline">${icon('grid',16)} CLIENT PORTAL</div><h2>Welcome back.</h2>
    <p>Review content, track ad spend and download invoices in one place.</p>
    <div class="sample-buttons">${action('sample:oak','Oak &amp; Linen','active')}${action('sample:drift','Drift Coffee')}${studioMode?action('sample:cove','Cove Studio')+action('sample:moss','Moss Garden'):action('sample:other','Uninvited')}</div>
    <form id="signin">
      <label>Email address<input name="email" autocomplete="email" required type="email" value="meera@example.test"></label>
      <div id="code"></div><button type="submit" class="primary wide">Get demo code ${icon('go')}</button>
      <div class="error" role="alert">${h(message)}</div>
    </form><small>Sample accounts only. Your code appears here. No email is sent.</small></section>
  </div>
  <div class="auth-foot"><span>SetMyTrend · Raipur, India</span><span>Local demo · Fictional data</span></div>
 </main>`
 stopStrip=makeStrip()
}
function disconnect(){
 seq++;session='';data=null;ticket='';assets={};brand='';opened='';filter='All';section=0;day='';hasSignedIn=false
 stopStrip?.();stopStrip=null
 if(dialog.open)dialog.close()
 dialog.innerHTML=''
}
async function signIn(code){
 const r=await request({op:'login',ticket,code,preview:founderPreview?'founder':embed||new URLSearchParams(location.search).get('preview')==='1'})
 session=r.session;brand=r.id;section=embed?1:linkedTab()
 stopStrip?.();stopStrip=null
 await refresh(true)
}
async function refresh(force=false){
 if(!session)return
 const n=++seq
 try{
   const next=await request({op:'view',session})
   if(n!==seq)return
   if(!force&&data?.version===next.version&&data?.tools?.stamp===next.tools?.stamp)return
   if(!force&&dialog.open){
     if(data?.version!==next.version&&$('#detail .sync'))$('#detail .sync').textContent='Updated by SMT. Reopen the preview before submitting.'
     return
   }
   data=next;render(!hasSignedIn);hasSignedIn=true
     if(!opened)followPostLink()
 }catch(e){
   if(n!==seq)return
   if(e.message.includes('active demo account')){login('Access ended. Sign in with an active invitation.');return}
   if(!data)login(e.message)
   else say('Unable to refresh. Retrying…')
 }
}
function header(){
 const who=data.email.split('@')[0].split(/[.\-+_]/).map(titleize).join(' ')
 const needs=data.posts.filter(needsReview).length
 const buttons=tabs.map((t,i)=>action('nav:'+i,icon(glyph[i])+`<span>${t}</span>`+(i===2&&needs?`<b>${needs}</b>`:''),section===i?'selected':'',section===i?'aria-current="page"':'')).join('')
 return `<header><div class="wrap mast"><div class="signature">${action('nav:0',mark,'brand-btn','aria-label="SetMyTrend overview"')}<span>${embed?h(data.brand):'Client portal'}</span></div>
  <nav aria-label="Client dashboard">${buttons}</nav>
  <div class="user"><span class="mode">${founderPreview?'View only':'Demo'}</span>
    <button type="button" data-act="account" aria-label="Account menu" aria-expanded="false" aria-controls="menu"><span class="avatar">${h(who[0]||'C')}</span>${icon('down',15)}</button>
    <div id="menu" hidden><strong>${h(data.brand)}</strong><small>${h(data.email)}</small>
      ${action('replay',icon('replay')+'Replay intro','replay')}
      ${action('monthly',icon('download')+'Monthly PDF')}
      ${!embed&&!founderPreview?action('logout',icon('exit')+'Switch contact'):''}</div>
  </div></div></header>`
}
function art(p,key=''){
 const idx=p.art==='linen'?2:p.art==='studio'?3:p.id==='loom'?0:1
 const picture=brand==='oak'?`<span class="winter" style="--pic:${idx}"></span>`:brand==='drift'?`<span class="beans" style="--crop:${p.art==='coffee'?0:1}"></span>`:`<img src="${assets[p.art+'.png']}" alt="">`
 return `<span class="art ${key}" aria-hidden="true">${picture}</span>`
}
function stats(){
 const spend=sum(data.ads,'spend'),budget=data.budget.agreed,left=budget-spend,leads=sum(data.ads,'leads'),rate=budget?Math.round(spend*100/budget):0
 const paid=data.bills.reduce((s,b)=>s+sum(b.receipts),0),due=sum(data.bills)-paid
 const active=data.ads.filter(a=>a.status==='Active').length
 return {spend,budget,left,leads,rate,paid,due,active}
}
function metric(name,value,sub,g,tab,accent=''){
 const text=`<span class="metric-label"><i class="metric-icon ${accent}">${icon(g,18)}</i>${name}${section===tab?'':icon('out',15)}</span><strong>${value}</strong><small>${sub}</small>`
 return section===tab?`<div class="metric">${text}</div>`:action('nav:'+tab,text,'metric')
}
function adPeriod(){
 const month=data.tools?.reporting?.month||data.tools?.report?.month
 return showDate(month?month+'-01T12:00:00+05:30':Date.now(),{month:'short',year:'numeric'})
}
function figures(){
 const {spend,budget,left,leads,paid,due,active,rate}=stats()
 const outstanding=data.bills.filter(b=>b.amount>sum(b.receipts)).length
 const balance=metric('Balance due',money(due),outstanding?outstanding+' unpaid invoice'+(outstanding>1?'s':''):'No unpaid invoices','bill',4,'sage')
 let metrics
 if(section===4){
   metrics=metric('Agency invoices',money(sum(data.bills)),data.bills.length+' invoice'+(data.bills.length===1?'':'s'),'bill',4,'sand')+
     metric('Total paid',money(paid),'Payments confirmed','check',4,'sage')+balance
 }else{
   metrics=metric('Ad spend',money(spend),active+' active ad'+(active===1?'':'s')+' · '+adPeriod(),'arrow',3,'rose')+
     metric(left<0?'Over budget':'Budget left',money(Math.abs(left)),budget?`${rate}% of ${money(budget)} used`:'No budget set','wallet',3,'sand')+
     metric('Leads',num(leads),leads?money(spend/leads)+' per lead':'No leads reported','people',3,'lilac')+
     (section===3?metric('Prepaid funds',money(data.budget.prepaid),data.budget.prepaid==null?'Awaiting verification':'Confirmed by SMT','rupee',3,'sage'):balance)
 }
 return `<div class="metrics surface">${metrics}</div>`
}
function hero(){
 const items=posts(),review=items.filter(p=>p.state==='review'),waiting=items.filter(p=>p.state==='changes')
 const who=titleize(data.email.split(/[.\-+_@]/)[0]),hello=who.length>18?'Welcome back':'Welcome back, '+h(who)
 const sub=document.documentElement.dataset.showcase?'Explore scheduled posts, ad spend and invoices.':founderPreview?'Read-only client preview. Raise requests from the founder dashboard.':review.length?review.length+' post'+(review.length>1?'s are':' is')+' ready for your approval.':waiting.length?'SMT has '+waiting.length+' change request'+(waiting.length>1?'s':'')+' from you.':items.length?'Your next post is scheduled for '+fmt(items[0].due)+'.':'Your campaign overview is ready.'
 const pile=items.slice(0,4)
 return `<section class="hero"><div class="wrap hero-wrap">
   <div class="welcome">
    <div class="topline">${icon('burst',19)} <span>${hello}</span></div>
    <h1>${h(data.brand)}<span>.</span></h1>
    <p>${!founderPreview&&waiting.length&&!review.length?action('nav:2',sub+icon('out',15),'follow-request'):sub}</p>
    <div class="ctas">${action(review.length?'post:'+review[0].id:'nav:1',(review.length?(founderPreview?'View revision':'Review revision'):'View calendar')+icon('go',17),'primary')}${action('monthly',icon('download',17)+' Monthly PDF','soft')}</div>
   </div>
   ${pile.length?`<div class="gallery-stage" aria-label="Featured campaign previews">
    <div class="fan" data-count="${pile.length}">${pile.map((p,i)=>action('post:'+p.id,art(p)+`<span class="movie-icon">${icon(p.kind==='reel'?'play':'picture',16)}</span><span class="stamp">${pretty(p.due)}</span>`,'shot','aria-label="Open '+h(p.title)+'" style="--pos:'+(i-(pile.length-1)/2)+';--abs:'+Math.abs(i-(pile.length-1)/2)+';--order:'+i+'"')).join('')}</div>
    <svg class="spark" viewBox="0 0 60 63" fill="none" aria-hidden="true"><path d="M9 26C12 18 12 9 12 2M19 32Q30 15 44 8M24 43Q39 35 56 38"/></svg>
   </div>`:''}
 </div></section>`
}
function heading(title,copy,extra=''){
 return `<div class="heading"><div><small>${h(data.brand)}</small><h1>${title}<span>.</span></h1><p>${copy}</p></div>${extra}</div>`
}
function space(title,right=''){return `<div class="row between"><h2>${title}</h2>${right}</div>`}
function empty(s){return `<p class="empty">${s}</p>`}
const matchesState=(p,key)=>key==='all'||(key==='resolved'?!needsReview(p):p.state===key)
function postCounts(items,view){
 const options=view==='requests'?[['all','All requests'],['review','For approval'],['changes','Changes'],['resolved','Resolved']]:
   [['all','All posts'],['scheduled','Scheduled'],['review','For approval'],['changes','Changes'],['approved','Approved']]
 const counts=options.map(([key,label])=>({key,label,count:items.filter(p=>matchesState(p,key)).length}))
 const summary=view==='overview'
 if(summary&&!items.length)return ''
 if(!summary&&postFilter!=='all'&&!counts.some(c=>c.key===postFilter&&c.count))postFilter='all'
 return `<div class="post-counts ${summary?'compact':'surface'}" role="group" aria-label="${summary?'Open posts by status':'Filter by status'}">${counts.map(({key,label,count})=>{
   if((summary&&(key==='all'||!count))||(key==='approved'&&!count))return ''
   const content=`<b>${count}</b><span>${summary&&key==='changes'&&count===1?'Change':label}</span>`
   if(summary)return action('nav:'+(['review','changes'].includes(key)?2:1)+':'+key,content+icon('next',13),key)
   return action('post-filter:'+key,content,key,'aria-pressed="'+(postFilter===key)+'"'+(!count&&key!=='all'?' disabled':''))
 }).join('')}</div>`
}
function upcoming(){
 const items=posts()
 return `<section class="surface block queue">${space('Upcoming content',action('nav:1','View all '+icon('out',15),'text-link'))}
 ${postCounts(items,'overview')}
 ${items.slice(0,4).map(p=>action('post:'+p.id,`<span class="thumb">${art(p)}${social(p)}</span><span class="content-name"><strong>${h(p.title)}</strong><small>${platform(p)} ${p.kind==='reel'?'Reel':'post'} · ${fmt(p.due)}</small></span>${status(p)}${icon('next',17)}`,'queue-item')).join('')||empty('SMT has no upcoming posts for your brand.')}</section>`
}
function channels(){
 const palette=['#ef7989','#35333c','#b3a5cf'],{spend}=stats()
 return ['Instagram','Facebook','Other'].map((name,i)=>{
    const total=sum(data.ads.filter(a=>a.platform===name),'spend')
    return {name,total,percent:spend?total/spend*100:0,color:palette[i]}
 }).filter(a=>a.name!=='Other'||a.total)
}
function breakdown(overview=false){
 const {spend}=stats()
 let offset=0
 const arcs=channels().map(({color,percent})=>{
   const arc=percent>0?`<circle cx="65" cy="65" r="55" stroke="${color}" pathLength="100" stroke-dasharray="${Math.max(.01,percent-(percent===100?0:1))} 100" stroke-dashoffset="-${offset}"/>`:''
   offset+=percent;return arc
 }).join('')
 return `<section class="surface block breakdown">
 ${space('Ad spend',overview?circle('nav:3','out','Open ad performance'):'')}
 <div class="donutarea">
  <div class="donut"><svg viewBox="0 0 130 130" aria-hidden="true" fill="none" stroke-width="12"><circle cx="65" cy="65" r="55" stroke="#efeeec"/>${arcs}</svg>
  <div><small>${adPeriod()}</small><b>${money(spend)}</b></div></div>
  <div class="legend">${channels().map(c=>`<div><small><i style="--dot:${c.color}"></i>${c.name}</small><strong>${money(c.total)}</strong> <span>${Math.round(c.percent)}%</span></div>`).join('')}</div>
 </div>
 <div class="row between prepaid"><span>${icon('wallet',17)} Prepaid funds</span><b>${money(data.budget.prepaid)}</b></div></section>`
}
const clientReports=()=>data.reports?.filter(r=>r.id===brand)||[]
function channelSummary(adsOnly=false){
 const summary=window.SMTReports?.highlights?.(clientReports()[0],adsOnly?['ads']:undefined)
 if(!summary)return ''
 const {dates,entries}=summary
 const target=adsOnly?'insight:ads':'nav:5'
 const label=adsOnly?'Meta Ads insights':'Channel insights'
 const sample=entries.some(c=>c.sample)
 return `<section class="surface block channel-summary${adsOnly?' ads-only':''}">
   ${space(label,action(target,(adsOnly?'Details ':'View all ')+icon('out',15),'text-link'))}
   <small class="range-stamp">${dates}${sample?' · Sample data':''}</small>
   <div class="channel-grid">${entries.map(({key,logo,name,metrics})=>{
     const rows=adsOnly?metrics:metrics.slice(0,1)
     const values=rows.map(m=>`<span><strong>${m.value}</strong><small>${m.label}</small></span>`).join('')
     const title=adsOnly?'':`<span class="channel-label">${logo}${name}${icon('out',15)}</span>`
     return action('insight:'+key,title+(values||'<small>No data for these dates</small>'),'channel-card '+key)
   }).join('')}</div></section>`
}
function insights(){
 const {spend,left,leads}=stats()
 const snapshot=[['Ad spend',money(spend)],[left<0?'Over budget':'Budget left',money(Math.abs(left))],['Leads',num(leads)],['Cost per lead',leads?money(spend/leads):'—']]
 return heading('Insights','Compare your channels and download a report for the selected dates.')+
 `<div id="analytics"></div>
 <section class="surface block monthly-ads">
   ${space('Monthly ad budget',action('nav:3','Ads &amp; spend '+icon('out',15),'text-link'))}
   <small class="range-stamp">${adPeriod()} · Monthly totals stay fixed when you change the report dates.</small>
   <div class="channel-grid">${snapshot.map(([label,value])=>`<div><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>
 </section>`
}
function overview(){
 return figures()+reminderList()+`<div class="split">${upcoming()}${breakdown(true)}</div>`+channelSummary()
}
function filters(choices){
 return `<div class="filters">${choices.map(x=>action('filter:'+x,x,filter===x?'chosen':'','aria-pressed="'+(filter===x)+'"')).join('')}</div>`
}
function calendar(){
 const items=posts().filter(p=>filter==='All'||platform(p)===filter)
 const days=[...new Set(items.map(x=>iso(x.due)))]
 if(!days.includes(day))day=''
 const dated=items.filter(p=>!day||iso(p.due)===day)
 const counts=postCounts(dated,'calendar')
 const shown=dated.filter(p=>matchesState(p,postFilter))
 return (embed?'':heading('Content calendar',founderPreview?'Read-only preview · All times in India.':'Preview upcoming posts and send feedback to SMT. All times are in India.'))+
 `<div class="toolbar">${filters(['All','Instagram','Facebook'])}
 <div class="dates">${icon('calendar',16)}<select id="day" aria-label="Filter dates"><option value="">All dates</option>${days.map(s=>`<option value="${s}" ${day===s?'selected':''}>${dueDate(s)}</option>`).join('')}</select>${icon('down',15)}</div></div>
 ${counts}
 <div class="cards">${shown.map(p=>`<article class="postcard surface">
   ${action('post:'+p.id,art(p)+`<span class="format">${social(p)}${platform(p)} · ${p.kind==='reel'?'Reel':'Post'}</span>${p.kind==='reel'?`<span class="play-button">${icon('play',22)}</span>`:''}`,'poster','aria-label="Preview '+h(p.title)+'"')}
   <div class="postcopy">${status(p)}<h3>${h(p.title)}</h3><small>${icon('clock',15)}${fmt(p.due)}</small>
   ${action('post:'+p.id,(founderPreview?'View post':p.state==='changes'?'View discussion':p.state==='review'?'Review revision':'Preview & feedback')+icon('go',16),'outline wide '+(p.state==='review'?'primary':''))}</div>
 </article>`).join('')}</div>
 ${shown.length?'':empty('No upcoming posts match this view.')}
 ${data.tools?.simulations?.length?`<section class="surface block"><h2>Completed rehearsals</h2><p class="note">These demo posts were never sent to Facebook or Instagram.</p>${data.tools.simulations.map(r=>`<p>${h(r.title)} · v${r.revision} · ${fmt(r.completed)}</p>`).join('')}</section>`:''}
 <p class="note">${founderPreview?'Read-only preview. Send internal requests from Clients on the founder dashboard.':'Only SMT can edit or publish. Requesting changes puts a post on hold until you approve the revision.'}</p>`
}
function requests(){
 const latest=p=>p.history.at(-1)
 const list=posts().filter(p=>needsReview(p)||p.history.length)
   .sort((a,b)=>Number(needsReview(b))-Number(needsReview(a))||(latest(b)?.at||0)-(latest(a)?.at||0))
 const title=founderPreview?'Client requests':'My requests'
 const open=list.filter(needsReview).length
 const headingText=open?open+' open · '+(founderPreview?'Track approvals and client feedback.':'Review a post or track your feedback.'):'No open requests.'
 const top=heading(title,headingText,action('nav:1','Calendar '+icon('out',16),'outline'))
 if(!list.length)return top+`<div class="surface block centered"><h3>No requests yet</h3><p>${founderPreview?'Client feedback will appear here.':'Open a scheduled post and choose Preview &amp; feedback to send your first request.'}</p></div>`
 const counts=postCounts(list,'requests')
 return top+counts+`<div class="thread-list">${list.filter(p=>matchesState(p,postFilter)).map(p=>{
   const last=latest(p),reminder=data.tools?.reminders?.find(r=>r.id===p.id)
   const label=p.state==='review'?(founderPreview?'View post':'Review post'):'View discussion'
   return `<article class="surface thread">${art(p)}<div>
    <div class="row between"><h3>${h(p.title)}</h3>${status(p)}</div>
    <small>${platform(p)} · Version ${p.revision} · ${fmt(p.due)}</small>
    ${reminder?`<small>${h(reminder.status)}</small>`:''}
    <p>${last?`<small>${h(last.actor)} · ${fmt(last.at)}</small>${h(last.body)}`:p.state==='review'?'Ready for approval.':'SMT is reviewing the requested changes.'}</p>
    ${action('post:'+p.id,label+icon('go',16),p.state==='review'?'primary':'outline')}</div></article>`
 }).join('')}</div>`
}
function ads(){
 const {budget,rate,spend,active}=stats(),results=data.ads.filter(a=>filter==='All'||a.status===filter)
 const total=sum(data.ads,'impressions')
 const r=data.tools?.reporting
 const source=r?.at?[r.warning,r.month,r.source,'INR','Imported '+fmt(r.at)].filter(Boolean).join(' · '):showDate(Date.now(),{month:'long',year:'numeric'})+' · Sample results in INR'
 return heading('Ads &amp; spend',h(source),action('report',icon('download')+'Export CSV','dark'))+figures()+
 `<div class="split ads-layout">${breakdown()}
 <section class="surface block budget">${space('Budget used',badge(rate+'%','neutral'))}
 <strong class="big-number">${money(spend)} <small>of ${money(budget)}</small></strong>
 <div class="meter"><div style="width:${Math.min(100,rate)}%"></div></div>
 <p>Your monthly budget tracks planned spend. Prepaid funds are confirmed separately by SMT.</p>
 <div class="row between prepaid"><span>${icon('bars',18)} Impressions</span><b>${num(total)}</b></div>
 </section></div>
 <section class="surface block advertising"><div class="toolbar">${space('Ads · '+active+' active')}${filters(['All',...new Set(data.ads.map(a=>a.status))])}</div>
 <div class="ad-row captions"><span>Advertisement</span><span>Status</span><span>Spend</span><span>Impressions</span><span>Leads</span><span>Cost per lead</span></div>
 ${results.map(a=>`<div class="ad-row"><div class="advert"><b>${h(a.ad)}</b><small>${a.platform}</small></div>
 ${badge(a.status,a.status==='Active'?'approved':a.status==='In review'?'changes':'neutral')}
 ${[['Spend',money(a.spend)],['Impressions',num(a.impressions)],['Leads',num(a.leads)],['Cost per lead',a.leads?money(a.spend/a.leads):'—']].map(([name,value])=>`<div><small>${name}</small>${value}</div>`).join('')}</div>`).join('')||empty('No ads to show.')}</section>`+channelSummary(true)+summaryPanel()
}
function billing(){
 return heading('Billing','Agency fees and receipts. Ad spend is reported separately.')+figures()+
 `<section class="surface block invoices">${space('Invoices &amp; receipts')}
 ${data.bills.map(b=>{
 const balance=b.amount-sum(b.receipts)
 return `<article class="invoice"><div class="invoice-head">
 <div class="receipt-icon">${icon('bill',22)}</div>
 <div><h3>${h(b.service)}</h3><small>${h(b.title)} · Due ${dueDate(b.due)}</small></div>
 ${badge(!balance?'Paid':balance===b.amount?'Payment due':'Partly paid',balance?'changes':'approved')}
 <div class="amount"><b>${money(b.amount)}</b><small>${money(balance)} outstanding</small></div></div>
 ${(data.tools?.adjustments||[]).filter(r=>r.invoice===b.id).map(r=>`<p class="invoice-change"><b>Revision ${r.revision} · ${dueDate(r.date)}</b> · ${money(r.before)} → ${money(r.amount)}<br>${h(r.reason)}</p>`).join('')}
 <div class="row invoice-files">
 ${action('pdfbill:'+b.id,icon('download',16)+'Invoice PDF','soft-light')}
 ${b.receipts.map((r,i)=>action('pdfreceipt:'+b.id+':'+i,icon('download',16)+'Receipt PDF · '+money(r.amount),'soft-light')).join('')}${action('doc:'+b.id,icon('download',16)+'Invoice HTML','outline')}
 ${b.receipts.map((r,i)=>action('receipt:'+b.id+':'+i,icon('download',16)+'Receipt · '+money(r.amount),'soft-light','title="Received '+dueDate(r.date)+'"')).join('')}</div>
 </article>`
 }).join('')||empty('Your invoices will appear here once issued.')}</section>`
}
function openPost(id){
 const p=data.posts.find(p=>p.id===id)
 if(!p)return
 opened=p.id
 pendingMark=null
 dialog.innerHTML=`<div class="modal-wrap">
 <div class="creative">${versionMedia(p,true)}</div>
 <article class="discussion">
 <div class="row between">${status(p)}${circle('close','close','Close preview')}</div>
 <h2 id="modal-title">${h(p.title)}</h2>
 <small class="info">${social(p)} ${platform(p)} · ${fmt(p.due)} · v${p.revision}</small>
 <p class="caption">${h(p.caption)}</p>
 ${compareVersions(p)}
 ${p.history.map(m=>`<div class="message"><b>${h(m.event)}</b><small>${h(m.actor)} · v${m.revision} · ${fmt(m.at)}${markLabel(m.mark)}</small><p>${h(m.body)}</p></div>`).join('')}
 ${markTools(p)}
 ${founderPreview?'<div class="hold">Read-only preview. To raise an internal request, select this post on the founder’s Clients tab.</div>':p.state==='changes'?'<div class="hold">SMT has your feedback. Publishing is on hold until you approve a revision.</div>':`<form id="feedback"><label>Your feedback for SMT<textarea name="message" placeholder="Suggest a change to the caption, creative or time…" required maxlength="800"></textarea></label>
 <div class="row">${p.state==='review'?action('approve',icon('check',17)+'Approve post','primary'):''}<button type="submit" class="${p.state==='review'?'outline':'primary'}">Request changes ${icon('go',17)}</button></div></form>`}
 <div class="sync error" role="alert"></div></article></div>`
 dialog.showModal()
}
function closePost(){
 if(location.hash.startsWith('#post/'))writeTabHash()
 dialog.close();dialog.innerHTML='';opened=''
}
function render(animate=false,channel){
 const item=document.activeElement?.dataset?.act
 const content=[overview,calendar,requests,ads,billing,insights][section]()
 const first=section===0
 const overlay=first?hero():''
 document.title=data.brand+' · '+tabs[section]+' | SetMyTrend'
 shell.innerHTML=`<div class="portal ${first?'home':''} ${animate?'enter':''}">
 ${header()}${overlay}
 <main class="wrap" id="view" tabindex="-1">${content}</main>
 <footer class="wrap"><span>SetMyTrend · Client portal</span><span>Local demo · Sample data</span></footer></div>`
 if(section===5)window.SMTReports.mount(clientReports(),{client:true,channel})
 if(animate&&first&&entry.hidden)typeLine($('.welcome .topline span'),$('.welcome .topline span').textContent,130)
 if(!animate&&item)Array.from(shell.querySelectorAll('[data-act]')).find(el=>el.dataset.act===item)?.focus({preventScroll:true})
 bindGallery()
}
function bindGallery(){
 const fan=$('.fan')
 if(!fan||fan.children.length<2)return
 const cards=[...fan.children],len=cards.length
 let moving=false,from=0,travel=0,suppress=false,offset=0
 function arrange(){
   cards.forEach((card,i)=>{
      const value=((i+offset)%len+len)%len-(len-1)/2
      card.style.setProperty('--pos',value)
      card.style.setProperty('--abs',Math.abs(value))
   })
 }
 fan.onpointerdown=e=>{
    from=e.clientX;travel=0;moving=true;suppress=false
 }
 fan.onpointermove=e=>{
   if(!moving)return
   travel=e.clientX-from
   if(Math.abs(travel)>8){suppress=true;fan.setPointerCapture(e.pointerId);fan.style.setProperty('--slide',travel*.5+'px')}
 }
 fan.onpointerup=()=>{
   if(!moving)return
   moving=false
   if(Math.abs(travel)>25){offset+=Math.sign(travel);arrange()}
   fan.style.setProperty('--slide','0px')
   setTimeout(()=>suppress=false,50)
 }
 fan.onpointercancel=fan.onpointerup
 fan.addEventListener('click',e=>{if(suppress)e.stopPropagation()},true)
}
function setTab(index,push=false){
 section=index;filter='All';day='';postFilter='all'
 writeTabHash(push)
}
function writeTabHash(push=false){
 if(embed)return
 const hash=routes[section]?'#'+routes[section]:''
 if(location.hash!==hash)history[push?'pushState':'replaceState'](null,'',location.pathname+location.search+hash)
}
function navigate(index,channel,selected='all'){
 setTab(index,true)
 postFilter=selected
 render(true,channel);window.scrollTo(0,0)
}
window.addEventListener('hashchange',()=>{
 if(!data||embed||location.hash.startsWith('#post/'))return
 if(dialog.dataset.busy)return
 if(dialog.open)closePost()
 if(linkedTab()!==section)navigate(linkedTab())
})
async function save(op,message){
 if(!opened||!session||dialog.dataset.busy)return
 dialog.dataset.busy='yes'
 const buttons=dialog.querySelectorAll('button')
 buttons.forEach(b=>b.disabled=true)
 try{
   await request({op,session,message,id:opened,version:data.version,mark:op==='feedback'?pendingMark:null})
   closePost();setTab(2);window.scrollTo(0,0)
   await refresh(true)
   say(op==='approve'?'Revision approved. Back on schedule.':'Change requested. Publishing is on hold.')
 }finally{delete dialog.dataset.busy;buttons.forEach(b=>b.disabled=false)}
}
function toggleMenu(open){
 if(!$('#menu'))return
 $('#menu').hidden=!open
 $('[data-act="account"]').setAttribute('aria-expanded',String(open))
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)})
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]')
 if(!e.target.closest('.user'))toggleMenu(false)
 if(e.target===dialog&&!dialog.dataset.busy){closePost();return}
 if(!b)return
 const [op,v,i]=b.dataset.act.split(':')
 if(op!=='account')toggleMenu(false)
 try{
   switch(op){
    case 'account':toggleMenu($('#menu').hidden);break
    case 'nav':navigate(Number(v),undefined,i);break
    case 'insight':navigate(5,v);break
    case 'post-filter':postFilter=v;render();break
    case 'sample':{
      const f=$('#signin')
      ticket='';f.elements.email.value=sample[v];f.elements.email.readOnly=false
      f.querySelector('button[type=submit]').innerHTML='Get demo code '+icon('go')
      f.querySelector('.error').textContent='';$('#code').innerHTML=''
      for(const el of document.querySelectorAll('.sample-buttons button'))el.classList.toggle('active',b===el)
      break
    }
    case 'reset-code':ticket='';$('#code').innerHTML='';$('#signin input').readOnly=false;$('#signin input').focus();$('#signin button[type=submit]').innerHTML='Get demo code '+icon('go');break
    case 'filter':filter=v;day='';postFilter='all';render(false);break
    case 'post':openPost(v);break
    case 'close':closePost();refresh();break
    case 'approve':await save('approve');break
    case 'logout':await request({op:'logout',session});login();break
    case 'report':downloadReport();break
    case 'monthly':case 'pdfbill':case 'pdfreceipt':await makeClientPDF(op,v,i);break
    case 'markTime':case 'clearMark':case 'centrePin':updateMark(op);break
    case 'reminder':location.hash='post/'+encodeURIComponent(v);if(!opened)followPostLink();break
    case 'receipt':case 'doc':downloadBill(v,i);break
    case 'replay':playIntro(true);break
   }
 }catch(e){if(dialog.open)dialog.querySelector('.error').textContent=e.message;else say(e.message)}
})
document.addEventListener('change',e=>{if(e.target.id==='day'){day=e.target.value;postFilter='all';render();$('#day').focus({preventScroll:true})}})
dialog.addEventListener('cancel',e=>{e.preventDefault();if(!dialog.dataset.busy)closePost()})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,send=f.querySelector('button[type=submit]'),v=Object.fromEntries(new FormData(f))
 send.disabled=true
 try{
   if(f.id==='feedback'){
     await save('feedback',v.message)
   }else if(f.id==='signin'){
     f.querySelector('.error').textContent=''
     if(ticket){await signIn(v.code)}
     else{
       const issued=await request({op:'code',email:v.email})
       ticket=issued.ticket
       f.elements.email.readOnly=true
       $('#code').innerHTML=`<div class="demo-pin"><span>Demo code</span> <b class="pin">${h(issued.code)}</b>${action('reset-code','Start over','reset-code')}</div><label>Enter your six-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></label>`
       send.innerHTML='Open portal '+icon('go');f.elements.code.focus()
     }
   }
 }catch(err){(f.querySelector('.error')||dialog.querySelector('.error')).textContent=err.message}
 finally{send.disabled=false}
})
window.addEventListener('message',e=>{if(e.source===parent&&e.origin===officeOrigin&&e.data==='smt-view-changed')refresh()})
let polling=false
async function tick(){
 if(!document.hidden&&!polling&&session){polling=true;try{await refresh()}finally{polling=false}}
}
window.addEventListener('focus',tick)
document.addEventListener('visibilitychange',tick)
setInterval(tick,1800)
async function start(){
 const pick=new URLSearchParams(location.search).get('demo')
 const email=embed?new URLSearchParams(location.hash.slice(1)).get('preview'):studioMode&&Object.hasOwn(sample,pick)&&sample[pick]
 if(!email){login();return}
 try{
   const issued=await request({op:'code',email})
   ticket=issued.ticket;await signIn(issued.code)
 }catch(err){login(err.message)}
}
start()
