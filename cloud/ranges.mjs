// Calendar arithmetic is done on ISO days. Today follows the studio's India timezone.
export const ReportRange=(()=>{
 const offset=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10)
 const days=(a,b)=>1+Math.round((Date.parse(b)-Date.parse(a))/86400000)
 const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&offset(s,0)===s
 const valid=(a,b,now=today())=>validDate(a)&&validDate(b)&&a>='2000-01-01'&&a<=b&&b<=now&&days(a,b)<=366
 function presets(now=today()){
   const year=+now.slice(0,4),month=now.slice(0,7)+'-01',last=offset(month,-1)
   const monday=offset(now,-((new Date(now).getUTCDay()+6)%7))
   return [
    ['today','Today',now,now],['yesterday','Yesterday',offset(now,-1),offset(now,-1)],
    ['week','This week',monday,now],['lastWeek','Previous week',offset(monday,-7),offset(monday,-1)],
    ['7','Last 7 days',offset(now,-6),now],['15','Last 15 days',offset(now,-14),now],
    ['28','Last 28 full days',offset(now,-28),offset(now,-1)],['30','Last 30 days',offset(now,-29),now],
    ['month','This month',month,now],['lastMonth','Previous month',last.slice(0,7)+'-01',last],
    ['year','This year',year+'-01-01',now],['lastYear','Previous year',(year-1)+'-01-01',(year-1)+'-12-31']
   ]
 }
 const additive=new Set(['views','interactions','visits','follows','unfollows','clicks','organicViews','paidViews','engaged','watchHours','subscribers','likes','comments','shares','spend','chats','impressions','instagramSpend','facebookSpend'])
 const sum=arr=>Math.round(arr.reduce((s,n)=>s+n,0)*10000)/10000
 const primary=channel=>channel==='ads'?'spend':'views'
 const fields=(row,key)=>row.daily?.[key]
 // A deterministic demo series. Each full reference week sums back to its sample total.
 function sample(base,channel,anchor,start,end){
   const key=primary(channel),length=days(start,end),unit=key==='spend'?100:1
   const daily={},totals={}
   // Demo ads start with a month-to-date campaign ledger. Allocate it once by
   // calendar day, so the same dates reconcile in every slice and in the PDF.
   const ledgerEnd=channel==='ads'&&base.ledgerEnd
   const first=ledgerEnd?days(start,ledgerEnd.slice(0,7)+'-01')-1:0
   const weights=[0]
   if(ledgerEnd){
     const n=Number(ledgerEnd.slice(8))
     for(let j=0;j<n;j++)weights.push(weights[j]+[12,14,15,13,17,17,12][j%7])
   }
   const countAt=(number,i,precision=1,main=false)=>{
     const day=i-first
     if(ledgerEnd&&day>=0&&day+1<weights.length){
       const share=number*precision/weights.at(-1)
       return (Math.round(share*weights[day+1])-Math.round(share*weights[day]))/precision
     }
     const t=days(anchor,start)-1+i,j=((t+27)%28+28)%28,w=Math.floor(j/7)
     const weekly=main?base.weeks[w]:number*[.22,.25,.24,.29][w]
     const pulse=t>=-27&&t<=0?1:1+.14*Math.sin(Math.floor((t+27)/7)*2.7)+.06*Math.cos(t*.35)
     const parts=[0,12,26,41,54,71,88,100],fraction=parts[j%7+1],prior=parts[j%7]
     return (Math.round(precision*weekly*pulse*fraction/100)-Math.round(precision*weekly*pulse*prior/100))/precision
   }
   for(const [k,v] of Object.entries(base.totals)){
     if(additive.has(k)){
       const scale=['spend','instagramSpend','facebookSpend','watchHours'].includes(k)?100:1
       if(k==='spend'&&ledgerEnd){
         // Round each placement to paise first so that the displayed splits add up.
         const {instagramSpend=0,facebookSpend=0}=base.totals
         const other=Math.max(0,Math.round((v-instagramSpend-facebookSpend)*100)/100)
         const parts=[instagramSpend,facebookSpend,other]
         daily[k]=Array.from({length},(_,i)=>sum(parts.map(n=>countAt(n,i,scale))))
       }else daily[k]=Array.from({length},(_,i)=>countAt(v,i,scale,k===key))
       totals[k]=sum(daily[k])
     }else if(['reach','viewers'].includes(k)){
       const factor=(base.totals[key]?totals[key]/base.totals[key]:length/28)
       totals[k]=Math.round(v*factor/(1+.09*Math.log(Math.max(1,length/28))))
     }else totals[k]=v
   }
   if(totals.organicViews!=null){
     totals.organicViews=Math.round(totals.views*base.totals.organicViews/base.totals.views)
     totals.paidViews=totals.views-totals.organicViews
   }
   const ratio=base.totals[key]?totals[key]/base.totals[key]:0
   if(channel==='ads'&&!ledgerEnd)for(const k of ['instagramSpend','facebookSpend'])totals[k]=Math.round(base.totals[k]*ratio*unit)/unit
   const top=base.top.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>{
     const scale=k==='spend'?100:1
     const part=channel==='ads'&&k==='chats'&&base.totals.chats?totals.chats/base.totals.chats:ratio
     return [k,typeof v==='number'?Math.round(v*part*scale)/scale:v]
   })))
   return {...base,totals,top,daily,weeks:undefined}
 }
 function available(item,channel,start,end){
   const list=item.periods.filter(p=>p.channels[channel]).map(p=>({start:p.start||offset(p.end,-27),end:p.end,row:p.channels[channel]}))
   const demo=list.find(p=>p.row.kind==='Sample')
   if(demo)return sample(demo.row,channel,demo.end,start,end)
   const exact=list.find(p=>p.start===start&&p.end===end)
   const key=primary(channel)
   if(exact)return {...exact.row,previous:exact.row.previous||{}}
   // Only sum complete, non-overlapping observations. Never divide a snapshot into invented days.
   const rows=list.filter(p=>p.start<=end&&p.end>=start).sort((a,b)=>(b.row.updated||0)-(a.row.updated||0))
   const measures=new Set(rows.flatMap(p=>[...Object.keys(p.row.totals),...Object.keys(p.row.daily||{})]))
   const daily={},totals={},used=new Set(),size=days(start,end)
   for(const k of measures){
     if(!additive.has(k))continue
     const values=Array(size).fill(null)
     for(const p of rows){
       const series=fields(p.row,k)
       if(!series)continue
       for(let i=0;i<size;i++){
         const index=days(p.start,start)-1+i
         if(values[i]==null&&series[index]!=null){values[i]=series[index];used.add(p.row)}
       }
     }
     if(values.every(v=>v!=null)){daily[k]=values;totals[k]=sum(values);continue}
     // Stitch only whole snapshots (or explicit full weeks) with no gaps or double counting.
     const byDay=new Map()
     function add(a,b,v,row){
       if(v==null||a<start||b>end)return
       if(!byDay.has(a))byDay.set(a,[])
       byDay.get(a).push({next:offset(b,1),v,row})
     }
     for(const p of rows){
       add(p.start,p.end,p.row.totals[k],p.row)
       if(k===key&&p.row.weeks)for(let i=0;i<4;i++)add(offset(p.start,7*i),offset(p.start,7*i+6),p.row.weeks[i],p.row)
       const series=fields(p.row,k)
       if(series)series.forEach((v,i)=>{const d=offset(p.start,i);add(d,d,v,p.row)})
     }
     const path=new Map([[offset(end,1),[]]])
     for(let i=size-1;i>=0;i--){
       const d=offset(start,i),pick=byDay.get(d)?.find(o=>path.has(o.next))
       if(pick)path.set(d,[pick,...path.get(pick.next)])
     }
     if(path.has(start)){
       const pieces=path.get(start)
       pieces.forEach(p=>used.add(p.row))
       totals[k]=sum(pieces.map(p=>p.v))
       if(pieces.length===size)daily[k]=pieces.map(p=>p.v)
     }
   }
   if(totals[key]==null)return
   return {totals,daily,kind:'Combined',updated:Math.max(...[...used].map(row=>row.updated||0))}
 }
 function report(item,channel,start,end){
   const row=available(item,channel,start,end)
   if(!row)return
   const prior=available(item,channel,offset(start,-days(start,end)),offset(start,-1))
   return {...row,previous:{...prior?.totals,...(row.kind==='Sample'?{}:row.previous)}}
 }
 function series(row,channel,start,end){
   const values=row.daily?.[primary(channel)]
   const n=days(start,end),points=[]
   if(n===1)return
   if(!values){
     if(n===28&&row.weeks)return {label:'Weekly',points:row.weeks.map((v,i)=>({a:offset(start,i*7),b:offset(start,i*7+6),v}))}
     return
   }
   const label=n<=15?'Daily':n<=84?'Weekly':'Monthly'
   for(let i=0;i<n;){
     const a=offset(start,i)
     let j=i+1
     if(label==='Weekly')j=Math.min(i+7,n)
     if(label==='Monthly')while(j<n&&offset(start,j).slice(0,7)===a.slice(0,7))j++
     points.push({a,b:offset(start,j-1),v:sum(values.slice(i,j))})
     i=j
   }
   return {label,points}
 }
 return {days,offset,today,valid,presets,report,series,additive,sum}
})()
