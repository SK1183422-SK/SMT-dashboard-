import test from 'node:test'
import assert from 'node:assert/strict'
import * as pdf from 'pdf-lib'
import {renderPerformance} from './report-pdf.mjs'

const platforms={instagram:'Instagram',facebook:'Facebook',youtube:'YouTube',ads:'Meta Ads'}
function example(){
 const channels=Object.entries(platforms).map(([key,name])=>({
   name,key,kind:'Sample',metrics:[{name:'Views',value:'12,313',previous:'10,000',delta:23.13}],
   extra:[['Top city','Delhi']],top:[{title:'Original item',value:'2,240'}],
   interval:'Daily',bins:[{date:'31 Dec 2025',text:'1,100',value:1100},{date:'1 Jan 2026',text:'2,200',value:2200}]
 }))
 return {name:'Sample brand',length:2,period:'31 Dec 2025 – 1 Jan 2026',previous:'29 Dec – 30 Dec 2025',partial:true,channels}
}
async function render(t,data){
 const doc=await pdf.PDFDocument.create()
 const lines=[]
 const original=doc.addPage.bind(doc)
 t.mock.method(doc,'addPage',size=>{
   const page=original(size),draw=page.drawText.bind(page)
   t.mock.method(page,'drawText',(s,opts)=>{
     assert.ok(opts.x>=0&&opts.y>=0)
     assert.ok(opts.x+opts.font.widthOfTextAtSize(s,opts.size)<=size[0]+.01)
     lines.push(s)
     return draw(s,opts)
   })
   return page
 })
 await renderPerformance(doc,pdf,data,null)
 const saved=await pdf.PDFDocument.load(await doc.save())
 return {saved,lines}
}
test('A single report carries all four channel headings, client and cross-year dates',async t=>{
 const data=example()
 const {saved,lines}=await render(t,data)
 assert.equal(saved.getPageCount(),2)
 assert.ok(saved.getTitle().includes(data.name))
 for(const channel of Object.values(platforms))assert.equal(lines.filter(v=>v===channel).length,1)
 assert.equal(lines.filter(v=>v===data.period).length,2)
 assert.ok(lines.some(v=>v.includes('Today so far')))
 assert.ok(lines.some(v=>v.includes('23.1%')))
 assert.ok(lines.some(v=>v.includes('SAMPLE DATA')))
})
test('One complete channel prints one page and identifies the missing sources without their metrics',async t=>{
 const data=example()
 for(const row of data.channels.slice(1)){row.missing=true;row.top[0].title='Exclude this title'}
 data.channels[0].kind='Imported'
 data.channels[0].bins=null
 data.channels[0].top[0].title='Caption '.repeat(12)
 const {saved,lines}=await render(t,data)
 assert.equal(saved.getPageCount(),1)
 assert.ok(lines.some(v=>v.includes('Facebook, YouTube, Meta Ads')))
 assert.ok(!lines.includes('Exclude this title'))
 assert.ok(!lines.some(v=>v.includes('SAMPLE DATA')))
 assert.equal(lines.filter(v=>v==='12,313').length,1)
})
test('All missing channels prevent an empty export',async t=>{
 const report=example()
 report.channels.forEach(r=>r.missing=true)
 await assert.rejects(render(t,report),/No complete channel/)
})
