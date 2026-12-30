// Same rules run in the standalone demo and in the loopback SMT dashboard bridge.
// Every record is fictional. No credentials or integrations are used.
export function createDemo(seed) {
  let db, generation=0
  const base=86400000
  const day=()=>Math.floor((Date.now()+19800000)/base)*base-19800000
  const iso=ms=>new Date(ms+19800000).toISOString().slice(0,10)
  const sessions=new Map(), codes=new Map()
  const uid=()=>crypto.randomUUID()
  const must=(v,m)=>{if(!v)throw new Error(m)}
  const clean=(v,n=800)=>{must(typeof v==='string'&&v.trim().length&&v.length<=n,'Please enter 1 to '+n+' characters.');return v.trim()}
  const number=(v,min=0)=>{must(Number.isSafeInteger(v)&&v>=min&&v<1e12,'Enter a valid non-negative amount.');return v}
  const choice=(v,values)=>{must(values.includes(v),'Choose a valid option.');return v}
  function reset(){
    generation++
    sessions.clear();codes.clear()
    db=structuredClone(seed)
    const shift=day()-db.day
    for(const b of Object.values(db.brands)){
      for(const p of b.posts)p.due+=shift
      for(const bill of b.bills){
        bill.due=iso(Date.parse(bill.due)+shift)
        for(const r of bill.receipts)r.date=iso(Date.parse(r.date)+shift)
      }
    }
    db.activity=[];db.tasks=[];db.version=1
  }
  reset()
  function contact(email){return db.contacts.find(c=>c.email===email&&c.enabled&&db.brands[c.id]?.active!==false)}
  // Only the local duplicate supplies workspace data. Match on stable IDs, never brand names.
  function sync(workspace){
    for(const client of workspace.clients){
      const b=db.brands[client.id]??={posts:[],budget:{agreed:0,prepaid:null},ads:[],bills:[]}
      b.brand=client.name
      b.active=client.active!==0
      if(!b.active){
        for(const m of [sessions,codes])for(const [key,v] of m)if(v.id===client.id)m.delete(key)
      }
      b.engagements=workspace.engagements.filter(e=>e.client===client.id).map(e=>({id:e.id,title:e.title}))
      b.bills=b.engagements.flatMap(e=>workspace.installments.filter(i=>i.engagement===e.id).map(i=>({
        id:i.id,service:e.title,title:i.title,due:i.due,amount:i.amount,
        receipts:workspace.receipts.filter(r=>r.installment===i.id).map(({id,date,amount})=>({id,date,amount}))
      })))
    }
    db.version++
  }
  function client(s){
    const member=sessions.get(s)
    must(member&&contact(member.email)?.id===member.id,'Sign in to an active demo account.')
    return member
  }
  function run(input,staff=false){
    const {op,session}=input
    if(op==='code'){
      const email=String(input.email).trim().toLowerCase()
      const c=contact(email)
      must(c,'This address has no active invitation.')
      const ticket=uid(),code=String(100000+Math.floor(Math.random()*900000))
      codes.set(ticket,{code,id:c.id,email,until:Date.now()+600000})
      return {ticket,code}
    }
    if(op==='login'){
      const c=codes.get(input.ticket)
      must(c&&c.until>Date.now()&&c.code===input.code&&contact(c.email)?.id===c.id,'Invalid or expired demo code.')
      codes.delete(input.ticket)
      const key=uid()
      sessions.set(key,{email:c.email,id:c.id,readOnly:input.preview==='founder'})
      return {session:key,id:c.id}
    }
    if(op==='logout'){sessions.delete(session);return {}}
    if(op==='reset'){must(staff,'Office only.');reset();return {}}
    const user=staff?null:client(session)
    const id=staff?choice(input.brand,Object.keys(db.brands)):user.id
    const b=db.brands[id],actor=staff?'SMT':user.email
    if(op==='view'){
      const out={...b,id,version:generation+'-'+db.version,email:actor}
      if(!staff){
        delete out.engagements
        out.posts=b.posts.filter(p=>p.state!=='published'&&p.state!=='draft')
      }
      else{
        out.contacts=db.contacts.filter(c=>c.id===id)
        out.activity=db.activity.filter(a=>a.client===id)
        out.queue=Object.entries(db.brands).flatMap(([brand,item])=>item.posts.filter(p=>p.state==='changes').map(p=>({brand,name:item.brand,id:p.id,title:p.title})))
        out.brands=Object.entries(db.brands).map(([id,item])=>({id,name:item.brand}))
      }
      return structuredClone(out)
    }
    must(!user?.readOnly,'This client preview is read-only.')
    must(input.version===generation+'-'+db.version,'The demo changed. Close this form and reopen it to see the latest version.')
    const now=Date.now()
    let detail=''
    const post=b.posts.find(p=>p.id===input.id)
    const ensurePost=()=>must(post&&post.state!=='published'&&post.state!=='draft','Post unavailable.')
    const schedule=()=>{
      must(Number.isSafeInteger(input.due)&&input.due>now&&input.due<now+366*base,'Choose a future time within one year.')
      return {caption:clean(input.caption,1500),due:input.due,art:choice(input.art,id==='oak'?['weave','linen','studio']:['coffee','brew']),
       kind:['weave','coffee'].includes(input.art)?'reel':'image',platform:choice(input.platform,['instagram','facebook'])}
    }
    function record(p,event,message){
      p.history.push({event,body:message,actor,at:now,revision:p.revision})
      detail=event+' · '+p.title+' · v'+p.revision+' · '+message
    }
    if(op==='feedback'){
      must(!staff,'Client feedback only.');ensurePost()
      must(['scheduled','approved','review'].includes(post.state),'This post is already on hold.')
      const msg=clean(input.message)
      let mark
      if(input.mark){
        const {time,x,y}=input.mark
        if(post.kind==='reel'){
          must(Number.isFinite(time)&&time>=0&&time<=3600,'Choose a valid point in the Reel.')
          mark={time:Math.round(time*10)/10}
        }else{
          must([x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=1),'Choose a point inside the image.')
          mark={x,y}
        }
      }
      post.state='changes'
      db.tasks.unshift({id:uid(),post:post.id,client:id,deliverable:id==='oak'?(post.id==='loom'?'weave':'linen'):id==='drift'?'coffee':null,
        title:'Client feedback · '+post.title+' · '+msg.slice(0,90),owner:'nina',due:iso(post.due),depends:null,done:0})
      record(post,'Changes requested',msg)
      if(mark)post.history.at(-1).mark=mark
    }else if(op==='approve'){
      must(!staff,'Client approval only.');ensurePost()
      must(post.state==='review'&&post.due>now,'Ask SMT for a new revision or a future time.')
      post.state='approved';record(post,'Revision approved','Approved for the scheduled time.')
    }else{
      must(staff,'Only SMT can make this change.')
      if(op==='invite'){
        const email=clean(input.email,100).toLowerCase()
        must(/^[a-z0-9._+-]+@[a-z0-9.-]+\.test$/.test(email),'Use a fictional email ending in .test.')
        must(!db.contacts.some(c=>c.email===email),'This contact is already assigned.')
        db.contacts.push({id,email,enabled:true});detail='Demo contact assigned · '+email
      }else if(op==='access'){
        const c=db.contacts.find(c=>c.id===id&&c.email===input.email)
        must(c,'Unknown demo contact.');c.enabled=!c.enabled
        for(const m of [sessions,codes])for(const [key,v] of m)if(v.email===c.email)m.delete(key)
        detail=(c.enabled?'Restored':'Revoked')+' access · '+c.email
      }else if(op==='create'){
        const p={...schedule(),id:uid(),brand:b.brand,title:clean(input.title,90),revision:1,state:'review',history:[]}
        b.posts.push(p);detail='Scheduled · '+p.title
      }else if(op==='revise'){
        ensurePost()
        const update=schedule(),msg=clean(input.message)
        const {art,caption,kind,platform,due,revision}=post
        post.versions=[...(post.versions||[]),{art,caption,kind,platform,due,revision}]
        Object.assign(post,update);post.revision++;post.state='review'
        for(const task of db.tasks)if(task.post===post.id)task.done=1
        record(post,'Revision sent',msg)
      }else if(op==='publish'){
        ensurePost();must(post.state==='approved'&&(input.revision===undefined||input.revision===post.revision),'Publishing is on hold.')
        post.state='published';record(post,'Publication simulated','No content was sent to Meta.')
      }else if(op==='budget'){
        b.budget={agreed:number(input.agreed),prepaid:input.prepaid==null?null:number(input.prepaid)}
        detail='Updated the sample ad budget and prepaid funds'
      }else if(op==='ad'){
        const ad={ad:clean(input.name,100),platform:choice(input.platform,['Instagram','Facebook','Other']),
          status:choice(input.status,['Active','Paused','In review','Ended']),spend:number(input.spend),
          impressions:number(input.impressions),leads:number(input.leads)}
        if(input.index===-1)b.ads.push(ad)
        else{must(Number.isInteger(input.index)&&b.ads[input.index],'Unknown ad.');b.ads[input.index]=ad}
        detail='Updated ad · '+ad.ad+' · '+ad.status
      }else if(op==='invoice'){
        must(/^\d{4}-\d{2}-\d{2}$/.test(input.due)&&Number.isFinite(Date.parse(input.due)),'Choose a due date.')
        const linked=b.engagements?.find(e=>e.id===input.engagement)
        if(b.engagements)must(linked,'Choose a project for this invoice.')
        const bill={id:uid(),engagement:linked?.id,service:linked?.title??clean(input.service,100),title:linked?clean(input.service,100):'Agency services',amount:number(input.amount,1),due:input.due,receipts:[]}
        b.bills.push(bill);detail='Issued sample invoice · '+bill.service+' · '+bill.title
      }else if(op==='paid'){
        const bill=b.bills.find(i=>i.id===input.id)
        must(bill,'Unknown invoice.')
        const balance=bill.amount-bill.receipts.reduce((s,r)=>s+r.amount,0)
        const amount=number(input.amount,1)
        must(amount<=balance,'The payment exceeds the outstanding amount.')
        bill.receipts.push({id:uid(),amount,date:iso(now)})
        detail='Confirmed sample payment · '+bill.service+' · INR '+(amount/100).toFixed(2)
      }else throw Error('Unknown demo action.')
    }
    db.activity.unshift({client:id,actor,detail,created:new Date(now).toISOString().slice(0,19).replace('T',' ')})
    db.version++
    return {ok:true}
  }
  return {run,sync,restore:snapshot=>{db=snapshot},records:()=>structuredClone(db)}
}
