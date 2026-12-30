// Fixed read-only endpoints. Authentication is supplied by a private Worker secret.
const reportDate=(end,offset=0)=>new Date(Date.parse(end)+86400000*offset).toISOString().slice(0,10)
export async function fetchChannel(channel,source,end,start=reportDate(end,-27)){
 const {token,id,version}=source
 const google=channel==='youtube'
 if(!google&&!/^v[0-9]{2}\.0$/.test(version))throw Error('Configure a supported Graph API version for this connection.')
 const graph='https://graph.facebook.com/'+version+'/'
 const signal=AbortSignal.timeout(12500)
 async function get(path,query){
   const url=new URL(path)
   url.search=new URLSearchParams(query).toString()
   let result
   try{
     const response=await fetch(url,{redirect:'error',signal,headers:{Authorization:'Bearer '+token}})
     if(response.ok)result=await response.json()
   }catch{}
   if(!result||result.error)throw Error('Source unavailable. Check the connection, reporting dates and permissions. The previous report was kept.')
   return result
 }
 const val=v=>v==null?undefined:Number(v)
 const until=reportDate(end,1),length=(Date.parse(until)-Date.parse(start))/86400000
 const prev=reportDate(start,-1),first=reportDate(start,-length)
 const ordered=rows=>rows?.length===length&&rows.every((r,i)=>r.day===reportDate(start,i))
 const full=(numbers,total)=>numbers?.length===length&&numbers.every(Number.isFinite)&&Math.abs(numbers.reduce((s,n)=>s+n,0)-total)<.03
 const optional=promise=>promise.catch(()=>undefined)
 if(google){
   const yt=async(from,to,extra={})=>{
     const data=await get('https://youtubeanalytics.googleapis.com/v2/reports',{
       ids:'channel=='+id,startDate:from,endDate:to,
       metrics:'views,engagedViews,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost,likes,comments,shares,averageViewPercentage',...extra})
     return (data.rows||[]).map(row=>Object.fromEntries(data.columnHeaders.map((h,i)=>[h.name,row[i]])))
   }
   const summarize=row=>row&&({views:row.views,engaged:row.engagedViews,watchHours:Math.round(row.estimatedMinutesWatched/6)/10,seconds:row.averageViewDuration,
     subscribers:row.subscribersGained-row.subscribersLost,likes:row.likes,comments:row.comments,shares:row.shares,retention:row.averageViewPercentage<=100?row.averageViewPercentage:undefined})
   const [current,prior,days,videos]=await Promise.all([yt(start,end),optional(yt(first,prev)),
     optional(yt(start,end,{dimensions:'day',metrics:'views,engagedViews,subscribersGained,subscribersLost,likes,comments,shares',sort:'day',maxResults:String(length)})),
     optional(yt(start,end,{dimensions:'video',metrics:'views,estimatedMinutesWatched',maxResults:'5',sort:'-views'}))])
   const value={totals:summarize(current[0]),previous:summarize(prior?.[0])}
   if(ordered(days)){
     value.daily={}
     for(const k of ['views','engaged','subscribers','likes','comments','shares']){
       const series=days.map(r=>summarize(r)[k])
       if(full(series,value.totals?.[k]))value.daily[k]=series
     }
     if(length===28)value.weeks=aggregateWeeks(value.daily.views,value.totals?.views)
   }
   if(videos?.length){
     const names=await optional(get('https://www.googleapis.com/youtube/v3/videos',{part:'snippet',id:videos.map(v=>v.video).join(',')}))
     if(names?.items)value.top=videos.flatMap(v=>{
       const title=names.items.find(t=>t.id===v.video)?.snippet?.title
       return title?[{title:title.slice(0,100),views:v.views,watchHours:Math.round(v.estimatedMinutesWatched/6)/10}]:[]
     })
   }
   return value
 }
 if(channel==='ads'){
   const ads=async(from,to,extra={})=>{
     const data=await get(graph+'act_'+id+'/insights',{time_range:JSON.stringify({since:from,until:to}),level:'account',
       fields:'account_currency,spend,reach,impressions,inline_link_clicks,frequency,actions',...extra})
     return data.paging?.next&&extra.level==='ad'?[]:data.data||[]
   }
   const stats=r=>{
     if(!r)return
     if(r.account_currency!=='INR')throw Error('This dashboard currently accepts INR ad accounts only.')
     const chats=r.actions?.find(a=>a.action_type==='onsite_conversion.messaging_conversation_started_7d')?.value
     return {spend:val(r.spend),reach:val(r.reach),impressions:val(r.impressions),clicks:val(r.inline_link_clicks),frequency:val(r.frequency),chats:val(chats)}
   }
   const [cur,old,weekly,platforms,items]=await Promise.all([ads(start,end),optional(ads(first,prev)),
     optional(ads(start,end,{time_increment:1,limit:400,fields:'spend,impressions,inline_link_clicks,actions'})),optional(ads(start,end,{breakdowns:'publisher_platform',fields:'spend'})),
     optional(ads(start,end,{level:'ad',fields:'account_currency,ad_name,spend,actions,impressions',limit:100}))])
   const totals=stats(cur[0]),previous=stats(old?.[0])
   if(!totals)throw Error('No ad results for this period.')
   for(const p of ['instagram','facebook'])totals[p+'Spend']=val(platforms?.find(row=>row.publisher_platform===p)?.spend)
   const top=items?.map(r=>({title:r.ad_name?.slice(0,100),...stats(r)})).filter(r=>r.title&&r.chats!=null).sort((a,b)=>b.chats-a.chats).slice(0,5)
   const daily={}
   if(ordered(weekly?.map(r=>({day:r.date_start})))){
     for(const [field,read] of Object.entries({spend:r=>r.spend,impressions:r=>r.impressions,clicks:r=>r.inline_link_clicks,chats:r=>r.actions?.find(a=>a.action_type==='onsite_conversion.messaging_conversation_started_7d')?.value})){
       const series=weekly.map(r=>val(read(r)))
       if(full(series,totals[field]))daily[field]=series
     }
   }
   const weeks=length===28?aggregateWeeks(daily.spend,totals.spend):undefined
   return {totals,previous,top,daily,weeks}
 }
 const content=async instagram=>{
   const field=instagram?'views':'post_media_view'
   const path=instagram?'/media':'/published_posts'
   const fields=instagram?'caption,media_type,timestamp,insights.metric(views,total_interactions)':'message,created_time,insights.metric(post_media_view)'
   const result=await get(graph+id+path,{fields,limit:50,since:start,until})
   // With incomplete pagination, omit the ranking instead of implying a full leaderboard.
   if(result.paging?.next)return
   return result.data.flatMap(post=>{
     const date=(post.timestamp||post.created_time||'').slice(0,10)
     const title=(post.caption||post.message||post.media_type||'Post').trim().slice(0,96)
     const metric=name=>post.insights?.data?.find(r=>r.name===name)?.values?.[0]?.value
     const views=metric(field)
     return date>=start&&date<until&&Number.isFinite(views)&&title?[{title,views,interactions:metric('total_interactions')}]:[]
   }).sort((a,b)=>b.views-a.views).slice(0,5)
 }
 const insights=(from,to,query)=>get(graph+id+'/insights',{since:from,until:to,period:'day',...query})
 if(channel==='instagram'){
   const ig=async(from,to)=>{
     const info=await insights(from,to,{metric:'views,reach,total_interactions,profile_views',metric_type:'total_value'})
     const values=Object.fromEntries(info.data.map(m=>[m.name,m.total_value?.value]))
     return {views:values.views,reach:values.reach,interactions:values.total_interactions,visits:values.profile_views}
   }
   const period=async from=>{
     if(length<=28)return ig(from,reportDate(from,length))
     const parts=await Promise.all(Array.from({length:Math.ceil(length/28)},(_,i)=>ig(reportDate(from,28*i),reportDate(from,Math.min(length,28*(i+1))))))
     // Reach cannot be added across windows. Keep only additive metrics returned for every chunk.
     return Object.fromEntries(['views','visits','interactions'].filter(k=>parts.every(p=>Number.isFinite(p[k]))).map(k=>[k,parts.reduce((s,p)=>s+p[k],0)]))
   }
   const [totals,previous,top,weekly,series]=await Promise.all([period(start),optional(period(first)),optional(content(true)),
     length===28?optional(Promise.all([0,7,14,21].map(d=>ig(reportDate(start,d),reportDate(start,d+7))))):null,
     length<=28?optional(insights(start,until,{metric:'views',metric_type:'time_series'})):null])
   const counts=series?.data?.[0]?.values?.map(v=>v.value)
   const daily=full(counts,totals.views)?{views:counts}:undefined
   const weeks=weekly?.map(r=>r.views)
   return {totals,previous,top,daily,lifetimeTop:true,weeks:weeks?.length===4&&weeks.reduce((s,n)=>s+n,0)===totals.views?weeks:undefined}
 }
 const fb=async(from,to)=>{
   const count=(Date.parse(to)-Date.parse(from))/86400000
   const uniquePeriod=({1:'day',7:'week',28:'days_28'})[count]
   const [base,extra,follow,unique]=await Promise.all([insights(from,to,{metric:'page_media_view'}),
     optional(insights(from,to,{metric:'page_post_engagements,page_views_total'})),
     optional(insights(from,to,{metric:'page_daily_follows,page_daily_unfollows_unique'})),
     uniquePeriod?optional(insights(from,to,{period:uniquePeriod,metric:'page_total_media_view_unique'})):null])
   const series=name=>[...base.data,...(extra?.data||[]),...(follow?.data||[])].find(x=>x.name===name)?.values.map(v=>v.value)
   const daily={}
   for(const [k,metric] of Object.entries({views:'page_media_view',follows:'page_daily_follows',unfollows:'page_daily_unfollows_unique',interactions:'page_post_engagements',visits:'page_views_total'})){
     const values=series(metric)
     if(values?.length===count&&values.every(Number.isFinite))daily[k]=values
   }
   return {daily,viewers:unique?.data?.[0]?.values?.find(v=>v.end_time?.slice(0,10)===to)?.value}
 }
 const facebookPeriod=async from=>{
   const parts=await Promise.all(Array.from({length:Math.ceil(length/90)},(_,i)=>fb(reportDate(from,90*i),reportDate(from,Math.min(length,90*(i+1))))))
   const daily={},totals={}
   if(parts.length===1)totals.viewers=parts[0].viewers
   for(const k of Object.keys(parts[0].daily)){
     if(!parts.every(p=>p.daily[k]))continue
     daily[k]=parts.flatMap(p=>p.daily[k])
     totals[k]=daily[k].reduce((a,b)=>a+b,0)
   }
   return {totals,daily,weeks:aggregateWeeks(daily.views,totals.views)}
 }
 const [current,old,top]=await Promise.all([facebookPeriod(start),optional(facebookPeriod(first)),optional(content(false))])
 return {...current,previous:old?.totals,top,lifetimeTop:true}
}
function aggregateWeeks(days,views){
 if(days?.length!==28||Math.abs(days.reduce((s,n)=>s+n,0)-views)>.03)return
 return [0,7,14,21].map(i=>days.slice(i,i+7).reduce((s,n)=>s+n,0))
}
