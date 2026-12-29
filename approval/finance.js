function ads(){
 const spend=sum(data.ads,'spend'),left=data.budget.agreed-spend
 const colors=['#0a705f','#ba7139','#63749e']
 const channels=['Instagram','Facebook','Other'].map((name,i)=>({name,color:colors[i],spent:sum(data.ads.filter(a=>a.platform===name),'spend')}))
 return `<div class="split toolbar"><h2>Monthly advertising</h2><div class="row">${btn('report','Download monthly report')}${staff()?btn('budget','Edit budget & funds','primary'):'<small>Sample month to date · INR</small>'}</div></div>
 <div class="grid">${stat('Total spend',money(spend),'All placements',true)}${stat(left<0?'Over budget':'Budget remaining',money(Math.abs(left)),money(data.budget.agreed)+' agreed budget')}${stat('Available prepaid funds',money(data.budget.prepaid),data.budget.prepaid==null?'Awaiting verification':'Sample finance confirmation')}</div>
 <div class="box gap"><h3>Spend by platform</h3>
 <div class="bar">${channels.map(x=>`<span style="background:${x.color};width:${x.spent*100/(spend||1)}%"></span>`).join('')}</div><div class="split">${channels.filter(x=>x.spent||x.name!=='Other').map(x=>`<span><i class="legend" style="background:${x.color}"></i>${x.name} &nbsp; <b>${money(x.spent)}</b></span>`).join('')}</div></div>
 <div class="split toolbar"><h2>Ads · ${data.ads.filter(a=>a.status==='Active').length} active</h2><div class="row">${filters(['All',...new Set(data.ads.map(a=>a.status))])}${staff()?btn('ad:-1','+ Add ad'):''}</div></div>
 <div class="box scroll"><table><thead><tr><th>Advertisement</th><th>Status</th><th class="num">Spend</th><th class="num">Impressions</th><th class="num">Leads</th><th class="num">Cost / lead</th>${staff()?'<th>Controls</th>':''}</tr></thead>
 <tbody>${data.ads.map((a,i)=>filter!=='All'&&filter!==a.status?'':`<tr><td><b>${h(a.ad)}</b><br><small>${a.platform}</small></td><td>${tag(a.status,a.status==='Active'?'':'gray')}</td><td class="num">${money(a.spend)}</td><td class="num">${a.impressions.toLocaleString('en-IN')}</td><td class="num">${a.leads}</td><td class="num">${a.leads?money(a.spend/a.leads):'—'}</td>${staff()?'<td>'+btn('ad:'+i,'Edit ad')+'</td>':''}</tr>`).join('')}</tbody></table></div>
 <div class="hint">These are sample ad figures. Monthly budget remaining equals the agreed budget less spend. The prepaid amount comes from a separate finance entry. An active ad may have no recent impressions.</div>`
}
function editAd(i){
 const a=data.ads[i]||{}
 show(i===-1?'Add a sample ad':'Edit sample ad',`<form id="ad" data-id="${i}">
 ${field('name','Ad name',a.ad,'required maxlength="100"')}
 <div class="two">${select('platform','Platform',['Instagram','Facebook','Other'],a.platform)}${select('status','Status',['Active','Paused','In review','Ended'],a.status)}</div>
 ${amt('spend','Spend this month (INR)',val(a.spend))}
 <div class="two">${field('impressions','Impressions',a.impressions??0,'type="number" min="0" step="1" required')}${field('leads','Leads',a.leads??0,'type="number" min="0" step="1" required')}</div>
 ${submit('Save sample ad')}</form><p class="tip">Only the demo changes. No campaign is created or modified on Meta.</p>`)
}
function editBudget(){
 show('Ad budget and available funds',`<form id="budget">${amt('agreed','Agreed monthly budget (INR)',val(data.budget.agreed))}${amt('prepaid','Prepaid funds (INR), if verified',val(data.budget.prepaid),true)}
 <p class="tip">Leave funds blank to show “Unavailable”.</p>${submit('Update figures')}</form>`)
}
function billing(){
 const total=sum(data.bills),paid=data.bills.reduce((s,b)=>s+sum(b.receipts),0)
 return `<div class="split toolbar"><h2>Agency invoices</h2>${staff()?(data.engagements?.length===0?'<small>Win a deal in SMT to create a payment schedule first.</small>':btn('invoice','+ Issue invoice','primary')):'<small>Ad spend is shown separately.</small>'}</div>
 <div class="grid">${stat('Agency fees',money(total),'All invoices',true)}${stat('Paid',money(paid),'Confirmed by SMT')}${stat('Balance due',money(total-paid),'Agency services only')}</div>
 ${data.bills.map(b=>{const due=b.amount-sum(b.receipts);return `<article class="entry"><div class="split"><h3>${h(b.service)} · ${h(b.title)}</h3>${tag(!due?'Paid':due===b.amount?'Payment due':'Partly paid',due?'hold':'')}</div>
 <p>${money(b.amount)} · Due ${dueDate(b.due)} · ${money(due)} outstanding</p>
 <div class="row">${btn('doc:'+b.id,'Download invoice')}${b.receipts.map((r,i)=>btn('receipt:'+b.id+':'+i,'Receipt · '+money(r.amount))).join('')}${staff()&&due?btn('payment:'+b.id,'Record payment','primary'):''}</div></article>`}).join('')}
 <div class="hint">Sample invoices and receipts download to this device. No payment is collected or sent.</div>`
}
function download(name,body,type='text/plain'){
 const href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}))
 const a=document.createElement('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),5000)
}
function downloadReport(){
 const spent=sum(data.ads,'spend'),leads=sum(data.ads,'leads'),impressions=sum(data.ads,'impressions')
 const rows=[
  ['SMT ad report (fictional data)',data.brand,new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'Asia/Kolkata'})],
  ['Agreed budget (INR)',val(data.budget.agreed)],['Spend (INR)',val(spent)],
  ['Budget remaining (INR)',val(data.budget.agreed-spent)],
  ['Prepaid funds (INR)',data.budget.prepaid==null?'Unavailable':val(data.budget.prepaid)],[],
  ['Ad','Platform','Status','Spend (INR)','Impressions','Leads','Cost per lead (INR)'],
  ...data.ads.map(a=>[a.ad,a.platform,a.status,val(a.spend),a.impressions,a.leads,a.leads?Number((val(a.spend)/a.leads).toFixed(2)):'']),
  ['All ads','','',val(spent),impressions,leads,leads?Number((val(spent)/leads).toFixed(2)):'']
 ]
 const cell=v=>typeof v==='number'?v:'"'+String(v).replace(/^\s*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"'
 download('SMT-'+brand+'-sample-report.csv','\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv')
}
function downloadBill(id,i){
 const b=data.bills.find(x=>x.id===id),r=i===undefined?null:b.receipts[+i]
 const label=r?'Receipt':'Invoice'
 const body=`<!doctype html><html lang="en"><meta charset="utf-8"><title>SMT · Sample ${label}</title><style>body{max-width:680px;margin:7% auto;padding:24px;font:17px/1.6 system-ui;color:#143c32}small{color:#745328}h1{font-size:38px;letter-spacing:-1px}section{padding:20px 0;border-block:1px solid #adbfba}b{display:block;font-size:26px}</style><small>SET MY TREND &nbsp; / &nbsp; DEMO ONLY</small><h1>Sample ${label.toLowerCase()}</h1><p>${h(data.brand)}<br>${h(b.service)} · ${h(b.title)}</p><section>${r?'Received on '+dueDate(r.date):'Due '+dueDate(b.due)}<b>${money((r||b).amount)}</b>Invoice reference &nbsp; ${h(b.id)}<br>${r?'Receipt reference &nbsp; '+h(r.id):'Balance due &nbsp; '+money(b.amount-sum(b.receipts))}</section><p>Agency fees only. Meta advertising is separate.</p><small>Fictional example. This document has no payment or tax validity.</small></html>`
 download('SMT-sample-'+label+'-'+(r||b).id+'.html',body,'text/html')
}
function accessView(){
 return `<h2>Access for ${h(data.brand)}</h2><p>Only active demo contacts can open this brand’s client preview with a simulated email code.</p>
 ${data.contacts.map(c=>`<article class="entry split"><strong>${h(c.email)}</strong><div class="row">${tag(c.enabled?'Active':'Revoked',c.enabled?'':'gray')}${btn('access:'+c.email,c.enabled?'Revoke access':'Restore access')}</div></article>`).join('')}
 <form id="invite" class="box gap"><h3>Assign a sample contact</h3>${field('email','Fictional email ending in .test','','type="email" placeholder="owner@example.test" maxlength="100" required autocomplete="off"')}${submit('Assign contact')}</form>`
}
function activity(){
 return '<h2>Recent changes</h2><p>Activity for the selected sample brand during this demo.</p>'+(data.activity.map(a=>`<article class="entry"><b>${h(a.actor)} · ${fmt(a.created.replace(' ','T')+'Z')}</b><p>${h(a.detail)}</p></article>`).join('')||'<p class="hint">No changes yet.</p>')
}
function renderDecision(){
 app.innerHTML=`<div class="lead"><span class="over">Manager review</span><h1>Review the client portal proposal</h1><p>Decide whether to proceed with a one-brand pilot. This demo cannot connect an account or approve a real deployment.</p></div>
 <div class="two flow"><article class="box summary"><span class="over">Proposed scope</span><h2>What the team would control</h2>
 <ol><li><b>Brand access</b>Assign approved contacts and revoke access from SMT.</li><li><b>Scheduled content</b>Share Facebook and Instagram previews. Keep editing and publishing with SMT. Hold posts under revision.</li><li><b>Advertising</b>Show ad status, spend, leads, remaining budget and verified prepaid funds.</li><li><b>Billing</b>Publish invoices, record payments and provide receipts.</li></ol><small>After approval, configure email codes, connect SMT data and Meta accounts, verify billing, and test access boundaries before rollout.</small></article>
 <form id="decision" class="box review">${field('reviewer','Reviewer (optional)',manager.reviewer,'maxlength="100" placeholder="Name or role"')}
 ${select('decision','Recommendation',[['','Choose a recommendation'],'Proceed to a pilot','Request changes','Defer'],manager.decision)}
 <label>Comments or conditions<textarea name="notes" maxlength="2400" placeholder="What should change before connecting live accounts?">${h(manager.notes)}</textarea></label>${submit('Download review notes')}
 <p class="tip">A text file saves to this device. No decision is submitted online. Closing the demo clears unexported notes.</p></form></div>`
 $('#decision select').required=true
 $('#decision').oninput=e=>{manager[e.target.name]=e.target.value}
}
