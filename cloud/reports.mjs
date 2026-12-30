// Only normalized, brand-scoped results are exposed to the UI. No account IDs in report payloads.
const reportFields={
 instagram:['views','reach','interactions','visits','follows','unfollows','clicks','organicViews','paidViews','followers'],
 facebook:['views','viewers','interactions','visits','follows','unfollows','clicks','organicViews','paidViews','followers'],
 youtube:['views','engaged','watchHours','subscribers','seconds','likes','comments','shares','ctr','retention','subscribersTotal'],
 ads:['spend','chats','reach','impressions','clicks','instagramSpend','facebookSpend','frequency','cpc']
}
const assetField={instagram:'instagram',facebook:'page',ads:'account',youtube:'youtube'}
const employeeIds=Object.values(members).flat().map(id=>'employee-'+id)
const staffAccount=id=>roles.includes(id)||employeeIds.includes(id)
const reportNumber=(n,field)=>{
 if(!Number.isFinite(n)||Math.abs(n)>1e12||n<0&&field!=='subscribers')throw Error('Invalid value for '+field+'.')
 if(['retention','ctr','share'].includes(field)&&n>100)throw Error('Percentages must be between 0 and 100.')
 if(!['retention','ctr','share','watchHours','seconds','spend','instagramSpend','facebookSpend','frequency','cpc'].includes(field)&&!Number.isSafeInteger(n))throw Error('Enter a whole number for '+field+'.')
 return n
}
function reportText(value){
 if(typeof value!=='string'||!value.trim()||value.length>100)throw Error('Use a title of 1 to 100 characters.')
 return value.trim()
}
function validateReport(channel,input,length){
 if(!Object.hasOwn(reportFields,channel)||!input||typeof input!=='object')throw Error('Choose a reporting source.')
 const pick=(row,fields)=>Object.fromEntries(fields.filter(k=>row?.[k]!=null).map(k=>[k,reportNumber(row[k],k)]))
 const main=channel==='ads'?'spend':'views'
 const totals=pick(input.totals,reportFields[channel])
 if(totals[main]==null)throw Error('Include '+main+' in the report totals.')
 const report={totals,previous:pick(input.previous,reportFields[channel])}
 if(input.daily!=null){
   if(typeof input.daily!=='object'||Array.isArray(input.daily))throw Error('Daily data must be grouped by metric.')
   const daily={}
   for(const k of reportFields[channel]){
     const series=input.daily[k]
     if(series==null||!ReportRange.additive.has(k))continue
     if(!Array.isArray(series)||series.length!==length)throw Error('Include one value per date for '+k+'.')
     daily[k]=series.map(n=>reportNumber(n,k))
     const total=ReportRange.sum(daily[k])
     if(totals[k]!=null&&Math.abs(totals[k]-total)>.03)throw Error('Daily values do not match the total for '+k+'.')
     totals[k]??=total
   }
   report.daily=daily
 }
 if(input.weeks!=null){
   if(length!==28)throw Error('Weekly totals are only supported for 28-day reports. Use daily data instead.')
   if(!Array.isArray(input.weeks)||input.weeks.length!==4)throw Error('Include four weekly totals or omit weeks.')
   report.weeks=input.weeks.map(n=>reportNumber(n,main))
   if(Math.abs(report.weeks.reduce((s,n)=>s+n,0)-totals[main])>.03)throw Error('The four weekly figures do not match the total.')
 }
 if(input.top!=null){
   if(!Array.isArray(input.top)||input.top.length>10)throw Error('Include at most ten top items.')
   const key=channel==='ads'?'chats':'views'
   const fields=channel==='ads'?['chats','spend','impressions']:channel==='youtube'?['views','watchHours','subscribers']:['views','interactions','follows','shares','saves']
   report.top=input.top.map(r=>({title:reportText(r?.title),...pick(r,fields)}))
   if(report.top.some(t=>t[key]==null))throw Error('Include '+key+' for every item.')
   report.top.sort((a,b)=>b[key]-a[key])
   report.top=report.top.slice(0,5)
 }
 for(const k of ['city','age','source'])if(input[k]!=null)report[k]=reportText(input[k])
 if(input.share!=null&&report.source)report.share=reportNumber(input.share,'share')
 return report
}
function sampleReports(c,end){
 const index=brands.indexOf(c.id)
 const scale=1+index*.16,n=v=>Math.round(v*scale)
 const moneyTotal=c.spend/100
 const sample=(totals,titles,weights,info)=>{
   const key=totals.spend!=null?'spend':'views',units=key==='spend'?100:1
   const values=weights.map(w=>Math.floor(totals[key]*w*units))
   values.push(Math.round(totals[key]*units)-values.reduce((s,v)=>s+v,0))
   const previous=Object.fromEntries(Object.entries(totals).map(([k,v],i)=>[k,Math.round(v*[.83,.92,1.09,.88,.93][i%5])]))
   return {totals,previous,weeks:values.map(v=>v/units),top:titles,...info,kind:'Sample'}
 }
 const titles=[
   ['Inside the weaving studio','New shades of linen','Meet the makers'],
   ['The perfect pour','A morning at Drift','Roast of the week'],
   ['From sketch to studio','Making a collection','Pop-up highlights'],
   ['Balcony garden tour','Three plant care tips','Picking a planter']
 ][index]
 const top=(k)=>titles.map((title,i)=>({title,views:n([28510,16500,7840][i]*k),interactions:n([709,415,215][i]*k),follows:n([80,38,19][i]*k)}))
 const city=['Bengaluru','Mumbai','Hyderabad','Pune'][index]
 const chats=c.ads.map((a,i)=>Math.round(a.spend/(100*[12,17,11,21][i%4])))
 const cost=k=>c.ads.filter(a=>a.platform===k).reduce((s,a)=>s+a.spend,0)/100
 const ads=c.ads.map((a,i)=>({title:a.ad,chats:chats[i],spend:a.spend/100,impressions:a.impressions})).sort((a,b)=>b.chats-a.chats)
 const views=n(134600),fb=n(81240)
 return {end,channels:{
   instagram:sample({views,reach:n(71500),interactions:n(3850),visits:n(2340),follows:n(378),unfollows:n(29),clicks:n(486),organicViews:n(95840),paidViews:views-n(95840),followers:n(5820)},top(1),[.18,.25,.2],{city,age:'25–34'}),
   facebook:sample({views:fb,viewers:n(37200),interactions:n(1742),visits:n(1230),follows:n(215),unfollows:n(11),clicks:n(313),organicViews:n(30700),paidViews:fb-n(30700),followers:n(2960)},top(.56),[.28,.22,.31],{city,age:'35–44'}),
   youtube:sample({views:n(26940),engaged:n(14020),watchHours:n(94),subscribers:n(87),seconds:21,likes:n(682),shares:n(70),comments:n(32),ctr:4.6,retention:69,subscribersTotal:n(740)},titles.map((title,i)=>({title,views:n([9500,6250,3580][i]),subscribers:n([37,25,11][i])})),[.21,.32,.14],{city,age:'25–34',source:'Shorts feed',share:73}),
   ads:sample({spend:moneyTotal,chats:chats.reduce((a,b)=>a+b,0),impressions:c.impressions,reach:Math.round(c.impressions*.54),instagramSpend:cost('Instagram'),facebookSpend:cost('Facebook'),clicks:Math.round(c.impressions*.014)},ads.slice(0,3),[.22,.26,.24],{ledgerEnd:c.reporting?.warning?undefined:date(),source:'Instagram Reels',share:48,age:'25–34'})
 }}
}
function reportSources(studio,brand){
 const setup=studio.env.REPORT_SOURCES
 if(!setup)return {}
 try{return JSON.parse(setup)[brand]||{}}catch{return {}}
}
function reportBundle(studio,c,manager=false,showcase=false){
 const stored=showcase?[]:studio.db.exec(`SELECT channel,starting,ending,account,payload FROM studio_periods WHERE brand=?
   UNION ALL SELECT channel,date(ending,'-27 days'),ending,account,payload FROM studio_reports AS legacy WHERE brand=?
   AND NOT EXISTS (SELECT 1 FROM studio_periods AS p WHERE p.brand=legacy.brand AND p.channel=legacy.channel
     AND p.ending=legacy.ending AND p.starting=date(legacy.ending,'-27 days'))
   ORDER BY ending DESC, starting DESC`,c.id,c.id).toArray()
 const periods=[]
 for(const row of stored){
   if(c.mapping?.[assetField[row.channel]]!==row.account)continue
   let period=periods.find(p=>p.end===row.ending&&p.start===row.starting)
   if(!period){period={start:row.starting,end:row.ending,channels:{}};periods.push(period)}
   period.channels[row.channel]=JSON.parse(row.payload)
 }
 if(!stored.length)periods.push({...sampleReports(c,date(-1)),start:date(-28)})
 const result={id:c.id,name:c.name,periods}
 if(manager&&!showcase){
   const sources=reportSources(studio,c.id)
   result.sources=Object.fromEntries(Object.keys(assetField).map(k=>{
     const ref=c.mapping?.[assetField[k]]
     return [k,{mapped:!!ref,ready:!!ref&&sources[k]?.id===ref&&!!sources[k]?.token}]
   }))
 }
 return result
}
function managerReportsFor(studio,view,showcase=false){
 return view.clients.map(c=>reportBundle(studio,c,true,showcase))
}
async function saveReport(studio,input,actor){
 const {channel,brand,end,op}=input
 if(!Object.hasOwn(assetField,channel)||!brands.includes(brand))return error('Choose a brand and source.')
 if(input.version!==studio.extra.revision)return error('The dashboard has changed. Reopen the report.',409)
 const start=input.start??(valid(end)?reportDate(end,-27):'')
 if(!ReportRange.valid(start,end))return error('Choose valid dates up to today, at most 366 days apart.')
 const length=ReportRange.days(start,end)
 const c=overview(studio.api.snapshot(),studio.extra,'manager').clients.find(item=>item.id===brand)
 const account=c?.mapping?.[assetField[channel]]
 if(!account)return error('Map this brand’s account under Meta ads first.')
 const fetchMode=op==='fetchReport'
 let raw=input.report
 if(fetchMode){
   const source=reportSources(studio,brand)[channel]
   if(source?.id!==account||!source.token)return error('No authorized connection for this brand and channel.')
   if(channel!=='youtube'&&c.reporting.status!=='Manually checked')return error('Review Meta permissions before fetching this report.')
   raw=await fetchChannel(channel,source,end,start)
 }else if(!raw||raw.account!==account||raw.end!==end||(raw.start??reportDate(end,-27))!==start||raw.channel!==channel||channel==='ads'&&raw.currency!=='INR'){
   return error('Report account, channel, currency or date range does not match this selection.')
 }
 const payload=validateReport(channel,raw,length)
 if(fetchMode&&raw.lifetimeTop&&payload.top?.length)payload.lifetimeTop=true
 payload.kind=fetchMode?'API':'Imported'
 payload.updated=Date.now()
 studio.ctx.storage.transactionSync(()=>{
   studio.db.exec('INSERT OR REPLACE INTO studio_periods VALUES (?,?,?,?,?,?)',brand,channel,start,end,account,JSON.stringify(payload))
   logPlanAction(studio.extra,actor,(fetchMode?'fetched ':'imported ')+channel+' report',brand)
   studio.notify()
 })
 return json({ok:true})
}
