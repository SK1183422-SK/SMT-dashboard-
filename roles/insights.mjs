// Compare calendar dates (IST). Money stays in integer paise.
const days=(date,today)=>(Date.parse(date)-Date.parse(today))/86400000
const byDate=(a,b)=>a.due.localeCompare(b.due)
export function milestones(projects,clients,today){
  const active=new Set(clients.map(c=>c.id))
  return projects.filter(e=>e.status==='Active'&&active.has(e.client)).flatMap(e=>
    [['Delivery',e.due],['Renewal',e.renewal]].filter(([,d])=>d&&days(d,today)>=0&&days(d,today)<=30)
      .map(([kind,due])=>({client:e.client,title:e.title,kind,due}))
  ).sort(byDate)
}

export function pacing(c,today){
  const {agreed,prepaid}=c.budget
  const [year,month,day]=today.split('-').map(Number)
  const elapsed=day/new Date(Date.UTC(year,month,0)).getUTCDate()
  const used=agreed?c.spend/agreed:null
  const issues=[]
  if(!agreed)issues.push('No budget')
  else if(c.spend>agreed)issues.push('Over budget')
  else if(c.spend===agreed)issues.push('Budget used')
  else if(used-elapsed>=0.15-1e-10)issues.push('Ahead of pace')
  else if(elapsed-used>=0.15-1e-10)issues.push('Behind pace')
  if(prepaid===0)issues.push('Prepaid empty')
  else if(prepaid!=null&&agreed&&prepaid<=agreed*0.10)issues.push('Prepaid low')
  return {used,elapsed,issues}
}

// Feedback can already have a linked task. Represent it once in the queue.
export function priorities({today,clients,tasks,requests}){
  const items=tasks.filter(t=>t.stage!=='Done').map(t=>({
    id:t.id,title:t.title,client:t.client,owner:t.owner,due:t.due,stage:t.stage,
    founder:requests.some(r=>r.id===t.id),post:t.post,
    urgent:t.overdue||t.stage==='Blocked'
  }))
  for(const c of clients){
    for(const p of c.posts.filter(p=>p.state==='changes')){
      if(items.some(t=>t.client===c.id&&t.post===p.id))continue
      const due=new Date(p.due+19800000).toISOString().slice(0,10)
      items.push({client:c.id,owner:c.person,title:p.title,due,post:p.id,urgent:due<today})
    }
  }
  return items.sort((a,b)=>Number(b.urgent)-Number(a.urgent)||byDate(a,b)||Number(!!b.post)-Number(!!a.post))
}

export function receivables(w,today){
  const received=new Map()
  for(const r of w.receipts)received.set(r.installment,(received.get(r.installment)||0)+r.amount)
  return w.installments.flatMap(i=>{
    const balance=i.amount-(received.get(i.id)||0)
    if(balance<=0)return []
    const project=w.engagements.find(e=>e.id===i.engagement)
    const client=w.clients.find(c=>c.id===project?.client)
    const delta=days(i.due,today)
    return [{id:i.id,client:client?.id,name:client?.name||'Archived client',title:i.title,project:project?.title,
      due:i.due,balance,days:delta,bucket:delta<0?'late':delta<=7?'soon':'later'}]
  }).sort(byDate)
}
export function watchlist({clients,tasks},invoices){
  return clients.map(c=>{
    const work=tasks.filter(t=>t.client===c.id&&t.stage!=='Done')
    const issues=[]
    if(invoices.some(i=>i.client===c.id&&i.bucket==='late'))issues.push('Overdue payment')
    if(work.some(t=>t.stage==='Blocked'))issues.push('Blocked work')
    if(work.some(t=>t.overdue))issues.push('Late work')
    if(c.posts.some(p=>p.state==='changes'))issues.push('Changes requested')
    if(!c.enabled)issues.push('No portal access')
    else if(!c.visits)issues.push('No sign-ins this month')
    return {client:c.id,issues}
  }).filter(c=>c.issues.length).sort((a,b)=>b.issues.length-a.issues.length)
}
