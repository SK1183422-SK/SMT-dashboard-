// Private, opt-in delivery rehearsal. This module has no network calls.
function matchingPost(state,row){
 const post=state.brands[row.client]?.posts.find(p=>p.id===row.post)
 return post?.revision===row.revision&&post.due===row.due&&post.state==='approved'?post:null
}
function holdChanged(extra,state){
 for(const row of extra.deliveries||[]){
   if(['Queued','Failed'].includes(row.status)&&!matchingPost(state,row)){
     row.status='On hold'
     row.note='Approval changed. Review the new version.'
   }
 }
}
async function armDelivery(studio,rows){
 const times=rows.filter(r=>r.status==='Queued').map(r=>r.due)
 if(times.length)await studio.ctx.storage.setAlarm(Math.max(Date.now()+50,Math.min(...times)))
 else if(await studio.ctx.storage.getAlarm()!==null)await studio.ctx.storage.deleteAlarm()
}
async function editDelivery(studio,input){
 const {extra,api}=studio,{brand,id,op}=input
 if(input.version!==(extra.revision??extra.version))throw Error('This dashboard changed. Refresh and try again.')
 const {state}=api.snapshot()
 const post=brands.includes(brand)&&state.brands[brand]?.posts.find(p=>p.id===id)
 if(!post||post.state!=='approved'||post.revision!==input.revision)throw Error('The client must approve this exact revision first.')
 const rows=structuredClone(extra.deliveries||[])
 const row=rows.find(r=>r.post===id&&r.client===brand&&r.revision===post.revision)
 if(op==='holdDelivery'){
   if(row?.status!=='Queued')throw Error('This rehearsal is no longer queued.')
   row.status='On hold'
   row.note='Paused by manager'
 }else{
   if(row&&['Queued','Simulated'].includes(row.status))throw Error('This revision has already been queued.')
   if(post.due<=Date.now()&&row?.status!=='Failed')throw Error('Choose a new time and get client approval.')
   const job={post:id,client:brand,revision:post.revision,title:post.title,due:post.due,status:'Queued',note:'Awaiting scheduled time'}
   if(row)Object.assign(row,job)
   else rows.unshift(job)
 }
 await armDelivery(studio,rows)
 extra.deliveries=rows.filter((r,i)=>i<100||['Queued','Failed'].includes(r.status))
 studio.notify()
}
async function rehearseDue(studio){
 const {api,extra}=studio,rows=extra.deliveries||[]
 for(const row of rows){
   if(row.status!=='Queued'||row.due>Date.now())continue
   const {state}=api.snapshot(),post=matchingPost(state,row)
   const mapping=extra.channels?.[row.client]
   const failure=!post?'Approval changed':!Object.hasOwn(manifest,'/preview/'+post.art+(post.kind==='reel'?'.webm':'.png'))?'Missing preview file':
     (mapping?.page||mapping?.instagram||mapping?.account)&&reportingStatus(extra,row.client,date()).status!=='Manually checked'?'Check Meta permissions in Meta ads':''
   if(failure){
     row.status=post?'Failed':'On hold'
     row.note=failure
     logPlanAction(extra,'Scheduler','deliveryHeld',row.client)
     studio.notify()
     continue
   }
   row.status='Simulated'
   row.note='Completed in review only'
   row.completed=Date.now()
   try{
     await studio.audited('Scheduler','simulatedDelivery',row.client,()=>api.applyAction({
       op:'publish',brand:row.client,id:row.post,revision:row.revision,version:'1-'+state.version
     },true))
   }catch{
     row.status='Failed'
     row.note='Check this post and retry'
     delete row.completed
     logPlanAction(extra,'Scheduler','deliveryFailed',row.client)
     studio.notify()
   }
 }
 await armDelivery(studio,rows)
}
