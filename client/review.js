'use strict'
let pendingMark=null
function reminderList(){
 if(founderPreview||!data.tools.reminders.length)return ''
 return `<section class="review-reminders surface block"><div class="row between"><h2>Approvals</h2><small>${data.tools.reminders.length} waiting</small></div>${data.tools.reminders.map(p=>action('reminder:'+p.id,`<span><b>${h(p.title)}</b><small>Version ${p.revision} · ${fmt(p.due)}</small></span><span class="reminder-chip">${h(p.status)}</span>${icon('go',16)}`,'review-entry')).join('')}</section>`
}
function followPostLink(){
 if(!data||opened||!location.hash.startsWith('#post/'))return
 const item=data.posts.find(p=>encodeURIComponent(p.id)===location.hash.slice(6))
 if(item)openPost(item.id)
}
window.addEventListener('hashchange',followPostLink)
function markLabel(m){
 if(!m)return ''
 return m.time!=null?' · '+m.time.toFixed(1)+'s':' · Pin '+Math.round(m.x*100)+'% across, '+Math.round(m.y*100)+'% down'
}
function versionMedia(v,main=false){
 const current=data.posts.find(p=>p.id===opened)
 const history=current.history.filter(m=>m.revision===v.revision&&m.mark)
 const m=history.at(-1)?.mark
 const poster=assets[v.art+'.png']
 const editable=main&&!founderPreview&&current.state!=='changes'
 const pin=m?.x!=null?`<i class="image-pin" style="left:${m.x*100}%;top:${m.y*100}%"></i>`:''
 const clip=assets[v.art+'.webm']+(m?.time!=null?'#t='+m.time:'')
 return `<div class="version-media ${main?'current':''}">${v.kind==='reel'?`<video controls playsinline preload="metadata" poster="${poster}" aria-label="Reel version ${v.revision}" src="${clip}"></video>`:`<img src="${poster}" alt="Version ${v.revision} artwork" ${editable?'data-pin="yes"':''}>${pin}`}</div>`
}
function compareVersions(post){
 if(!post.versions?.length)return ''
 const originals=post.versions
 return `<details class="compare-review"><summary>Compare versions · v${originals[0].revision} to v${post.revision}</summary>
 ${originals.length>1?`<label>Compare with <select id="compare-version">${originals.map((v,i)=>`<option value="${i}">Version ${v.revision}</option>`).join('')}</select></label>`:''}
 <div class="compare-grid"><div id="compare-previous">${versionCard(originals[0],'Original')}</div><div>${versionCard(post,'Current')}</div></div></details>`
}
function versionCard(v,label){
 return `<b>${label} · v${v.revision}</b>${versionMedia(v)}<small>${fmt(v.due)}</small><p>${h(v.caption)}</p>`
}
document.addEventListener('change',e=>{
 if(e.target.id!=='compare-version')return
 const index=Number(e.target.value),post=data.posts.find(p=>p.id===opened)
 document.querySelector('#compare-previous').innerHTML=versionCard(post.versions[index],index?'Previous':'Original')
})
function markTools(post){
 if(founderPreview||post.state==='changes')return ''
 const reel=post.kind==='reel'
 return `<div class="mark-tools"><small>${reel?'Pause the Reel where you want a change.':'Tap a spot on the image to place a pin, or start in the centre.'}</small>
 <div class="row">${action(reel?'markTime':'centrePin',reel?'Mark current time':'Pin centre','soft-light')}<span id="mark-info" aria-live="polite"></span>
 <button type="button" data-act="clearMark" hidden>Clear</button></div></div>`
}
function updateMark(op,point){
 const wrap=document.querySelector('dialog .version-media.current')
 if(!wrap)return
 wrap.querySelectorAll('.image-pin').forEach(p=>p.remove())
 pendingMark=null
 if(op==='markTime'){
  const video=wrap.querySelector('video')
  video.pause()
  pendingMark={time:Math.round(video.currentTime*10)/10}
 }else if(op!=='clearMark'){
  pendingMark=point||{x:.5,y:.5}
  const pin=document.createElement('i')
  pin.className='image-pin'
  Object.assign(pin.style,{left:pendingMark.x*100+'%',top:pendingMark.y*100+'%'})
  wrap.appendChild(pin)
 }
 document.querySelector('#mark-info').textContent=markLabel(pendingMark).slice(3)
 document.querySelector('[data-act="clearMark"]').hidden=!pendingMark
}
function pinOnImage(e){
 if(!e.target.matches('dialog img[data-pin]'))return
 const b=e.target.getBoundingClientRect(),clamp=v=>Math.max(0,Math.min(1,v))
 updateMark('pin',{x:clamp((e.clientX-b.left)/b.width),y:clamp((e.clientY-b.top)/b.height)})
}
document.addEventListener('click',pinOnImage)
function reportMetrics(){
 const current=stats(),report=data.tools.report
 const pairs=[['Spend',current.spend,report.prior?.spend,true],['Impressions',sum(data.ads,'impressions'),report.prior?.impressions],['Leads',sum(data.ads,'leads'),report.prior?.leads]]
 const display=(n,currency)=>n==null?'No data':currency?'INR '+num(n/100):num(n)
 return pairs.map(([name,now,then,currency])=>({name,now:display(now,currency),previous:display(then,currency),
  delta:then?(now>then?'+':'')+((now-then)/then*100).toFixed(1)+'%':then===0?'No baseline':'No data'}))
}
function advice(){
 const {note}=data.tools.report
 if(note)return note
 const ranked=data.ads.filter(a=>a.leads&&a.spend).sort((a,b)=>a.spend/a.leads-b.spend/b.leads)
 return ranked.length?'Review lead quality for '+ranked[0].ad+' before increasing its budget. It has the lowest recorded cost per lead this month.':'Check lead tracking before increasing spend. Compare results after a full reporting period.'
}
function summaryPanel(){
 const r=data.tools.report
 return `<section class="surface block monthly-panel"><div class="row between"><h2>Monthly summary</h2>${action('monthly',icon('download',15)+' Monthly PDF','dark')}</div>
 <p>${r.month} vs ${r.previousMonth} · ${r.samplePrior?'Sample comparison':'Recorded results'}</p>
 <div class="report-metrics">${reportMetrics().map(k=>`<div><small>${k.name}</small><b>${k.now}</b><small>${k.delta} vs ${k.previous}</small></div>`).join('')}</div>
 <strong>${r.note?'SMT recommendation':'Suggested next step'}</strong><p>${h(advice())}</p>${r.links.map((url,i)=>`<a href="${h(url)}" target="_blank" rel="noreferrer">Live post ${i+1} ↗</a>`).join(' ')}</section>`
}

let pdfLoad
async function makeClientPDF(op,id,idx){
 const record=data
 if(!pdfLoad)pdfLoad=new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.src='/vendor/pdf-lib.js';s.onload=resolve;s.onerror=()=>{pdfLoad=null;reject(Error('Could not load PDF tools. Try again.'))}
  document.head.append(s)
 })
 await pdfLoad
 if(record!==data)throw Error('The report changed. Open it again.')
 const {PDFDocument,StandardFonts,rgb,PDFName,PDFString}=window.PDFLib
 const doc=await PDFDocument.create(),page=doc.addPage([595,842])
 const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold)
 const black=rgb(.1,.1,.115),grey=rgb(.34,.34,.38),soft=rgb(.96,.95,.94),white=rgb(1,1,1),pink=rgb(.99,.57,.62)
 const clean=t=>String(t).replace(/₹/g,'INR ').replace(/\s+/g,' ').replace(/[^\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018-\u201d]/g,'?')
 const write=(x,y,t,size=11,face=regular,color=black)=>page.drawText(clean(t),{x,y:842-y,size,font:face,color})
 const box=(x,y,width,height,color)=>page.drawRectangle({x,y:842-y-height,width,height,color})
 // Render untrusted text in a bounded area, retaining non-Latin captions and recommendations.
 async function prose(s,x,y,maxWidth,pts,lines){
  const canvas=document.createElement('canvas')
  canvas.width=maxWidth*3;canvas.height=lines*(pts+5)*3
  const ctx=canvas.getContext('2d')
  ctx.scale(3,3);ctx.font=pts+'px DM, sans-serif';ctx.fillStyle='#29272e'
  let buf='',n=0
  for(const word of s.replace(/\s+/g,' ').split(' ')){
   if(ctx.measureText(buf+' '+word).width>maxWidth&&buf){ctx.fillText(buf,0,pts+n*(pts+5),maxWidth);buf='';n++}
   buf+=(buf?' ':'')+word
  }
  ctx.fillText(buf,0,pts+n*(pts+5),maxWidth)
  const pic=await doc.embedPng(canvas.toDataURL())
  page.drawImage(pic,{x,y:842-y-canvas.height/3,width:maxWidth,height:canvas.height/3})
 }
 const info=record.tools.report,monthly=op==='monthly'
 const b=record.bills.find(x=>x.id===id),receipt=op==='pdfreceipt'?b.receipts[+idx]:null
 const title=monthly?'Monthly performance':receipt?'Payment receipt':'Agency invoice'
 doc.setTitle(record.brand+' | '+title);doc.setAuthor('SetMyTrend')
 box(0,0,595,151,black);write(38,37,'SETMYTREND    /    '+record.brand.toUpperCase(),11,bold,pink)
 write(38,87,title,32,bold,white);write(38,121,monthly?info.month+'    /    INR    /    IST':'Agency services    /    INR',12,regular,white)
 const inr=n=>'INR '+num(n/100)
 if(monthly){
  write(38,184,'Monthly comparison',17,bold)
  box(38,201,519,28,soft)
  ;['Metric',info.month,info.previousMonth,'Change'].forEach((s,i)=>write([48,185,326,465][i],219,s,10,bold,grey))
  reportMetrics().forEach((v,i)=>[v.name,v.now,v.previous,v.delta].forEach((s,k)=>write([48,185,326,465][k],253+30*i,s,11,k===0?bold:regular)))
  write(38,344,info.samplePrior?'Previous period uses an illustrative sample.':'Changes use the previous recorded month. Missing data is excluded.',10,regular,grey)
  const source=record.tools.reporting
  if(source?.at)write(38,360,[source.warning,source.month,source.source,'Imported '+new Date(source.at).toISOString().slice(0,16).replace('T',' ')+' UTC'].filter(Boolean).join('  /  '),10,regular,grey)
  const budget=record.budget
  write(38,386,'Budget remaining',12,bold);write(180,386,inr(budget.agreed-stats().spend),12)
  write(313,386,'Prepaid funds',12,bold);write(427,386,budget.prepaid==null?'Unverified':inr(budget.prepaid),12)
  box(38,416,519,136,rgb(1,.925,.924));write(53,439,info.note?'SMT recommendations':'Suggested next step',14,bold)
  await prose(advice(),53,452,485,10.8,6)
  write(38,589,'Live post links',16,bold)
  if(!info.links.length)write(38,615,'No live links have been added for this period.',11,regular,grey)
  const annotations=info.links.map((u,i)=>{
    const y=616+i*22
    write(38,y,(i+1)+'.  '+new URL(u).hostname+'    /    Open post',11,bold,rgb(.36,.23,.65))
    return doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[36,838-y,380,856-y],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(u.replaceAll('(','%28').replaceAll(')','%29'))}}))
  })
  if(annotations.length)page.node.set(PDFName.of('Annots'),doc.context.obj(annotations))
 }else{
  write(38,197,receipt?'Receipt reference':'Invoice reference',11,bold,grey)
  write(38,223,receipt?.id||b.id,14,bold)
  write(38,255,'Invoice '+b.id+'   /   Due '+b.due,11)
  await prose(b.service+' / '+b.title,38,288,516,16,4)
  box(38,390,519,104,soft);write(53,420,receipt?'Received on '+receipt.date:'Agency fees',12,bold)
  write(53,462,inr(receipt?.amount??b.amount),26,bold)
  write(38,545,'Total received   '+inr(sum(b.receipts,'amount')),13)
  write(38,576,'Outstanding   '+inr(b.amount-sum(b.receipts,'amount')),15,bold)
  const revision=!receipt&&record.tools.adjustments?.find(row=>row.invoice===b.id)
  if(revision){
   write(38,681,'Revision '+revision.revision+'   /   '+revision.date+'   /   Previously '+inr(revision.before),12,bold)
   await prose(revision.reason,38,701,515,12,4)
  }
  write(38,627,'Meta ad spend is separate. This demo document has no payment or tax validity.',11,regular,grey)
 }
 box(38,798,519,1,soft);write(38,818,'SetMyTrend    /    Fictional review data    /    '+record.brand,10,regular,grey)
 const url=URL.createObjectURL(new Blob([await doc.save()],{type:'application/pdf'}))
 const a=document.createElement('a');a.href=url;a.download='SMT-'+record.id+'-'+(monthly?info.month:receipt?.id||b.id)+'.pdf'
 a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
