import test from 'node:test'
import assert from 'node:assert/strict'
import {ReportRange as R} from './ranges.mjs'
const instagram=(start,end,views,extra={})=>({start,end,channels:{instagram:{kind:'Imported',totals:{views,reach:50},...extra}}})
const read=(periods,a,b)=>R.report({periods},'instagram',a,b)

test('Calendar presets handle Mondays, leap years and year boundaries',()=>{
 const get=(now,key)=>R.presets(now).find(([name])=>name===key).slice(2)
 assert.deepEqual(get('2025-01-01','lastMonth'),['2024-12-01','2024-12-31'])
 assert.deepEqual(get('2025-01-01','week'),['2024-12-30','2025-01-01'])
 assert.deepEqual(get('2024-03-05','lastMonth'),['2024-02-01','2024-02-29'])
 assert.deepEqual(get('2025-01-01','15'),['2024-12-18','2025-01-01'])
 assert.equal(R.days(...get('2025-01-01','lastYear')),366)
 assert.equal(R.valid('2024-02-30','2024-03-02','2024-04-01'),false)
 assert.equal(R.valid('2024-01-01','2025-01-01','2025-02-01'),false)
 assert.equal(R.valid('2024-01-01','2024-12-31','2024-12-31'),true)
 assert.equal(R.valid('2024-01-01','2024-01-02','2024-01-01'),false)
})
test('Do not estimate smaller dates from totals or aggregate unique audiences',()=>{
 const first=instagram('2024-01-01','2024-01-07',100)
 const next=instagram('2024-01-08','2024-01-14',200)
 assert.equal(read([first],'2024-01-01','2024-01-03'),undefined)
 assert.equal(read([first,next],'2024-01-01','2024-01-15'),undefined)
 assert.deepEqual(read([first,next],'2024-01-01','2024-01-14').totals,{views:300})
 assert.equal(read([first,next],'2024-01-08','2024-01-14').previous.views,100)
 assert.equal(read([first,next],'2024-01-08','2024-01-14').totals.reach,50)
})
test('Daily data is sliced inclusively and later updates win for overlapping days',()=>{
 const older=instagram('2024-01-01','2024-01-04',10,{daily:{views:[1,2,3,4]},updated:1})
 const newer=instagram('2024-01-03','2024-01-05',30,{daily:{views:[10,10,10]},updated:2})
 const r=read([older,newer],'2024-01-02','2024-01-05')
 assert.equal(r.totals.views,32)
 assert.deepEqual(r.daily.views,[2,10,10,10])
 assert.equal(read([older,newer],'2024-01-03','2024-01-03').totals.views,10)
 const withGap=instagram('2024-01-06','2024-01-07',42)
 assert.equal(read([older,withGap],'2024-01-01','2024-01-07'),undefined)
})
test('Charts use daily, weekly and calendar month buckets with partial edge buckets',()=>{
 for(const [start,end,label,count] of [['2024-02-01','2024-02-15','Daily',15],['2024-02-01','2024-02-29','Weekly',5],['2024-01-01','2024-12-31','Monthly',12],['2024-01-15','2024-04-15','Monthly',4]]){
   const n=R.days(start,end)
   const s=R.series({daily:{views:Array(n).fill(1)}},'instagram',start,end)
   assert.equal(s.label,label)
   assert.equal(s.points.length,count)
   assert.equal(s.points[0].a,start)
   assert.equal(s.points.at(-1).b,end)
   assert.equal(R.sum(s.points.map(p=>p.v)),n)
 }
})
test('Legacy 28-day weeks and new intervals with matching end dates coexist',()=>{
 const old=instagram(undefined,'2024-01-28',100,{weeks:[10,20,30,40]})
 const single=instagram('2024-01-28','2024-01-28',3)
 const data=[single,old]
 assert.equal(read(data,'2024-01-01','2024-01-28').totals.views,100)
 assert.equal(read(data,'2024-01-28','2024-01-28').totals.views,3)
 assert.equal(read(data,'2024-01-08','2024-01-21').totals.views,50)
 assert.equal(read(data,'2024-01-08','2024-01-09'),undefined)
})
