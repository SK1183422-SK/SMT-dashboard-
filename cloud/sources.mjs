// Fixed read-only endpoints. Authentication is supplied by a private Worker secret.
const reportDate=(end,offset=0)=>new Date(Date.parse(end)+86400000*offset).toISOString().slice(0,10)
export async function fetchChannel(channel,source,end){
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
 const until=reportDate(end,1),start=reportDate(end,-27)
 const prev=reportDate(end,-28)
 const first=reportDate(end,-55)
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
     optional(yt(start,end,{dimensions:'day',metrics:'views'})),
     optional(yt(start,end,{dimensions:'video',metrics:'views,estimatedMinutesWatched',maxResults:'5',sort:'-views'}))])
   const value={totals:summarize(current[0]),previous:summarize(prior?.[0])}
   if(days?.length===28)value.weeks=aggregateWeeks(days.map(d=>d.views),value.totals?.views)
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
     optional(ads(start,end,{time_increment:7,fields:'spend'})),optional(ads(start,end,{breakdowns:'publisher_platform',fields:'spend'})),
     optional(ads(start,end,{level:'ad',fields:'account_currency,ad_name,spend,actions,impressions',limit:100}))])
   const totals=stats(cur[0]),previous=stats(old?.[0])
   if(!totals)throw Error('No ad results for this period.')
   for(const p of ['instagram','facebook'])totals[p+'Spend']=val(platforms?.find(row=>row.publisher_platform===p)?.spend)
   const top=items?.map(r=>({title:r.ad_name?.slice(0,100),...stats(r)})).filter(r=>r.title&&r.chats!=null).sort((a,b)=>b.chats-a.chats).slice(0,5)
   const weeks=weekly?.map(r=>Number(r.spend))
   return {totals,previous,top,weeks:weeks?.length===4&&Math.abs(weeks.reduce((s,n)=>s+n,0)-totals.spend)<.03?weeks:undefined}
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
   const [totals,previous,profile,top,weekly]=await Promise.all([ig(start,until),optional(ig(first,start)),optional(get(graph+id,{fields:'followers_count'})),optional(content(true)),
     optional(Promise.all([0,7,14,21].map(d=>ig(reportDate(start,d),reportDate(start,d+7)))))])
   totals.followers=profile?.followers_count
   const weeks=weekly?.map(r=>r.views)
   return {totals,previous,top,lifetimeTop:true,weeks:weeks?.reduce((s,n)=>s+n,0)===totals.views?weeks:undefined}
 }
 const fb=async(from,to)=>{
   const [base,extra,follow,unique]=await Promise.all([insights(from,to,{metric:'page_media_view'}),
     optional(insights(from,to,{metric:'page_post_engagements,page_views_total'})),
     optional(insights(from,to,{metric:'page_daily_follows,page_daily_unfollows_unique'})),
     optional(insights(from,to,{period:'days_28',metric:'page_total_media_view_unique'}))])
   const series=name=>[...base.data,...(extra?.data||[]),...(follow?.data||[])].find(x=>x.name===name)?.values.map(v=>v.value)
   const total=arr=>arr?.length===28?arr.reduce((s,n)=>s+n,0):undefined
   const days=series('page_media_view'),views=total(days)
   return {totals:{views,follows:total(series('page_daily_follows')),unfollows:total(series('page_daily_unfollows_unique')),interactions:total(series('page_post_engagements')),visits:total(series('page_views_total')),
     viewers:unique?.data?.[0]?.values?.find(v=>v.end_time?.slice(0,10)===to)?.value},weeks:aggregateWeeks(days,views)}
 }
 const [current,old,top]=await Promise.all([fb(start,until),optional(fb(first,start)),optional(content(false))])
 return {...current,previous:old?.totals,top,lifetimeTop:true}
}
function aggregateWeeks(days,views){
 if(days?.length!==28||days.reduce((s,n)=>s+n,0)!==views)return
 return [0,7,14,21].map(i=>days.slice(i,i+7).reduce((s,n)=>s+n,0))
}
