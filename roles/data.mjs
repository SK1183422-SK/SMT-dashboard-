import {randomUUID} from 'node:crypto'
import {milestones,pacing,priorities,receivables,watchlist} from './insights.mjs'
import {reportingStatus,updateChannels} from './channels.mjs'
import {managerTools,founderTools,editPlan} from './planning.mjs'
const day=86400000
export const date=(offset=0)=>new Date(Date.now()+19800000+offset*day).toISOString().slice(0,10)
const names={marketing:'Marketing',tech:'Tech'}
const leaders={marketing:'nina',tech:'veer'}
const members={marketing:['nina','arjun','isha'],tech:['veer','diya','omar']}
const group=owner=>members.tech.includes(owner)?'tech':'marketing'
export const categories=['Payroll','Software','Studio','Freelancers','Operations']
const sum=(items,key)=>items.reduce((s,r)=>s+r[key],0)
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const line=(text,max=95)=>{
  check(typeof text==='string'&&text.trim()&&text.length<=max,'Check the description and its length.')
  return text.trim()
}
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
const monthOf=(offset=0)=>{const d=new Date(date().slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,7)}
export async function seed(api){
  const statements=[
    ...[['veer','Veer Singh','Manager'],['isha','Isha Sen','Contributor'],['omar','Omar Ali','Contributor']]
      .map(([id,name,role])=>['INSERT INTO staff VALUES(?,?,?,?)',id,id+'@example.test',name,role]),
    ["UPDATE clients SET owner=CASE WHEN id IN ('drift','moss') THEN 'veer' ELSE 'nina' END"],
    ["UPDATE tasks SET owner='nina' WHERE owner='sample'"],
    ["UPDATE tasks SET owner='isha' WHERE id IN ('copy','publish')"],
    ["UPDATE tasks SET done=1 WHERE id IN ('copy','plans','publish')"],
    ["UPDATE deals SET stage='Won' WHERE id='garden'"],
    ["INSERT INTO engagements(id,client,deal,title,kind,scope,quantity,value,due) VALUES('garden','moss','garden','Garden website','Website','Launch the catalogue',1,3900000,?)",date(10)],
    ["INSERT INTO deliverables(id,engagement,period,slot,title,criteria,due) VALUES('catalog','garden','',1,'Catalogue','Review the store on mobile',?)",date(8)],
    ["INSERT INTO installments VALUES('garden-fees','garden','Website build',3900000,?)",date(6)],
    ...[['mobile','catalog','Resolve mobile checkout issue','omar',-1,0],['forms','catalog','Connect enquiry form','diya',3,0],['tags','coffee','Check conversion tracking','veer',-2,1],['draft','lookbook','Design first carousel','isha',-2,1],['qa','coffee','Review checkout flow','veer',2,0],['hero','catalog','Prepare homepage images','omar',-3,1]]
      .map(([id,del,title,owner,days,done])=>['INSERT INTO tasks VALUES(?,?,?,?,?,NULL,?)',id,del,title,owner,date(days),done]),
    ["UPDATE receipts SET date=? WHERE date<?",date(),monthOf()+'-01'],
    ["DELETE FROM client_memberships"],
    ...[['oak','arjun'],['drift','diya'],['cove','isha'],['moss','omar']].map(([id,owner])=>['INSERT INTO client_memberships VALUES(?,?)',id,owner])
  ]
  await api.prepare(statements,state=>{
    const {oak,drift,cove,moss}=state.brands
    const ad=(ad,platform,spend,impressions,leads)=>({ad,platform,status:'Active',spend:spend*100,impressions,leads})
    cove.budget={agreed:3500000,prepaid:700000}
    cove.ads=[ad('Studio collection','Instagram',12100,56400,38),ad('Pop-up invites','Facebook',6200,21800,20)]
    moss.budget={agreed:2000000,prepaid:null}
    moss.ads=[ad('Plant care workshop','Facebook',8100,39500,26),ad('Garden essentials','Instagram',4500,18220,12)]
    state.contacts.push({id:'cove',email:'riya@example.test',enabled:true},{id:'moss',email:'anya@example.test',enabled:true})
    const p=oak.posts.find(p=>p.id==='loom')
    oak.posts.push({...p,id:'winter',title:'Winter layers at Oak & Linen',due:p.due-7*3600000,
      caption:'An extra layer for slow mornings. Discover the winter collection.',state:'changes',
      history:[{event:'Changes requested',body:'Please start with the blanket close-up and show the store name at the end.',actor:'meera@example.test',at:Date.now()-3960000,revision:1}]})
    const edit=oak.posts.find(p=>p.id==='linen')
    edit.state='review';edit.revision=2
    edit.history=[{event:'Revision sent',body:'The new caption is ready for review.',actor:'SMT',at:Date.now()-3600000,revision:2}]
    const coffee=drift.posts.find(p=>p.kind==='reel')
    coffee.state='changes';coffee.history=[{event:'Changes requested',body:'Can we add the subscription offer to the final frame?',actor:'kabir@example.test',at:Date.now()-8100000,revision:1}]
    return state
  })
  const month=monthOf()
  const history=[42000,57500,51000,84500,62200].map((fees,i)=>({
    month:monthOf(i-5),income:fees*100,spend:[28200,31000,35500,41400,32600][i]*100
  }))
  return {
    history,started:month,expenses:[['Payroll','Team salaries',24000],['Software','Design & hosting tools',3800],['Studio','Studio rent',6000],['Freelancers','Video editing',3400],['Operations','Travel',1300]]
      .map(([category,title,value],i)=>({id:'expense'+i,category,title,amount:value*100,date:month+'-'+String(Math.max(1,+date().slice(-2)-i*3)).padStart(2,'0')})),
    stages:{review:'In progress',layout:'In progress',mobile:'Blocked',shots:'In progress'},
    visits:['oak','drift','cove','oak','drift','oak'].map((client,i)=>({client,at:Math.max(Date.parse(month+'-01T00:00:00+05:30'),Date.now()-(i+1)*43200000)})),
    completed:{},version:1
  }
}

export function overview(snapshot,extra,role){
  const {state,tables:w}=snapshot,today=date(),month=monthOf()
  const teams=Object.keys(names).map(id=>({id,name:names[id],lead:leaders[id],people:w.staff.filter(s=>members[id].includes(s.id)).map(s=>({name:s.name,id:s.id}))}))
  const clients=w.clients.filter(c=>c.active).map(c=>{
    const b=state.brands[c.id],team=group(c.owner)
    const person=w.client_memberships.find(m=>m.client===c.id&&members[team].includes(m.staff))?.staff||leaders[team]
    const mgr={mapping:extra.channels?.[c.id],posts:b.posts,ads:b.ads,budget:b.budget,bills:b.bills,projects:b.engagements,industry:c.industry,version:'1-'+state.version}
    const enabled=state.contacts.some(a=>a.id===c.id&&a.enabled)
    const visits=extra.visits.filter(v=>v.client===c.id&&new Date(v.at+19800000).toISOString().startsWith(month))
    return {id:c.id,name:c.name,team,person,enabled,reporting:reportingStatus(extra,c.id,today),spend:sum(b.ads,'spend'),leads:sum(b.ads,'leads'),impressions:sum(b.ads,'impressions'),
      ...(role==='manager'?mgr:{
        visits:visits.length,last:visits.at(-1)?.at||null,
        posts:b.posts.filter(p=>!['draft','published'].includes(p.state))
      })}
  })
  const tasks=w.tasks.flatMap(t=>{
    const resource=w.deliverables.find(d=>d.id===t.deliverable)
    const brand=clients.find(c=>c.id===w.engagements.find(e=>e.id===resource?.engagement)?.client)
    if(!brand)return []
    const link=state.tasks.find(v=>v.id===t.id)
    const stage=t.done?'Done':extra.stages[t.id]||'To do'
    return [{id:t.id,client:brand.id,title:t.title,owner:t.owner,team:t.done?group(t.owner):brand.team,stage,due:t.due,
      overdue:!t.done&&t.due<today,post:link?.post,doneOn:t.done?(extra.completed[t.id]||extra.started+'-01'):null}]
  })
  const requests=(extra.founderRequests||[]).flatMap(request=>{
    const task=tasks.find(t=>t.id===request.id)
    return task?[{...request,owner:task.owner,stage:task.stage,due:task.due}]:[]
  })
  const shared={today,month,adjustments:extra.adjustments||[],version:extra.version,revision:extra.revision??extra.version,teams,clients,tasks,requests}
  shared.milestones=milestones(w.engagements,clients,today)
  if(role==='manager'){
    for(const c of clients)c.pace=pacing(c,today)
    const queue=priorities(shared)
    return {...shared,queue,plan:managerTools(shared,extra,queue)}
  }
  const invoices=receivables(w,today)
  const payments=w.receipts.map(r=>{
    const invoice=w.installments.find(i=>i.id===r.installment)
    const e=w.engagements.find(e=>e.id===invoice?.engagement)
    return {amount:r.amount,date:r.date,clientId:e?.client,client:w.clients.find(c=>c.id===e?.client)?.name||'Archived client',title:invoice?.title}
  })
  const income=sum(payments.filter(p=>p.date.startsWith(month)),'amount')
  const spend=sum(extra.expenses.filter(p=>p.date.startsWith(month)),'amount')
  const history=extra.history.map(row=>({...row,archived:true}))
  for(let offset=-5;offset<=0;offset++){
    const m=monthOf(offset)
    if(m>=extra.started)history.push({month:m,income:sum(payments.filter(p=>p.date.startsWith(m)),'amount'),spend:sum(extra.expenses.filter(p=>p.date.startsWith(m)),'amount')})
  }
  return {...shared,history:history.slice(-6),payments,expenses:extra.expenses,categories,income,spend,
    invoices,watchlist:watchlist(shared,invoices),outstanding:sum(invoices,'balance'),plan:founderTools(shared,extra,invoices,payments)}
}

export async function change(api,extra,role,input,notify){
  return api.serial(async()=>{
    check(input.version===(extra.revision??extra.version),'The dashboard changed. Close and reopen this form.')
    const snapshot=api.snapshot(),view=overview(snapshot,extra,role),w=snapshot.tables
    const {op}=input
    if(editPlan(view,extra,role,input)){notify();return}
    if(role==='founder'){
      if(op==='request'){
        const c=view.clients.find(c=>c.id===input.brand)
        check(c,'Select an active client.')
        const post=c.posts.find(p=>p.id===input.post)
        check(!input.post||post,'This post is no longer available for that client.')
        const message=line(input.message,800)
        check(valid(input.due)&&input.due>=date(),'Choose a target date from today onwards.')
        const resource=w.deliverables.find(d=>w.engagements.some(e=>e.id===d.engagement&&e.client===c.id))
        check(resource,'This client needs a project deliverable first.')
        const id=randomUUID(),owner=leaders[c.team]
        const title=('Founder request · '+(post?.title||message)).slice(0,116)
        const request={id,client:c.id,message,created:date(),post:post?.id,postTitle:post?.title,revision:post?.revision,retention:!!input.retention}
        // Keep internal request text out of the client-facing post and discussion.
        await api.prepare([
          ['INSERT INTO tasks VALUES(?,?,?,?,?,NULL,0)',id,resource.id,title,owner,input.due],
          ['INSERT INTO activity(client,actor,detail) VALUES(?,?,?)',c.id,'Founder',title]
        ],records=>{
          extra.founderRequests=[request,...(extra.founderRequests||[])]
          return records
        })
        return
      }
      check(op==='expense'||op==='remove','Only company expenses can be changed here.')
      const i=extra.expenses.findIndex(e=>e.id===input.id)
      if(op==='remove'){
        check(i>=0,'Expense unavailable.')
        extra.expenses.splice(i,1)
      }else{
        check(categories.includes(input.category)&&valid(input.date)&&input.date<=date()&&input.date.slice(0,7)>=extra.started,'Choose a valid expense date and category.')
        check(Number.isSafeInteger(input.amount)&&input.amount>0&&input.amount<1e12,'Enter a positive expense.')
        const item={id:i>=0?input.id:randomUUID(),category:input.category,amount:input.amount,date:input.date,title:line(input.title)}
        if(i>=0)extra.expenses[i]=item
        else extra.expenses.unshift(item)
      }
      notify();return
    }
    const c=view.clients.find(c=>c.id===input.brand)
    check(c,'Select an active client.')
    if(op==='mapAccounts'||op==='importAds')return updateChannels(api,extra,c,view,input,notify)
    if(op==='correctInvoice'){
      const bill=c.bills.find(b=>b.id===input.id)
      check(bill,'Select an invoice for this client.')
      const {amount}=input,paid=sum(bill.receipts,'amount')
      check(Number.isSafeInteger(amount)&&amount>0&&amount<1e12&&amount!==bill.amount,'Enter a different positive total.')
      check(amount>=paid,'The corrected total cannot be below payments already received.')
      const reason=line(input.reason,180)
      const revision=(extra.adjustments||[]).filter(a=>a.invoice===bill.id).length+1
      const entry={invoice:bill.id,client:c.id,title:bill.title,revision,reason,date:date(),before:bill.amount,amount}
      await api.prepare([
        ['UPDATE installments SET amount=? WHERE id=?',amount,bill.id],
        ['INSERT INTO activity(client,actor,detail) VALUES(?,?,?)',c.id,'Manager','Corrected invoice '+bill.id+' · '+reason]
      ],records=>{
        extra.adjustments=[entry,...(extra.adjustments||[])]
        return records
      })
      return
    }
    if(['invoice','paid','create','revise','budget','ad'].includes(op)){
      if(op==='invoice')check(valid(input.due)&&input.due>=date()&&c.enabled,'Choose an invited client and a current or future due date.')
      if(op==='revise'){
        const key='post-'+c.id+'-'+input.id
        const prior=extra.planning.deadlines[key]
        delete extra.planning.deadlines[key]
        try{await api.applyAction({...input,version:c.version},true)}
        catch(e){if(prior)extra.planning.deadlines[key]=prior;throw e}
      }else if(op==='ad'&&extra.adImports?.[c.id]){
        const batch=extra.adImports[c.id],prior=batch.manual
        batch.manual=true
        try{await api.applyAction({...input,version:c.version},true)}
        catch(err){batch.manual=prior;throw err}
      }else await api.applyAction({...input,version:c.version},true)
      return
    }
    const team=view.teams.find(t=>t.id===(op==='assign'?input.team:c.team))
    check(team?.people.some(p=>p.id===input.owner),'Choose someone on the assigned team.')
    if(op==='assign'){
      await api.prepare([
        ['UPDATE clients SET owner=? WHERE id=?',team.lead,c.id],
        ['DELETE FROM client_memberships WHERE client=?',c.id],
        ['INSERT INTO client_memberships VALUES(?,?)',c.id,input.owner],
        ['UPDATE tasks SET owner=? WHERE done=0 AND deliverable IN (SELECT d.id FROM deliverables d JOIN engagements e ON e.id=d.engagement WHERE e.client=?)',input.owner,c.id],
        ['INSERT INTO activity(client,actor,detail) VALUES(?,?,?)',c.id,'Manager','Assigned to '+team.name+' · '+input.owner]
      ])
      return
    }
    check(op==='task','Unknown manager action.')
    const t=view.tasks.find(t=>t.id===input.id)
    check(!input.id||t&&t.client===c.id,'Task unavailable.')
    check(!t?.post,'Reply to the client request to complete this task.')
    const id=t?.id||randomUUID(),done=Number(input.stage==='Done'),title=line(input.title,120)
    const hours=Number(input.estimate??extra.planning.estimates['task-'+id]??extra.planning.estimates[id]??2)
    check(Number.isFinite(hours)&&hours>=0&&hours<=1000&&Number.isInteger(hours*4),'Enter a valid number of hours.')
    const request=extra.founderRequests?.find(r=>r.id===id)
    const reply=request&&input.reply?.trim()?line(input.reply,800):null
    check(valid(input.due)&&['To do','In progress','Blocked','Done'].includes(input.stage),'Choose a due date and status.')
    const resource=w.deliverables.find(d=>c.projects.some(e=>e.id===d.engagement))
    check(resource,'This client needs a project deliverable first.')
    const stmt=t?['UPDATE tasks SET title=?,owner=?,due=?,done=? WHERE id=?',title,input.owner,input.due,done,id]:
      ['INSERT INTO tasks VALUES(?,?,?,?,?,NULL,?)',id,resource.id,title,input.owner,input.due,done]
    await api.prepare([stmt,['INSERT INTO activity(client,actor,detail) VALUES(?,?,?)',c.id,'Manager',title+' · '+input.stage]],records=>{
      if(reply)request.reply=reply
      extra.planning.estimates['task-'+id]=hours
      extra.stages[id]=input.stage
      if(done)extra.completed[id]=t?.doneOn||date()
      else delete extra.completed[id]
      return records
    })
  })
}
