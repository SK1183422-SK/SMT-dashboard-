'use strict'
const $=q=>document.querySelector(q), app=$('#app'), modal=$('#detail'), brandBox=$('#switch')
const solo=mode==='solo', presenter=mode!=='client'
const h=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const val=(n)=>n==null?'':n/100
const money=n=>n==null?'Unavailable':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0}).format(n/100)
const sum=(arr,key='amount')=>arr.reduce((s,y)=>s+y[key],0)
const fmt=v=>new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+' IST'
const iso=n=>new Date(n+19800000).toISOString().slice(0,16)
const dueDate=s=>new Date(s+'T12:00:00+05:30').toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'})
const names={scheduled:'Scheduled',changes:'Changes requested',review:'For approval',approved:'Approved',published:'Published in demo'}
const artNames={weave:'Handwoven throws · Reel',linen:'The linen edit · Image',studio:'Open studio · Image',coffee:'Morning brew · Reel',brew:'Slow brew · Image'}
const media=(p,video=false)=>assets[p.art+(video?'.webm':'.png')]
const platform=p=>p.platform==='instagram'?'Instagram':'Facebook'
const tag=(name,tone='')=>`<span class="tag ${tone}">${h(name)}</span>`
const state=p=>tag(names[p.state],['review','changes'].includes(p.state)?'hold':'')
const btn=(act,title,cls='')=>`<button type="button" data-action="${h(act)}" class="${cls}">${h(title)}</button>`
const stat=(name,value,note,hero=false)=>`<div class="stat ${hero?'hero':''}"><span>${h(name)}</span><strong>${h(value)}</strong><small>${h(note)}</small></div>`
const field=(name,title,value='',attr='')=>`<label>${h(title)}<input name="${name}" value="${h(value)}" ${attr}></label>`
const amt=(name,title,value='',optional=false)=>field(name,title,value,'type="number" min="0" step="0.01" max="999999999" '+(optional?'':'required'))
const select=(name,title,choices,current)=>`<label>${h(title)}<select name="${name}">${choices.map(c=>{const [key,v]=Array.isArray(c)?c:[c,c];return `<option value="${h(key)}" ${key===current?'selected':''}>${h(v)}</option>`}).join('')}</select></label>`
const area=(k,t,v='',hint='',n=800)=>`<label>${t}<textarea name="${k}" maxlength="${n}" placeholder="${h(hint)}" required>${h(v)}</textarea></label>`
const submit=t=>`<button class="primary" type="submit">${h(t)}</button><span role="alert" class="error"></span>`
const emails={oak:'meera@example.test',drift:'kabir@example.test'}
let view=mode==='panel'?'office':'client',brand='oak',data=null,session='',clientBrand='',tab='Calendar',filter='All',day='',ticket='',toast,seq=0
let manager={reviewer:'',decision:'',notes:''}
const staff=()=>view==='office'
const owner=()=>staff()||view==='decision'
const posts=()=>[...data.posts].sort((a,b)=>a.due-b.due)
const close=()=>{modal.close();modal.innerHTML=''}
const signal=s=>{clearTimeout(toast);$('#notice').textContent=s;toast=setTimeout(()=>$('#notice').textContent='',3400)}
function fail(e){const el=modal.open?$('dialog .error'):$('#app .error');if(el)el.textContent=e.message;else signal(e.message)}
function show(title,content){
 modal.className='compact'
 modal.innerHTML=`<section class="panel guide"><div class="split"><h2 id="modal-title">${h(title)}</h2>${btn('close','×','close')}</div>${content}</section>`
 modal.showModal()
}
function setView(next,section){
 view=next;filter='All';day=''
 tab=section||'Calendar'
 if(modal.open)close()
 window.scrollTo(0,0)
 return refresh(true)
}
function chrome(){
 for(const b of document.querySelectorAll('[data-view]')){
  b.hidden=mode==='panel'?b.dataset.view===view:(!presenter&&b.dataset.view!=='client')
  b.classList.toggle('active',b.dataset.view===view)
 }
 if($('[data-action=reset]'))$('[data-action=reset]').hidden=!solo
 brandBox.hidden=!presenter||view==='decision'
 brandBox.value=brand
 if($('#subtitle'))$('#subtitle').textContent=view==='decision'?'Proposal review':staff()?'Office controls':'Client portal'
}
let loading=false
async function refresh(redraw=false){
 // A background poll must never supersede a user's tab or brand change.
 if(!redraw&&loading)return
 const stamp=++seq
 chrome()
 if(view==='decision'){renderDecision();return}
 if(!staff()&&!session){login();return}
 loading=true
 try{
   const fresh=await request({op:'view',brand,session},staff())
   if(stamp!==seq)return
   if(!redraw&&data?.version===fresh.version)return
   if(!redraw&&(modal.open||document.activeElement?.matches('form input,form textarea,form select')))return
   data=fresh
   if(mode==='panel'){
     brandBox.innerHTML=data.brands.map(b=>`<option value="${h(b.id)}">${h(b.name)}</option>`).join('')
     brandBox.value=brand
     syncPreview()
   }
   render()
 }catch(e){
   if(stamp!==seq)return
   if(!staff()){session='';if(modal.open)close();login(e.message)}
   else throw e
 }finally{if(stamp===seq)loading=false}
}
async function assumedClient(){
 if(session&&clientBrand===brand)return
 session=''
 try{
  const issue=await request({op:'code',email:emails[brand]},false)
  const result=await request({op:'login',...issue},false)
  session=result.session;clientBrand=result.id
 }catch(e){signal(e.message)}
}
function login(warn=''){
 seq++;loading=false;data=null;ticket=''
 app.innerHTML=`<div class="login"><article class="intro"><div><span class="over">Set My Trend</span><h1>Your brand’s client portal</h1><p>Review posts, request changes and follow ad spend from one place.</p></div><p>For this rehearsal, use a sample address. The code appears on this page.</p></article><article><h2>Client sign-in</h2><p>Choose an invited sample contact.</p><div class="row gap">${btn('email:oak','Oak & Linen')}${btn('email:drift','Drift Coffee')}${btn('email:other','Uninvited')}</div><form id="signin">${field('email','Demo email',emails[brand],'type="email" required autocomplete="off"')}<div id="code"></div>${submit('Get demo code')}</form><small>No email is sent. Only fictional .test addresses are used.</small></article></div>`
 $('#signin .error').textContent=warn
}
function render(){
 const office=staff()
 const todo=office?data.queue.length:data.posts.filter(p=>p.state==='review').length
 const tabs=office?['Calendar','Requests','Ads & spend','Billing','Access','Activity']:['Calendar','My requests','Ads & spend','Billing']
 const lead=office?'Control this brand’s schedule, approvals, ad figures, invoices and access.':'Review upcoming content and send suggestions. SMT manages edits, publishing and budgets.'
 app.innerHTML=(mode==='panel'?
 `${!data.active?'<div class="hint warn">Inactive client. Sign-in is disabled.</div>':!data.contacts.some(c=>c.enabled)?'<div class="hint">No client has access yet. '+btn('tab:Access','Assign a contact')+'</div>':''}`:
 `<div class="split lead"><div><span class="over">${office?'SMT dashboard · Portal controls':'Client portal · '+h(data.email)}</span>
 <h1>${h(data.brand)}</h1><p>${lead}</p></div><div class="row">
 ${todo?btn('tab:'+(office?'Requests':'My requests'),todo+(office?' open requests':' awaiting approval'),'primary'):''}
 ${office?(solo?btn('as-client','Preview as client'):previewLink):btn('logout','Switch contact')}</div></div>`)+`
 <nav class="tabs" aria-label="Sections">${tabs.map(t=>btn('tab:'+t,t+(office&&t==='Requests'&&todo?' ('+todo+')':''),t===tab?'active':'')).join('')}</nav>
 <section id="content"></section>`
 $('#content').innerHTML=({'Calendar':calendar,'My requests':requests,Requests:requests,'Ads & spend':ads,Billing:billing,Access:accessView,Activity:activity})[tab]()
}
function filters(options){
 return '<div class="filters">'+options.map(x=>btn('filter:'+x,x,filter===x?'active':'')).join('')+'</div>'
}
function calendar(){
 const spend=sum(data.ads,'spend'), left=data.budget.agreed-spend
 const coming=data.posts.filter(p=>p.state!=='published').length
 const items=posts().filter(p=>filter==='All'||platform(p)===filter)
 const days=[...new Set(items.map(p=>iso(p.due).slice(0,10)))]
 if(!days.includes(day))day=''
 const selected=items.filter(p=>!day||iso(p.due).startsWith(day))
 return `<div class="grid">${stat('Upcoming content',coming,data.posts.filter(p=>['changes','review'].includes(p.state)).length+' on hold',true)}${stat('Ad spend this month',money(spend),data.ads.filter(a=>a.status==='Active').length+' active ads')}${stat(left<0?'Over budget':'Budget remaining',money(Math.abs(left)),money(data.budget.agreed)+' monthly plan')}</div>
 <div class="split toolbar"><h2>${staff()?'Publishing schedule':'Upcoming posts'}</h2><div class="select-date">${filters(['All','Instagram','Facebook'])}
 <select aria-label="Filter dates" id="day"><option value="">All dates</option>${days.map(d=>`<option value="${d}" ${day===d?'selected':''}>${dueDate(d)}</option>`).join('')}</select>
 ${staff()?btn('create','+ Schedule post','primary'):''}</div></div>
 <div class="cards">${selected.map(p=>`<article class="card"><button class="thumb" data-action="post:${p.id}" aria-label="Preview ${h(p.title)}" style="background:${({weave:'#e9ad7a',studio:'#f9d591',linen:'#c2c6ae',coffee:'#cb915f',brew:'#e1ba93'})[p.art]}"><img src="${media(p)}" alt=""><span>${p.kind==='reel'?'▶ Reel':'Image'}</span></button>
 <div class="copy"><span class="slot">${platform(p)}</span><h3>${h(p.title)}</h3><small>${fmt(p.due)}</small>${state(p)}
 ${btn('post:'+p.id,staff()?(p.state==='changes'?'Revise post':'Manage post'):p.state==='review'?'Review revision':'Preview & feedback',p.state==='review'||p.state==='changes'?'primary':'')}</div></article>`).join('')}</div>
 ${selected.length?'':'<p>No posts for this selection.</p>'}
 <div class="hint">${staff()?'Only SMT can schedule or publish. Editing a scheduled post creates a new version for the client to review.':'Use Preview & feedback to request a change. The post stays on hold until you approve the latest version.'}</div>`
}
function requests(){
 const rows=posts().filter(p=>p.history.length).sort((a,b)=>b.history.at(-1).at-a.history.at(-1).at)
 return `<h2>${staff()?'Requests for '+h(data.brand):'My requests'}</h2>
 ${rows.map(p=>`<div class="entry"><div class="split"><h3>${h(p.title)}</h3>${state(p)}</div><p>${h(p.history.at(-1).body)}</p>
 <div class="split"><small>Version ${p.revision} · ${fmt(p.history.at(-1).at)}</small>${btn('post:'+p.id,staff()&&p.state==='changes'?'Revise post':p.state==='review'&&!staff()?'Review revision':'View discussion','primary')}</div></div>`).join('')||
 '<div class="box gap"><h3>No feedback yet</h3><p>Requests will appear here when a client comments on a scheduled post.</p><div class="row gap">'+btn('tab:Calendar','View calendar')+'</div></div>'}
 ${staff()?data.queue.filter(x=>x.brand!==brand).map(x=>`<div class="entry split"><b>${h(x.name)} · ${h(x.title)}</b>${btn('queue:'+x.brand,'Switch brand')}</div>`).join(''):''}
 ${solo&&rows.length?'<div class="hint">'+btn(staff()?'as-client':'as-staff',staff()?'Review as client →':'Continue in SMT office →')+'</div>':''}`
}
function postDetail(id){
 const p=data.posts.find(p=>p.id===id)
 if(!p)throw Error('Post unavailable.')
 const response=staff()?p.state==='published'?'':`<div class="row space">${btn('edit:'+id,p.state==='changes'?'Prepare revision':'Edit schedule','primary')}${['approved','scheduled'].includes(p.state)?btn('publish:'+id,'Simulate publishing'):''}</div>`:
 p.state==='changes'?'<div class="hint">SMT has your feedback. Publishing is on hold.</div>':
 `<form id="feedback" data-id="${id}">${area('message','Your feedback for SMT','','Suggest a new caption, visual or time…')}
 <div class="row">${p.state==='review'?btn('approve:'+id,'Approve revision','primary'):''}<button type="submit" class="${p.state==='review'?'':'primary'}">Request changes</button></div></form>`
 modal.className=''
 modal.innerHTML=`<div class="modal"><div class="media">${p.kind==='reel'?`<video controls playsinline preload="metadata" poster="${media(p)}" src="${media(p,true)}" aria-label="Sample Reel"></video>`:`<img src="${media(p)}" alt="${h(p.title)}">`}</div>
 <article class="panel"><div class="split">${state(p)}${btn('close','×','close')}</div>
 <h2 id="modal-title">${h(p.title)}</h2><small>${platform(p)} · ${fmt(p.due)} · v${p.revision}</small><p>${h(p.caption)}</p>
 ${p.history.map(m=>`<div class="note"><b>${h(m.event)}</b><small>${h(m.actor)} · v${m.revision} · ${fmt(m.at)}</small>${h(m.body)}</div>`).join('')}
 ${response}<span role="alert" class="error"></span></article></div>`
 modal.showModal()
}
function editPost(id){
 const p=data.posts.find(x=>x.id===id),editing=!!p
 const library=brand==='oak'?['weave','linen','studio']:['coffee','brew']
 const when=iso(Date.now()+86400000)
 show(editing?'Revise '+p.title:'Schedule a post',`<form id="${editing?'revise':'create'}" data-id="${id||''}">
 ${p?.state==='changes'?'<div class="hint warn">'+h(p.history.at(-1).body)+'</div>':''}
 ${editing?'':field('title','Post title','','maxlength="90" required')}
 <div class="two">${select('platform','Channel',[['instagram','Instagram'],['facebook','Facebook']],p?.platform)}${select('art','Sample creative',library.map(k=>[k,artNames[k]]),p?.art)}</div>
 ${area('caption','Caption',p?.caption,'Write the post caption',1500)}
 ${field('due','Publish time · India',editing?iso(p.due):when,'type="datetime-local" required')}
 ${editing?area('message','Reply to the client','','What changed?'):''}
 ${submit(editing?'Send revision':'Add to calendar')}</form>`)
}
