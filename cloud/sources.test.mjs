import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fetchChannel} from './sources.mjs'

const end='2026-12-27'
const config={id:'98765',version:'v26.0',token:'read-only-test-fixture'}
function stub(t,respond){
 t.mock.method(globalThis,'fetch',async(url,options)=>{
   assert.equal(options.headers.Authorization,'Bearer '+config.token)
   assert.equal(options.redirect,'error')
   assert.ok(!url.href.includes(config.token))
   assert.ok(['graph.facebook.com','youtubeanalytics.googleapis.com','www.googleapis.com'].includes(url.hostname))
   return Response.json(respond(url.pathname,Object.fromEntries(url.searchParams)))
 })
}
test('Instagram reports keep period reach distinct from daily views and identify lifetime content counts',async t=>{
 stub(t,(path,q)=>{
   if(path.endsWith('/media'))return {data:[{timestamp:'2026-12-02',caption:'Studio tour',insights:{data:[{name:'views',values:[{value:41}]}]}}]}
   if(!path.endsWith('/insights'))return {followers_count:204}
   const days=(Date.parse(q.until)-Date.parse(q.since))/86400000
   return {data:[{name:'views',total_value:{value:days*20}},{name:'reach',total_value:{value:125}}]}
 })
 const r=await fetchChannel('instagram',config,end)
 assert.deepEqual(r.weeks,[140,140,140,140])
 assert.equal(r.totals.reach,125)
 assert.equal(r.top[0].views,41)
 assert.equal(r.lifetimeTop,true)
})
test('Facebook uses the reported 28-day unique viewers and excludes partial day series',async t=>{
 stub(t,(path,q)=>{
   if(!path.endsWith('/insights'))return {data:[]}
   if(q.period==='days_28')return {data:[{values:[{end_time:q.until,value:52}]}]}
   return {data:[{name:q.metric.split(',')[0],values:Array.from({length:q.metric==='page_media_view'?28:3},()=>({value:5}))}]}
 })
 const r=await fetchChannel('facebook',config,end)
 assert.equal(r.totals.views,140)
 assert.equal(r.totals.viewers,52)
 assert.equal(r.totals.interactions,undefined)
})
test('YouTube Analytics uses the requested channel and converts minutes to hours, preserving subscriber losses',async t=>{
 stub(t,(path,q)=>{
   assert.equal(q.ids,'channel=='+config.id)
   if(q.dimensions)return {rows:[]}
   const names=['views','engagedViews','estimatedMinutesWatched','averageViewDuration','subscribersGained','subscribersLost']
   return {columnHeaders:names.map(name=>({name})),rows:[[400,200,90,12,3,8]]}
 })
 const r=await fetchChannel('youtube',config,end)
 assert.equal(r.totals.watchHours,1.5)
 assert.equal(r.totals.subscribers,-5)
 assert.equal(r.totals.engaged,200)
})
test('Meta Ads uses INR, distinct messaging starts, ad totals and publisher spend',async t=>{
 stub(t,(path,q)=>{
   assert.equal(path,'/v26.0/act_98765/insights')
   if(q.breakdowns)return {data:[{publisher_platform:'instagram',spend:'75.50'}]}
   if(q.time_increment)return {data:Array.from({length:28},(_,i)=>({date_start:new Date(Date.parse('2026-11-30')+i*86400000).toISOString().slice(0,10),spend:i%7===0?25:0}))}
   return {data:[{account_currency:'INR',spend:'100',ad_name:'Launch',actions:[{action_type:'lead',value:'45'},{action_type:'onsite_conversion.messaging_conversation_started_7d',value:'12'}]}]}
 })
 const r=await fetchChannel('ads',config,end)
 assert.equal(r.totals.chats,12)
 assert.equal(r.totals.instagramSpend,75.5)
 assert.equal(r.top[0].chats,12)
 assert.deepEqual(r.weeks,[25,25,25,25])
})
test('Reporting errors never echo an upstream credential or write invented zeros',async t=>{
 stub(t,()=>({error:{message:config.token}}))
 await assert.rejects(fetchChannel('ads',config,end),e=>!e.message.includes(config.token)&&/unavailable/.test(e.message))
})

test('An explicit reporting range is passed through to both ad comparisons',async t=>{
 const intervals=[]
 stub(t,(path,q)=>{
   if(!q.time_increment&&!q.breakdowns&&q.level==='account')intervals.push(JSON.parse(q.time_range))
   return {data:[{account_currency:'INR',spend:'60'}]}
 })
 await fetchChannel('ads',config,end,'2026-12-13')
 assert.deepEqual(intervals,[{since:'2026-12-13',until:end},{since:'2026-11-28',until:'2026-12-12'}])
})
test('Long Instagram periods sum views without adding unique reach',async t=>{
 stub(t,(path,q)=>{
   if(path.endsWith('/media'))return {data:[]}
   const days=(Date.parse(q.until)-Date.parse(q.since))/86400000
   assert.ok(days<=28)
   return {data:[{name:'views',total_value:{value:days*10}},{name:'reach',total_value:{value:7}}]}
 })
 const r=await fetchChannel('instagram',config,'2024-12-31','2024-01-01')
 assert.equal(r.totals.views,3660)
 assert.equal(r.totals.reach,undefined)
})
