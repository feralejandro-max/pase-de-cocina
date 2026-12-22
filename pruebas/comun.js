// Prueba la web con PostgreSQL y PostgREST reales; sesión, archivos, función y tiempo real son simulados.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),cr=require('crypto'),{execFileSync}=require('child_process');
const W=__dirname+'/../web/',U='https://demo.supabase.co',cl={'admin@x.es':'clave-admin'},arch={},socks=new Set;const est={fallos:0};
const sql=q=>execFileSync('psql',['-h','127.0.0.1','-p','5544','-U','postgres','-qAtc',q]).toString().trim();
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=(id,e)=>{const h=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,email:e,role:'authenticated',exp:Date.now()/1e3+3600|0});return h+'.'+cr.createHmac('sha256','secreto-local-de-pruebas-0123456789abcdef').update(h).digest('base64url')};
const bien=(n,x)=>{console.log(x?'bien ':'FALLO',n);if(!x)est.fallos++};
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'};
const J=(r,o,s=200)=>r.fulfill({status:s,headers:CORS,contentType:'application/json',body:JSON.stringify(o)});
async function abre(b,w=1280){const cx=await b.newContext({viewport:{width:w,height:900},acceptDownloads:true,permissions:['clipboard-read','clipboard-write']}),p=await cx.newPage();p.setDefaultTimeout(6000);p.er=[];p.on('pageerror',e=>p.er.push(e.message));p.on('console',m=>m.type()=='error'&&!/fonts|ERR_/.test(m.text())&&p.er.push(m.text()));p.on('dialog',d=>d.accept());
 await cx.route(/fonts\./,r=>r.abort());
 await cx.route('https://app.local/**',r=>{const f=new URL(r.request().url()).pathname.slice(1)||'index.html';if(f=='config.js')return r.fulfill({contentType:'text/javascript',body:`window.CONFIG={url:'${U}',clave:'publica'}`});r.fulfill({contentType:f.endsWith('.js')?'text/javascript':'text/html',body:fs.readFileSync(W+f)})});
 await cx.route(U+'/**',async r=>{const q=r.request(),u=new URL(q.url()),m=q.method();if(m=='OPTIONS')return r.fulfill({status:200,headers:CORS});const us=t=>JSON.parse(Buffer.from(t.split('.')[1],'base64url'));
  if(u.pathname=='/auth/v1/token'){const {email,password}=q.postDataJSON();if(cl[email]!==password)return J(r,{code:'invalid_credentials',msg:'Invalid login credentials'},400);const id=sql(`select id from auth.users where email='${email}'`);return J(r,{access_token:jwt(id,email),refresh_token:'r',token_type:'bearer',expires_in:3600,user:{id,email,aud:'authenticated'}})}
  if(u.pathname.startsWith('/auth/'))return J(r,{});
  if(u.pathname.startsWith('/rest/v1/')){const h={...q.headers()};delete h.apikey;delete h.host;if(h.authorization=='Bearer publica')delete h.authorization;const x=await fetch('http://127.0.0.1:3055/'+u.pathname.slice(9)+u.search,{method:m,headers:h,body:q.postData()||undefined});const t=await x.text();if(m!='GET'&&u.pathname.endsWith('docs')&&x.ok)avisa(m,q,u);return r.fulfill({status:x.status,headers:{...Object.fromEntries(x.headers),...CORS},body:t})}
  if(u.pathname=='/functions/v1/usuarios'){const d=q.postDataJSON();const id=sql(`insert into auth.users(email) values('${d.correo}') returning id`);sql(`update perfiles set nombre='${d.nombre}',rol='${d.rol}',activo=true where id='${id}'`);cl[d.correo]=d.clave;return J(r,{ok:true})}
  const s=decodeURIComponent(u.pathname);if(s=='/storage/v1/object/list/archivos'){const {prefix,offset}=q.postDataJSON();return J(r,offset?[]:Object.keys(arch).filter(k=>k.startsWith(prefix+'/')).map(k=>({id:k,name:k.slice(prefix.length+1),metadata:{size:arch[k]}})))}
  if(s=='/storage/v1/object/archivos'&&m=='DELETE'){for(const k of q.postDataJSON().prefixes)delete arch[k];return J(r,[])}
  if(s.startsWith('/storage/v1/object/archivos/')){arch[s.slice(28)]=q.postDataBuffer().length;return J(r,{Key:'x'})}
  if(s.startsWith('/storage/v1/object/sign/'))return J(r,{signedURL:'/object/sign/x?token=t'});J(r,{},404)});
 await cx.routeWebSocket(/demo\.supabase\.co/,ws=>{ws.onMessage(t=>{const o=JSON.parse(t),A=Array.isArray(o),[jr,ref,topic,ev]=A?o:[o.join_ref,o.ref,o.topic,o.event],pl=A?o[4]:o.payload,en=(e,p,rf=null)=>ws.send(JSON.stringify(A?[jr,rf,topic,e,p]:{topic,event:e,payload:p,ref:rf}));if(ev=='phx_join'){en('phx_reply',{status:'ok',response:{postgres_changes:pl.config.postgres_changes.map((x,i)=>({id:i+1,...x}))}},ref);socks.add(en)}else en('phx_reply',{status:'ok',response:{}},ref)})});
 await p.goto('https://app.local/');return p}
function avisa(m,q,u){const del=m=='DELETE';let L=[];if(del)L=[{old_record:{col:u.searchParams.get('col').slice(3),id:u.searchParams.get('id').slice(3)}}];else{let d=q.postDataJSON();d=Array.isArray(d)?d:[d];if(d.length>5)return;L=d.map(x=>({record:JSON.parse(sql(`select row_to_json(d) from docs d where col='${x.col}' and id='${x.id}'`))}))}
 for(const e of socks)for(const x of L)e('postgres_changes',{ids:[1],data:{schema:'public',table:'docs',type:del?'DELETE':'UPDATE',commit_timestamp:new Date().toISOString(),columns:[{name:'col',type:'text'},{name:'id',type:'text'},{name:'data',type:'jsonb'},{name:'updated_at',type:'timestamptz'}],errors:null,...x}})}
const entra=async(p,c,k)=>{await p.fill('#co',c);await p.fill('#cl',k);await p.click('#fe .p')},va=async(p,v)=>{await p.evaluate(v=>location.hash=v,v);await p.waitForTimeout(250)},tx=p=>p.locator('main').innerText();
module.exports={chromium,fs,sql,bien,abre,entra,va,tx,est,cl};
