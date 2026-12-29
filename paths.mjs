import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

export const root=fileURLToPath(new URL('.',import.meta.url))
export const sql=name=>readFileSync(new URL('./fixtures/'+name+'.sql',import.meta.url),'utf8')
