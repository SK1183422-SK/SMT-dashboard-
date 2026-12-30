// The public showcase has a separate SQLite-backed Studio. It has no private
// clients, sessions, invoices or messages. Editors must hold a valid staff
// session in the private workspace for the matching role on every request.
const demoBrands={oak:'Oak & Linen',drift:'Drift Coffee',cove:'Cove Studio',moss:'Moss Garden'}
const demoRoles={client:'Client',manager:'Manager',founder:'Founder'}
function demoHeader(role,editing,brand){
 const sections=Object.entries(demoRoles).map(([id,label])=>
   `<a href="/demo/${id}/" ${id===role?'aria-current="page"':''}>${label}</a>`).join('')
 const clients=role==='client'?`<details><summary>${demoBrands[brand]}</summary><div>${Object.entries(demoBrands).map(([id,label])=>
   `<a href="/demo/client/?demo=${id}" ${brand===id?'aria-current="true"':''}>${label}</a>`).join('')}</div></details>`:''
 const links=editing?`<a href="/demo/" target="_blank" rel="noopener noreferrer">View public link ↗</a><a href="/${role}/">Back to private dashboard</a>`:sections
 return `<aside id="demoBar" class="${editing?'editing':''}" aria-label="Public demo">
  <strong>${editing?'Editing public demo · Anyone can see saved changes':'Public demo · View only'}</strong>
  <div class="demoLinks">${links}</div>${clients}</aside>`
}
function demoPage(role,editing,brand){
 const src=role==='client'?portalHtml.replace('__BRAND__',brand).replace('__PREVIEW__','yes'):staffHtml.replaceAll('__ROLE__',role)
 return html(src.replace('<html ',`<html data-showcase="${editing?'edit':'view'}" `)
   .replace('</head>','<link rel="stylesheet" href="/showcase.css"></head>')
   .replace('<body>','<body>'+demoHeader(role,editing,brand)))
}
async function showcase(request,env,u,header,input){
 const path=u.pathname
 if(path==='/demo'||path==='/demo/'){
   return input?error('View only.',403):Response.redirect(u.origin+'/demo/client/',302)
 }
 if(path.startsWith('/demo/preview/')){
   const media=path.slice('/demo'.length)
   // Only the static sample creatives shipped in this repository.
   if(input||!Object.hasOwn(manifest,media)||!/^\/preview\/[a-z]+\.(png|webm)$/.test(media))return error('Unavailable.',404)
   return env.ASSETS.fetch(new Request(u.origin+media,{method:request.method,headers:request.headers}))
 }
 if(path==='/demo/employee/'||path==='/demo/employee/view'){
   if(input)return error('This public demo is view only.',403)
   if(path.endsWith('/'))return html(employeeHtml.replace('data-employee','data-public data-employee'))
   return env.STUDIO.getByName('smt-public-showcase-v1').showcaseView('employee',null,{})
 }
 const routeMatch=path.match(/^\/demo\/(edit\/)?(client|manager|founder)\/(view|change|client-action)?$/)
 if(!routeMatch)return error('Unavailable.',404)
 const [,editor,role,action]=routeMatch
 const editing=!!editor
 if(editing){
   if(!roles.includes(role))return error('Unavailable.',403)
   const privateStudio=env.STUDIO.getByName('smt-review-v1')
   if(!await privateStudio.canEditDemo(header,role))return !action&&!input?entry():expired()
 }
 const brand=u.searchParams.get('demo')||'oak'
 if(role==='client'&&!Object.hasOwn(demoBrands,brand))return error('Select a sample brand.',400)
 if(!action&&!input)return demoPage(role,editing,brand)
 const demo=env.STUDIO.getByName('smt-public-showcase-v1')
 if(!editing&&role==='client'&&action==='client-action'&&input?.op==='view')
   return demo.showcaseView(role,brand,null)
 if(roles.includes(role)&&action==='view'&&!input)
   return demo.showcaseView(role,null,{version:u.searchParams.get('v'),day:u.searchParams.get('day'),minute:u.searchParams.get('minute')})
 if(editing&&action==='change'&&input)return demo.showcaseEdit(role,input)
 return error('This public demo is view only.',403)
}
