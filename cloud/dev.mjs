import {emulator} from './emulator.mjs'

const {mf,keys}=emulator(Number(process.env.PORT||8787))
const url=await mf.ready
console.log('\nSetMyTrend demo · loopback only · temporary sample data')
console.log('Use one of these local links while this process is running.\n')
for(const [name,key] of Object.entries(keys)){
  console.log(name.padEnd(10),url.origin+'/#access='+key)
}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{
  await mf.dispose()
  process.exit(0)
})
