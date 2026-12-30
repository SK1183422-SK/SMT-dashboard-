function download(name,body,type='text/plain'){
 const href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}))
 const a=document.createElement('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),5000)
}
function downloadReport(){
 const spent=sum(data.ads,'spend'),leads=sum(data.ads,'leads'),impressions=sum(data.ads,'impressions')
 const rows=[
  ['SMT ad report (fictional data)',data.brand,new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'Asia/Kolkata'})],
  ...(data.tools?.reporting?.at?[['Reporting period',data.tools.reporting.month],['Source',data.tools.reporting.source],['Last import (UTC)',new Date(data.tools.reporting.at).toISOString()]]:[]),
  ['Agreed budget (INR)',val(data.budget.agreed)],['Spend (INR)',val(spent)],
  ['Budget remaining (INR)',val(data.budget.agreed-spent)],
  ['Prepaid funds (INR)',data.budget.prepaid==null?'Unavailable':val(data.budget.prepaid)],[],
  ['Ad','Platform','Status','Spend (INR)','Impressions','Leads','Cost per lead (INR)'],
  ...data.ads.map(a=>[a.ad,a.platform,a.status,val(a.spend),a.impressions,a.leads,a.leads?Number((val(a.spend)/a.leads).toFixed(2)):'']),
  ['All ads','','',val(spent),impressions,leads,leads?Number((val(spent)/leads).toFixed(2)):''],[],
  ['By placement','Spend (INR)','Impressions','Leads'],
  ...channels().map(channel=>{
    const ads=data.ads.filter(a=>a.platform===channel.name)
    return [channel.name,val(channel.total),sum(ads,'impressions'),sum(ads,'leads')]
  })
 ]
 const cell=v=>typeof v==='number'?v:'"'+String(v).replace(/^\s*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"'
 download('SMT-'+brand+'-'+iso(Date.now()).slice(0,7)+'-sample-report.csv','\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv')
}
function downloadBill(id,i){
 const b=data.bills.find(x=>x.id===id),r=i===undefined?null:b.receipts[+i]
 const label=r?'Receipt':'Invoice'
 const latest=!r&&data.tools?.adjustments?.find(item=>item.invoice===b.id)
 const body=`<!doctype html><html lang="en"><meta charset="utf-8"><title>SMT · Sample ${label}</title><style>body{max-width:680px;margin:7% auto;padding:24px;font:17px/1.6 system-ui;color:#181719}small{color:#a33143}h1{font-size:38px;letter-spacing:-1px}section{padding:20px 0;border-block:1px solid #adbfba}b{display:block;font-size:26px}</style><small>SET MY TREND &nbsp; / &nbsp; DEMO ONLY</small><h1>Sample ${label.toLowerCase()}</h1><p>${h(data.brand)}<br>${h(b.service)} · ${h(b.title)}</p><section>${r?'Received on '+dueDate(r.date):'Due '+dueDate(b.due)}<b>${money((r||b).amount)}</b>Invoice reference &nbsp; ${h(b.id)}<br>${r?'Receipt reference &nbsp; '+h(r.id):'Balance due &nbsp; '+money(b.amount-sum(b.receipts))}</section>${latest?`<p>Revision ${latest.revision} · ${dueDate(latest.date)} · Previously ${money(latest.before)}<br>${h(latest.reason)}</p>`:''}<p>Agency fees only. Meta advertising is separate.</p><small>Fictional example. This document has no payment or tax validity.</small></html>`
 download('SMT-sample-'+label+'-'+(r||b).id+'.html',body,'text/html')
}
