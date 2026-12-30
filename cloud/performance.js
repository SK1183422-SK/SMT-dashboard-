'use strict'
window.SMTReports=(()=>{
 const names={instagram:'Instagram',facebook:'Facebook',youtube:'YouTube',ads:'Meta Ads'}
 const paths={
  instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.5" r=".6"/>',
  facebook:'<path d="M14 22v-9h3l.5-4H14V7c0-1 .5-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v9" fill="currentColor" stroke="none"/>',
  youtube:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3Z" fill="currentColor"/>',
  ads:'<path d="M12 12C9 7 8 5 6 5 2 5-1 19 4 19c3 0 5-5 8-9 3-4 4-5 6-5 4 0 7 14 2 14-3 0-5-3-8-7Z"/>'
 }
 const labels={views:'Views',reach:'Accounts reached',viewers:'Unique viewers',interactions:'Interactions',visits:'Profile visits',follows:'New follows',unfollows:'Unfollows',clicks:'Link clicks',growth:'Net follows',organicViews:'Organic views',paidViews:'Paid views',followers:'Total followers',engaged:'Engaged views',watchHours:'Watch hours',seconds:'Avg. view duration',subscribers:'Net subscribers',likes:'Likes',shares:'Shares',comments:'Comments',retention:'Average viewed',ctr:'Thumbnail CTR',subscribersTotal:'Total subscribers',spend:'Ad spend',chats:'Conversations',cost:'Cost per chat',impressions:'Impressions',instagramSpend:'Instagram spend',facebookSpend:'Facebook spend',frequency:'Frequency',cpc:'Cost per link click',cpm:'Cost per 1,000 impressions'}
 const keys={
   instagram:['views','reach','interactions','follows','visits','clicks','growth','followers','organicViews','paidViews','unfollows'],
   facebook:['views','viewers','interactions','follows','visits','clicks','growth','followers','organicViews','paidViews','unfollows'],
   youtube:['views','engaged','watchHours','subscribers','seconds','retention','likes','shares','comments','ctr','subscribersTotal'],
   ads:['spend','chats','cost','reach','impressions','clicks','instagramSpend','facebookSpend','frequency','cpc','cpm']
 }
 const money=['spend','cost','instagramSpend','facebookSpend','cpc','cpm']
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const fmt=(k,n)=>n==null?'—':money.includes(k)?'₹'+n.toLocaleString('en-IN',{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2}):k==='seconds'?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):n.toLocaleString('en-IN',{maximumFractionDigits:2})+(['retention','ctr'].includes(k)?'%':'')
 const stamp=(s,offset=0,year=false)=>new Date(Date.parse(s)+offset*86400000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',...(year?{year:'numeric'}:{})})
 const range=(a,b)=>a===b?stamp(b,0,true):stamp(a,0,a.slice(0,4)!==b.slice(0,4))+' – '+stamp(b,0,true)
 const expand=n=>({...n,growth:n?.follows!=null&&n.unfollows!=null?n.follows-n.unfollows:null,cost:n?.chats&&n.spend!=null?n.spend/n.chats:null,cpm:n?.impressions&&n.spend!=null?n.spend*1000/n.impressions:null})
 const logo=k=>`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[k]}</svg>`
 let brand,channel='instagram',start,end,mode,context,reportSet
 try{
   const saved=JSON.parse(sessionStorage.getItem('smt-report-range'))
   if(typeof saved?.mode==='string'&&ReportRange.valid(saved.start,saved.end))({start,end,mode}=saved)
 }catch{}
 const ctl=(name,entries,value)=>`<select aria-label="${name}" data-dimension="${name}">${entries.map(([k,v])=>`<option value="${esc(k)}" ${value===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`
 function metric(k,n,prev){
   const value=n[k],prior=prev[k]
   const delta=prior>0?(value-prior)/prior*100:null
   const change=delta==null?'':`<em class="${delta===0?'':(delta>0)!==['cost','cpc','cpm','unfollows','spend'].includes(k)?'pos':'neg'}">${delta>0?'+':''}${delta.toFixed(1)}%</em>`
   return `<div class="rp-number"><span>${k==='visits'&&channel==='facebook'?'Page visits':labels[k]}</span><strong>${fmt(k,value)}</strong>${prior!=null?`<small>${change} previous ${fmt(k,prior)}</small>`:''}</div>`
 }
 function trend(row){
   const key=channel==='ads'?'spend':'views'
   const series=ReportRange.series(row,channel,start,end)
   if(!series)return ''
   const {label,points:bins}=series,max=Math.max(1,...bins.map(r=>r.v))
   const points=bins.map(({v},i)=>[35+i*530/(bins.length-1),130-105*v/max])
   const path='M'+points.map(a=>a.join(' ')).join(' L')
   const text=r=>r.a===r.b?stamp(r.a):stamp(r.a)+' – '+stamp(r.b)
   const short=r=>label==='Monthly'?stamp(r.a).slice(-3):text(r)
   return `<section class="rp-panel rp-chart"><div class="rp-chart-head"><h3>${label} ${key==='spend'?'ad spend':'views'}</h3>
    <output>${text(bins.at(-1))} · ${fmt(key,bins.at(-1).v)}</output></div>
    <div class="rp-graph">
     <svg class="rp-plot" viewBox="0 0 600 144" aria-hidden="true" preserveAspectRatio="none">
     <defs><linearGradient id="smt-fill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".19"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
     ${[25,78,130].map(y=>`<path d="M0 ${y} H600" stroke="#e9e7e5" stroke-dasharray="5 5"/>`).join('')}
     <path d="${path} V140 H35 Z" fill="url(#smt-fill)"/><path d="${path}" stroke="currentColor" stroke-width="3" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
     </svg>
     ${bins.map((r,i)=>`<button type="button" class="rp-point" aria-label="${text(r)} · ${fmt(key,r.v)}" style="left:${points[i][0]/6}%;width:${Math.min(10,88/(points.length-1))}%;--height:${points[i][1]/1.44}%"></button>`).join('')}
    </div>
    <div class="rp-weeks" style="grid-template-columns:repeat(${Math.min(4,bins.length)},1fr)">${bins.filter((_,i)=>bins.length<=4||[0,Math.round((bins.length-1)/3),Math.round((bins.length-1)*2/3),bins.length-1].includes(i)).map(r=>`<div><b>${fmt(key,r.v)}</b><span>${short(r)}</span></div>`).join('')}</div></section>`
 }
 function ranking(row){
   if(!row.top?.length)return ''
   const ads=channel==='ads',metric=ads?'chats':'views'
   return `<section class="rp-panel"><h3>${ads?'Top ads by conversations':channel==='youtube'?'Top videos by views':'Top content by views'}</h3>
    ${row.lifetimeTop?'<small>Lifetime views of posts published in this period</small>':''}
    ${row.top.slice(0,3).map((item,i)=>{
     const detail=ads?item.spend!=null?(item.chats?fmt('cost',item.spend/item.chats)+' per chat':fmt('spend',item.spend)+' spent'):'':item.subscribers!=null?fmt('subscribers',item.subscribers)+' net subscribers':item.follows!=null?fmt('follows',item.follows)+' follows':item.interactions!=null?fmt('interactions',item.interactions)+' interactions':item.watchHours!=null?fmt('watchHours',item.watchHours)+' watch hours':''
     return `<div class="rp-rank"><span>0${i+1}</span><div><b>${esc(item.title)}</b><small>${detail}</small></div><strong>${fmt(metric,item[metric])}</strong></div>`
    }).join('')}</section>`
 }
 function reportInfo(channel,row){
   const n=expand(row.totals),prev=expand(row.previous),list=keys[channel].filter(k=>n[k]!=null)
   const extra=list.slice(4).map(k=>[channel==='facebook'&&k==='visits'?'Page visits':labels[k],fmt(k,n[k])])
   if(row.source)extra.push([channel==='ads'?'Top placement':'Top source',row.source+(row.share!=null?' · '+row.share+'%':'')])
   if(row.city)extra.push(['Top city',row.city])
   if(row.age)extra.push(['Largest age group',row.age])
   const time=row.updated?new Date(row.updated).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' IST':''
   return {n,prev,list,extra,time}
 }
 function main(row){
   const {n,prev,list,extra,time}=reportInfo(channel,row)
   return `<div class="rp-stamp"><span>${row.kind==='Sample'?'Illustrative data':row.kind==='API'?'Fetched from '+names[channel]:row.kind==='Combined'?'From saved results':'Imported report'}${time?' · '+time:''}</span>
    ${list.some(k=>prev[k]!=null)?'<span>Compared with '+range(ReportRange.offset(start,-ReportRange.days(start,end)),ReportRange.offset(start,-1))+'</span>':''}</div>
    <section class="rp-summary">${list.slice(0,4).map(k=>metric(k,n,prev)).join('')}</section>
    <div class="rp-split">${trend(row)}${ranking(row)}</div>
    ${extra.length?`<details class="rp-panel"><summary>${channel==='ads'?'Delivery & costs':'Audience & engagement'}</summary><div class="rp-more">${extra.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div></details>`:''}
    ${channel==='ads'?'<p class="rp-fine">Conversations count messaging starts. Sales and qualified leads are tracked separately.</p>':''}`
 }
 function options(item){
   const saved=item.periods.filter(p=>!Object.values(p.channels).some(r=>r.kind==='Sample'))
   return [...ReportRange.presets(),...saved.map(p=>['saved:'+p.start+':'+p.end,'Saved · '+range(p.start,p.end),p.start,p.end]),['custom','Custom dates…']]
 }
 function choose(next,from,to){
   mode=next;start=from;end=to
   try{sessionStorage.setItem('smt-report-range',JSON.stringify({mode,start,end}))}catch{}
   draw()
 }
 function custom(){
   const box=document.createElement('dialog')
   box.className='rp-dialog rp-range'
   box.setAttribute('aria-labelledby','pick-dates')
   const now=ReportRange.today()
   box.innerHTML=`<h2 id="pick-dates">Custom date range</h2><p>Include both dates. Choose up to 366 days.</p>
   <form><div class="rp-inputs"><label>Start date<input name="from" type="date" required min="2000-01-01" max="${now}" value="${start}"></label>
   <label>End date<input name="to" type="date" required min="2000-01-01" max="${now}" value="${end}"></label></div>
   <div class="error" role="alert"></div><div class="tools"><button type="button" class="outline">Cancel</button>
   <button type="submit" class="primary">Apply dates</button></div></form>`
   document.body.appendChild(box)
   box.querySelector('button').onclick=()=>box.close()
   box.onclose=()=>{box.remove();document.querySelector('.rp-calendar')?.focus({preventScroll:true})}
   box.querySelector('form').onsubmit=e=>{
     e.preventDefault();e.stopPropagation()
     const {from,to}=e.currentTarget.elements
     if(!ReportRange.valid(from.value,to.value)){
       box.querySelector('.error').textContent=from.value>to.value?'End date must be on or after the start date.':'Select a period of up to 366 days ending by today.'
       return
     }
     box.close()
     choose('custom',from.value,to.value)
   }
   box.showModal()
 }
 function selectedPeriod(item,client=false){
   const periods=options(item),now=ReportRange.today()
   if(!mode){
     const first=item.periods[0]
     mode=periods.find(p=>p[0].startsWith('saved:'))?.[0]||(client&&first?.channels.ads?.ledgerEnd?'month':'28')
     if(first&&!first.channels[channel])channel=Object.keys(first.channels)[0]||channel
   }
   const preset=periods.find(p=>p[0]===mode)
   if(preset?.[2]){start=preset[2];end=preset[3]}
   if(!ReportRange.valid(start,end)){mode='28';start=ReportRange.offset(now,-28);end=ReportRange.offset(now,-1)}
   if(!preset)mode='custom'
   return {periods,now}
 }
 // Overview and Ads use the same calendar, missing-data rules and formatting as Insights.
 function highlights(item,channels=Object.keys(names)){
   if(!item)return
   selectedPeriod(item,true)
   return {dates:range(start,end),entries:channels.map(key=>{
     const row=ReportRange.report(item,key,start,end)
     const totals=expand(row?.totals)
     const measures=keys[key].filter(k=>totals[k]!=null).slice(0,4)
     return {key,name:names[key],logo:logo(key),sample:row?.kind==='Sample',
       metrics:measures.map(k=>({key:k,label:labels[k],value:fmt(k,totals[k])}))}
   })}
 }
 function draw(){
   const root=document.getElementById('analytics')
   if(!root)return
   if(!reportSet.length){root.innerHTML='<p class="rp-panel">No assigned client reports yet.</p>';return}
   const item=reportSet.find(r=>r.id===brand)||reportSet[0]
   brand=item.id
   const {periods,now}=selectedPeriod(item,context.client)
   const row=ReportRange.report(item,channel,start,end)
   const n=ReportRange.days(start,end)
   root.className='rp'
   root.dataset.source=channel
   root.innerHTML=`<div class="rp-tools"><div>${context.client?'':reportSet.length===1?`<b>${esc(item.name)}</b>`:ctl('Client',reportSet.map(r=>[r.id,r.name]),brand)}
     ${ctl('Date range',periods,mode)}
     <button type="button" class="rp-calendar" aria-label="Choose custom dates, ${range(start,end)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18"/></svg>${range(start,end)}</button>
     <span>${n} day${n===1?'':'s'} · IST${end===now?' · Today so far':''}</span></div>
     <div class="rp-actions">${item.sources?'<button type="button" class="rp-update">Update data ↗</button>':''}
       <button type="button" class="rp-pdf" title="Download Instagram, Facebook, YouTube and Meta Ads in one report" ${exporting?'disabled':''}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>
        <span>${exporting?'Preparing PDF…':'Download PDF'}</span></button>
     </div></div>
     <div class="rp-export-status" role="status" aria-live="polite"></div>
     <div class="rp-tabs" role="group" aria-label="Reporting channel">${Object.keys(names).map(k=>`<button type="button" aria-pressed="${channel===k}" data-source="${k}">${logo(k)}${names[k]}</button>`).join('')}</div>
     ${row?main(row):`<div class="rp-panel"><h3>${names[channel]}</h3><p>No matching report for this period.</p><small>Choose a saved range${item.sources?' or load data for these dates':''}. Only complete reporting periods are shown.</small></div>`}`
   root.onchange=e=>{
     const el=e.target
     if(el.dataset.dimension==='Client'){brand=el.value;draw()}
     if(el.dataset.dimension==='Date range'){
       if(el.value==='custom'){el.value=mode;custom();return}
       const [key,,a,b]=periods.find(x=>x[0]===el.value)
       choose(key,a,b)
     }
     root.querySelector('[data-dimension="'+el.dataset.dimension+'"]')?.focus({preventScroll:true})
   }
   const point=el=>{if(el?.matches('.rp-point'))root.querySelector('output').textContent=el.getAttribute('aria-label')}
   root.onfocusin=root.onpointerover=e=>point(e.target)
   root.onclick=e=>{
     const button=e.target.closest('button')
     if(!button)return
     if(button.dataset.source){
       channel=button.dataset.source
       draw()
       root.querySelector('[aria-pressed=true]').focus({preventScroll:true})
     }else if(button.classList.contains('rp-update'))update(item)
     else if(button.classList.contains('rp-calendar'))custom()
     else if(button.classList.contains('rp-pdf'))downloadReportPDF(item.id,start,end,context.client)
     else point(button)
   }
 }
 let exporting=false
 async function downloadReportPDF(id,from,to,client){
   if(exporting)return
   const setBusy=busy=>{
     exporting=busy
     const button=document.querySelector('#analytics .rp-pdf')
     if(button){
       button.disabled=busy
       button.querySelector('span').textContent=busy?'Preparing PDF…':'Download PDF'
     }
   }
   const message=text=>{
     const out=document.querySelector('#analytics .rp-export-status')
     if(out)out.textContent=text
   }
   setBusy(true)
   message('')
   try{
     // Recheck the current session and assignment. The click fixes the client and inclusive dates.
     const response=await fetch(client?'client-action'+location.search:'view',client?{
       method:'POST',headers:{'Content-Type':'application/json'},body:'{"op":"view"}',cache:'no-store'
     }:{cache:'no-store'})
     if(!response.ok){
       message(response.status===401?'Sign in again to download this report.':'Could not refresh the report. Please try again.')
       return
     }
     const item=(await response.json()).reports?.find(r=>r.id===id)
     if(!item){message('You no longer have access to this client. Refresh your dashboard.');return}
     const channels=Object.entries(names).map(([key,name])=>{
       const row=ReportRange.report(item,key,from,to)
       if(!row)return {key,name,missing:true}
       const {n,prev,list,extra,time}=reportInfo(key,row)
       const metrics=list.slice(0,4).map(k=>({
         name:key==='facebook'&&k==='visits'?'Page visits':labels[k],
         value:fmt(k,n[k]),previous:prev[k]!=null?fmt(k,prev[k]):null,
         delta:prev[k]>0?(n[k]-prev[k])/prev[k]*100:null
       }))
       const trend=ReportRange.series(row,key,from,to)
       const bins=trend?.points.map(p=>({date:range(p.a,p.b),value:p.v,text:fmt(key==='ads'?'spend':'views',p.v)}))
       const top=(row.top||[]).slice(0,3).map(r=>({title:r.title,value:key==='ads'?fmt('chats',r.chats):fmt('views',r.views)}))
       return {key,name,metrics,extra,top,lifetime:row.lifetimeTop,bins,interval:trend?.label,kind:row.kind,time}
     })
     if(channels.every(c=>c.missing)){
       message('No channel has complete data for these dates. Select a saved range to download a report.')
       return
     }
     const length=ReportRange.days(from,to)
     const {makePerformancePDF}=await import('/report-pdf.js')
     const bytes=await makePerformancePDF({name:item.name,channels,period:range(from,to),length,partial:to===ReportRange.today(),
       previous:range(ReportRange.offset(from,-length),ReportRange.offset(from,-1))})
     if(brand!==id||from!==start||to!==end||!document.querySelector('#analytics .rp-pdf')){
       message('Selection changed. Download the report for the current selection.')
       return
     }
     const link=document.createElement('a')
     const slug=item.name.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,65)||id
     link.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}))
     link.download='SMT-'+slug+'-'+from+'-to-'+to+'.pdf'
     document.body.appendChild(link);link.click();link.remove()
     setTimeout(()=>URL.revokeObjectURL(link.href),60000)
     const missing=channels.filter(c=>c.missing).map(c=>c.name)
     if(missing.length)message('PDF prepared. No complete data for '+missing.join(', ')+'.')
   }catch{message('The PDF could not be prepared. Check your connection and try again.')}
   finally{setBusy(false)}
 }
 function mount(rows,options={}){
   context=options
   reportSet=rows||[]
   if(Object.hasOwn(names,options.channel))channel=options.channel
   draw()
 }

 function update(item){
   const dialog=document.createElement('dialog'),source=item.sources[channel]
   dialog.className='rp-dialog'
   const now=ReportRange.today()
   const revision=context.version
   const ref=context.accounts?.[item.id]?.[{instagram:'instagram',facebook:'page',youtube:'youtube',ads:'account'}[channel]]
   document.body.appendChild(dialog)
   dialog.innerHTML=`<div class="line"><h2>${names[channel]} report</h2><button type="button" class="outline" data-cancel>Close</button></div>
   <p>${esc(item.name)} · Select the first and last day of the report.</p>
   ${source.mapped?`<form>
     <div class="rp-inputs"><label>Period starting<input type="date" name="start" required min="2000-01-01" max="${now}" value="${start}"></label>
     <label>Period ending<input type="date" name="end" required min="2000-01-01" max="${now}" value="${end}"></label></div>
     <p>${source.ready?'Fetch authorized figures or import a report.':'An API connection has not been configured. Import a report to review these metrics.'}</p>
     <button type="button" class="outline" data-template>Download JSON template</button>
     <label>Completed report<input type="file" name="upload" accept=".json,application/json"></label>
     <small>Use test figures only. Saving replaces this channel for the selected period. Sample results disappear once a report is saved.</small>
     <div class="error" role="alert"></div>
     <div class="tools"><button type="submit" class="${source.ready?'outline':'primary'}" value="saveReport">Import report</button>
     ${source.ready?'<button type="submit" class="primary" value="fetchReport">Fetch from '+names[channel]+'</button>':''}</div>
   </form>`:`<p>Open <a href="#meta-ads" data-map>Meta ads → Map accounts</a> and add the matching ${names[channel]} account ID first.</p>`}`
   dialog.querySelector('[data-cancel]').onclick=()=>dialog.close()
   dialog.querySelector('[data-map]')?.addEventListener('click',()=>dialog.close())
   dialog.onclose=()=>dialog.remove()
   dialog.showModal()
   if(!source.mapped)return
   const form=dialog.querySelector('form')
   form.querySelector('[data-template]').onclick=()=>{
     const totals=Object.fromEntries(keys[channel].filter(k=>!['cost','cpm','growth'].includes(k)).map(k=>[k,null]))
     if(!ReportRange.valid(form.elements.start.value,form.elements.end.value)){form.querySelector('.error').textContent='Choose an ordered range of 1 to 366 days ending by today.';return}
     const template={channel,account:ref,start:form.elements.start.value,end:form.elements.end.value,...(channel==='ads'?{currency:'INR'}:{}),totals,previous:{...totals},daily:{[channel==='ads'?'spend':'views']:null},top:[],city:null,age:null,source:null,share:null}
     const link=document.createElement('a')
     link.href=URL.createObjectURL(new Blob([JSON.stringify(template,null,2)],{type:'application/json'}))
     link.download=brand+'-'+channel+'-'+template.start+'-'+template.end+'.json';link.click()
     setTimeout(()=>URL.revokeObjectURL(link.href),10000)
   }
   form.onsubmit=async e=>{
     e.preventDefault();e.stopPropagation()
     const op=e.submitter?.value||'saveReport'
     const out=form.querySelector('.error')
     const payload={op,version:revision,brand:item.id,channel,start:form.elements.start.value,end:form.elements.end.value}
     dialog.querySelectorAll('button').forEach(el=>el.disabled=true)
     out.textContent=op==='fetchReport'?'Fetching results…':'Checking file…'
     try{
       if(op==='saveReport'){
         const file=form.elements.upload.files[0]
         if(!file||file.size>60000)throw Error('Choose a completed JSON report under 60 KB.')
         payload.report=JSON.parse(await file.text())
       }
       const response=await fetch('change',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
       const body=await response.json()
       if(!response.ok)throw Error(body.error||'Report could not be saved.')
       choose('saved:'+payload.start+':'+payload.end,payload.start,payload.end)
       dialog.close()
       await context.refresh()
     }catch(err){out.textContent=err instanceof SyntaxError?'Check the JSON format.':err.message}
     finally{dialog.querySelectorAll('button').forEach(el=>el.disabled=false)}
   }
 }
 if(document.documentElement.hasAttribute('data-employee')){
   const publicDemo=document.documentElement.hasAttribute('data-public')
   const exit=document.getElementById('exit')
   exit.innerHTML=publicDemo?'<a href="/demo/" class="outline">Public demo</a>':'<button class="outline">Sign out</button>'
   if(!publicDemo)exit.querySelector('button').onclick=async()=>{
     await fetch('logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
     location.replace('/')
   }
   let version
   const poll=async()=>{
     try{
       const r=await fetch('view')
       if(r.status===401){location.replace('/');return}
       if(!r.ok)throw Error()
       const data=await r.json()
       if(version!==data.version)mount(data.reports)
       version=data.version
     }catch{
       version=undefined
       document.getElementById('analytics').textContent='Reports unavailable. Retrying…'
     }finally{setTimeout(poll,8000)}
   }
   poll()
 }
 return {mount,highlights}
})()
