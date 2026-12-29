import test from 'node:test'
import assert from 'node:assert/strict'
import {examples,page} from './package.mjs'
import {createDemo} from './model.mjs'
function demo(){
 const {run,records}=createDemo(examples().fixture)
 const login=email=>run({op:'login',...run({op:'code',email})}).session
 function role(brand,session){
   const current=()=>run({op:'view',session,brand},!session)
   return {current,save:(op,params={})=>run({op,...params,version:current().version,brand,session},!session)}
 }
 return {run,records,login,role,admin:role('oak'),oak:role('oak',login('meera@example.test')),drift:role('drift',login('kabir@example.test'))}
}
test('New scheduled posts, revised captions and version holds work in both views',()=>{
 const {run,records,admin,oak,drift}=demo()
 const p={title:'New seasonal Reel',caption:'See us on Friday',art:'weave',platform:'facebook',due:Date.now()+2*86400000}
 admin.save('create',p)
 const post=oak.current().posts.at(-1),id=post.id
 assert.equal(post.kind,'reel')
 assert(!drift.current().posts.some(p=>p.id===id))
 assert.throws(()=>drift.save('feedback',{id,message:'No'}))
 assert.throws(()=>oak.save('revise',{id,...p,message:'No'}))
 oak.save('feedback',{id,message:'Change Friday to Sunday'})
 const version=admin.current().version
 assert.equal(records().tasks[0].done,0)
 assert.throws(()=>admin.save('publish',{id}))
 admin.save('revise',{...p,id,caption:'See us on Sunday',message:'Day fixed'})
 assert.throws(()=>run({op:'publish',brand:'oak',id,version},true),/changed/)
 assert.equal(records().tasks[0].done,1)
 assert.equal(oak.current().posts.find(p=>p.id===id).caption,'See us on Sunday')
 assert.throws(()=>admin.save('publish',{id}))
 oak.save('approve',{id});admin.save('publish',{id})
 assert(!oak.current().posts.find(p=>p.id===id))
})
test('Office updates stay within the brand, including payments, ad spend and funds',()=>{
 const {admin,oak,drift}=demo()
 const baseline=drift.current()
 admin.save('budget',{agreed:4000000,prepaid:45000})
 assert.equal(oak.current().budget.prepaid,45000)
 admin.save('ad',{index:-1,name:'Test',status:'Active',platform:'Facebook',spend:900,impressions:8,leads:0})
 assert.equal(oak.current().ads.at(-1).spend,900)
 admin.save('invoice',{service:'Setup',due:'2027-05-01',amount:50000})
 const id=oak.current().bills.at(-1).id
 assert.throws(()=>oak.save('paid',{id,amount:100}))
 admin.save('paid',{id,amount:30000})
 assert.throws(()=>admin.save('paid',{id,amount:30000}))
 assert.equal(oak.current().bills.at(-1).receipts[0].amount,30000)
 assert.deepEqual(drift.current().ads,baseline.ads)
 assert.deepEqual(drift.current().bills,baseline.bills)
})
test('Only invited demo accounts can sign in, and revocation invalidates current sessions and codes',()=>{
 const {admin,login,run,role}=demo(),email='owner@brand.test'
 assert.throws(()=>login(email))
 admin.save('invite',{email})
 const active=role('drift',login(email))
 assert.equal(active.current().id,'oak')
 const pending=run({op:'code',email})
 admin.save('access',{email});assert.throws(()=>active.current())
 admin.save('access',{email});assert.throws(()=>run({op:'login',...pending}))
 assert.throws(()=>active.current())
 assert.ok(login(email))
})
test('Standalone bundle blocks network connections and uses embedded media',()=>{
 const html=page(examples().fixture)
 assert.match(html,/connect-src 'none'/)
 assert.match(html,/data:video\/webm;base64/)
 assert.doesNotMatch(html,/\bfetch\(|https?:\/\/|\/office-action|SMT_D1_READ_TOKEN/)
})
