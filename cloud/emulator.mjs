import {createHash,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Miniflare} from 'miniflare'
import {root} from '../paths.mjs'
import './build.mjs'

export function emulator(port=0){
  const out=join(root,'runtime','cloud'),name='smt-studio-review'
  const keys=Object.fromEntries(['oak','drift','moss','cove','founder','manager'].map(id=>[id,randomBytes(24).toString('base64url')]))
  const hashes=Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,createHash('sha256').update(v).digest('hex')]))
  const code=readFileSync(join(out,'worker.mjs'),'utf8')
  const mf=new Miniflare({host:'127.0.0.1',port,cf:false,telemetry:{enabled:false},workers:[{config:{
   name,compatibilityDate:'2026-12-15',
   manifest:{mainModule:'worker.mjs',modulesRoot:out,modules:{'worker.mjs':{type:'esm',contents:code}}},
   exports:{Studio:{type:'durable-object',storage:'sqlite'}},
   env:{STUDIO:{type:'durable-object',worker:name,exportName:'Studio'},ASSETS:{type:'assets'},REVIEW_HASHES:{type:'text',value:JSON.stringify(hashes)}},
   assets:{directory:join(out,'assets'),hasUserWorker:true,runWorkerFirst:true}
  },dev:{rootPath:out}}]})
  return {mf,keys,name}
}
