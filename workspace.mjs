// Join the portal to the duplicate's temporary D1 tables. All mutation paths are
// serialized, including the recovered app's own form submissions.
import {sql} from './paths.mjs'
import {createDemo} from './approval/model.mjs'
import {examples} from './approval/package.mjs'

export function createWorkspace(){
  const model=createDemo(examples().fixture)
  let db, workspace, current, tail=Promise.resolve(),changed=()=>{}
  const serial=fn=>{
    const task=tail.then(fn)
    tail=task.catch(()=>{})
    return task
  }
  async function readTables(){
    const row=await db.prepare(sql('workspace')).first()
    workspace=Object.fromEntries(Object.entries(row).filter(([k])=>k!=='refreshed').map(([k,v])=>[k,JSON.parse(v)]))
  }
  async function attach(database,records){
    db=database
    await readTables()
    model.restore(records)
    current=model.records()
  }
  async function reload(){
    await readTables()
    model.sync(workspace)
    current=model.records()
    changed()
  }
  async function initialize(database,checkpoint){
    db=database
    for(const name of checkpoint?['schema']:['schema','sample']){
      const queries=sql(name).replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean)
      await db.batch(queries.map(s=>db.prepare(s)))
    }
    if(checkpoint){
      const batch=[]
      for(const table of ['staff','clients','client_memberships','notes','deals','services','engagements','milestones','deliverables','revisions','tasks','requests','installments','assets','receipts','policies','mous','activity']){
        const rows=checkpoint.tables[table]
        const {results}=await db.prepare('PRAGMA table_info('+table+')').all()
        for(const row of rows){
          const fields=results.map(f=>f.name).filter(f=>Object.hasOwn(row,f))
          const stmt='INSERT INTO '+table+' ('+fields.join(',')+') VALUES ('+fields.map(()=>'?').join(',')+')'
          batch.push(db.prepare(stmt).bind(...fields.map(key=>row[key])))
        }
      }
      await db.batch(batch)
      model.restore(checkpoint.state)
    }
    await reload()
  }
  function summary(){
    const entries=Object.entries(current.brands)
    return {
      version:current.version,
      posts:entries.flatMap(([client,b])=>b.posts.filter(p=>!['draft','published'].includes(p.state)).map(p=>({
        client,id:p.id,title:p.title,state:p.state,channel:p.platform==='facebook'?'FB':'IG',
        date:new Date(p.due+19800000).toISOString().slice(0,10),
        feedback:p.state==='changes'?p.history.at(-1)?.body:''
      }))),
      tasks:Object.fromEntries(current.tasks.map(t=>[t.id,{post:t.post,client:t.client}]))
    }
  }
  function action(input,staff){
    return serial(()=>applyAction(input,staff))
  }
  async function applyAction(input,staff){
      if(!input||typeof input.op!=='string'||input.op==='reset')throw Error('Unknown action.')
      const before=current
      let result
      try{
        result=model.run(input,staff)
        if(!result.ok){
          if(input.op==='login'&&!input.preview)changed(result.id)
          return result
        }
        const after=model.records(), event=after.activity[0], b=after.brands[event.client]
        const stmts=[db.prepare('INSERT INTO activity(client,actor,detail,created) VALUES(?,?,?,?)')
          .bind(event.client,event.actor,event.detail,event.created)]
        if(input.op==='feedback'){
          const t=after.tasks[0]
          // A project-less client still has a request in the portal and Requests.
          const candidates=workspace.deliverables.filter(d=>workspace.engagements.some(e=>e.client===t.client&&d.engagement===e.id))
          const deliverable=candidates.find(d=>d.id===t.deliverable)||candidates[0]
          const owner=workspace.clients.find(c=>c.id===t.client)?.owner||'sample'
          if(deliverable)stmts.push(db.prepare('INSERT INTO tasks(id,deliverable,title,owner,due,done) VALUES(?,?,?,?,?,0)')
            .bind(t.id,deliverable.id,t.title,owner,t.due))
        }
        if(input.op==='revise'){
          for(const t of before.tasks.filter(t=>!t.done&&t.post===input.id&&t.client===input.brand)){
            stmts.push(db.prepare('UPDATE tasks SET done=1 WHERE id=?').bind(t.id))
          }
        }
        if(input.op==='invoice'){
          const i=b.bills.at(-1)
          stmts.push(db.prepare('INSERT INTO installments(id,engagement,title,amount,due) VALUES(?,?,?,?,?)')
            .bind(i.id,i.engagement,i.title,i.amount,i.due))
        }
        if(input.op==='paid'){
          const r=b.bills.find(i=>i.id===input.id).receipts.at(-1)
          stmts.push(db.prepare('INSERT INTO receipts(id,installment,amount,date,reference) VALUES(?,?,?,?,?)')
            .bind(r.id,input.id,r.amount,r.date,'Portal demo'))
        }
        await db.batch(stmts)
        current=after
        if(input.op==='feedback'||input.op==='revise'||input.op==='paid'||input.op==='invoice'){
          await readTables()
        }
        changed()
        return result
      }catch(e){
        if(current===before)model.restore(structuredClone(before))
        throw e
      }
  }
  return {initialize,attach,action,summary,serial,reload,applyAction,
    observe:fn=>{changed=fn},
    snapshot:()=>({tables:workspace,state:current}),
    prepare:async (statements,extend)=>{
      if(statements.length)await db.batch(statements.map(([sql,...args])=>db.prepare(sql).bind(...args)))
      if(extend)model.restore(extend(model.records()))
      await reload()
    }}
}
