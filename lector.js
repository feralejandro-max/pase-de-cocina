/* Lee en el propio navegador los dos PDF de Opera: «Event List Detailed» y «PKG». No envía el archivo a ningún sitio. */
window.LECTOR=(()=>{
const FE=/^(\d\d)\/(\d\d)\/(\d\d)$/,fe=s=>{const m=s.match(/(\d\d)\/(\d\d)\/(\d\d)/);return m?`20${m[3]}-${m[2]}-${m[1]}`:''},sum=(d,n)=>{const x=new Date(d+'T12:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const sin=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
/* Clave de un tipo: sin códigos de proyecto, para que «13973 Finger buffet» y «Finger buffet» sean lo mismo */
const clave=t=>sin(t).replace(/\b\w*\d\w*\b/g,'').replace(/ +/g,' ').trim()||sin(t);
const NO=/\b(des)?montaje\b|\bset ?up\b|barra libre|open bar|\bcopas?\b|\bbloqueo\b|\btickets?\b|\bgastos?\b|\breservado\b|\bcomprobacion\b/,
 SI=/coffee|\bcafe\b|finger|buffet|\bbufe|lunch|dinner|breakfast|brunch|almuerzo|\bcomida|\bcena|desayuno|\bcoc?k?t(ai|e)l|\bvi[nñ]o|banquete|\bboda|welcome (drink|recep)|aperitivo|merienda|catering|canape|snack|picnic|menu/;
const deCocina=(t,man={})=>{const k=clave(t);return k in man?!!man[k]:!NO.test(k)&&SI.test(k)};
/* Un mismo nombre corto para cada servicio, venga como venga escrito; null si no es uno de los habituales */
const COMO=[[/coffee/,'Coffee break'],[/finger/,'Finger buffet'],[/working lunch/,'Working lunch'],[/working breakfast/,'Working breakfast'],[/(?=.*(buffet|bufe|media pension))(?=.*(dinner|\bcena))/,'Cena buffet'],[/(?=.*(buffet|bufe|media pension))(?=.*(lunch|almuerzo|comida))/,'Almuerzo buffet'],[/breakfast|desayuno/,'Desayuno'],[/buffet|\bbufe/,'Buffet'],[/\bcoc?k?t(ai|e)l|\bcock/,'Cóctel'],[/\bvi[nñ]o/,'Vino español'],[/welcome (drink|recep)/,'Welcome drink'],[/dinner|\bcena/,'Cena'],[/lunch|almuerzo|\bcomida/,'Almuerzo']];
const nombre=t=>{const k=sin(t);return NO.test(k)||!SI.test(k)?null:COMO.find(c=>c[0].test(k))?.[1]||null};
/* ¿el texto original añade algo (código, grupo, motivo) al nombre corto? */
const extra=t=>!!sin(t).replace(/\b(coffee|break|finger|buffet|bu|working|lunch|breakfast|dinner|cena|almuerzo|comida|desayuno|media|pension|coc?k?t(ai|e)l|vino|espanol|welcome|drink|de)\b/g,'').trim();
async function paginas(buf){const P=await import('./pdf/pdf.min.mjs?v=5.4.624');P.GlobalWorkerOptions.workerSrc='pdf/pdf.worker.min.mjs?v=5.4.624';
 const T=P.getDocument({data:new Uint8Array(buf)}),D=await T.promise,R=[];for(let i=1;i<=D.numPages;i++){const c=await(await D.getPage(i)).getTextContent();R.push(c.items.filter(x=>x.str.trim()).map(x=>({s:x.str.trim(),x:x.transform[4],y:x.transform[5],r:x.transform[4]+x.width})))}
 await T.destroy();return R}
/* fecha y hora de impresión: arriba a la derecha */
const impreso=I=>{const d=I.filter(i=>FE.test(i.s)&&i.x>650).sort((a,b)=>b.y-a.y)[0],h=I.filter(i=>/^\d\d:\d\d$/.test(i.s)&&i.x>650).sort((a,b)=>b.y-a.y)[0];return(d?fe(d.s):'')+' '+(h?h.s:'')};
const cerca=(L,r)=>L.reduce((a,b)=>Math.abs(b.r-r)<Math.abs(a.r-r)?b:a);
function pkg(P){const dias={};let ts='';for(const I of P){const cab=I.find(i=>i.s=='Date'&&i.x<60);if(!cab)continue;ts=ts||impreso(I);
  const H=I.filter(i=>Math.abs(i.y-cab.y)<4),pos=n=>H.find(i=>i.s==n),tot=pos('Total'),K=H.filter(i=>/^[A-Z]{3,5}$/.test(i.s)&&i.s!='Total');
  for(const n of ['Rooms','Adults','Children','Total'])if(!pos(n))throw Error('Al PKG le falta la columna '+n);if(!K.length)throw Error('El PKG no trae desayunos ni comidas');
  const cols=[{k:'hab',r:pos('Rooms').r},{k:'ad',r:pos('Adults').r},{k:'ni',r:pos('Children').r},...H.filter(i=>/^(Arr|Dep)\./.test(i.s)).map(i=>{const u=I.find(j=>/^(Prs|Rms)\.$/.test(j.s)&&i.y-j.y>4&&i.y-j.y<14&&Math.abs((j.x+j.r-i.x-i.r)/2)<12);return{k:u?(i.s[0]=='A'?'l':'s')+(u.s[0]=='P'?'p':'h'):'',r:i.r}}),...K.map(i=>({k:i.s,r:i.r})),{k:'tot',r:tot.r}];
  for(const f of I.filter(i=>FE.test(i.s)&&i.x<60&&i.y<cab.y)){const d=fe(f.s),o={c:{}};
   for(const i of I)if(Math.abs(i.y-f.y)<4&&/^[\d.,]+$/.test(i.s)){const c=cerca(cols,i.r),n=+i.s.replace(/[.,]/g,'');if(!c.k)continue;if(/^[A-Z]/.test(c.k))o.c[c.k]=n;else o[c.k]=n}
   for(const k of ['hab','ad','ni','lp','sp','lh','sh','tot'])if(o[k]==null)throw Error('No leo bien el PKG del '+f.s);
   if(Object.values(o.c).reduce((a,b)=>a+b,0)!=o.tot)throw Error('Los servicios del '+f.s+' no suman el total del PKG');delete o.tot;dias[d]=o}
 }
 if(!Object.keys(dias).length)throw Error('El PKG no tiene días');return{tipo:'pkg',ts,dias}}
const CAB=new Set(['Property','Event','Event ID','Event Status','Event Time','Total Time','Doorcard','Function room','EXP','GTD','ACT','Setup','Account Name','Bus Block/Cat Status','Business Block Name','Represented by','Cat/Sal Mgr.','Bus. Block','Room Nights']);
function eventos(P){const dias={};let ts='',C=null,d='',b=null,e=null,n=0,ids=0,ran=P.flat().map(i=>i.s.match(/Date: (\S+) To (\S+)/)).find(Boolean);if(!ran)throw Error('La lista de eventos no dice qué fechas cubre');
 const ini=fe(ran[1]),fin=fe(ran[2]);if(!ini||!fin||sum(ini,62)<fin)throw Error('No entiendo las fechas de la lista de eventos');for(let x=ini;x<=fin;x=sum(x,1))dias[x]=[];
 for(const I of P){ts=ts||impreso(I);const h=n=>I.find(i=>i.s==n);if(h('Event ID'))C=Object.fromEntries(['Event','Event ID','Event Status','Event Time','Total Time','Doorcard','Function room','EXP','GTD','ACT','Setup','Business Block Name','Represented by'].map(n=>[n,h(n)||C?.[n]]));
  const pie=h('Filter')?.y??0,top=h('Account Name')?.y??1e9,B=I.filter(i=>i.y>pie+4&&i.y<top+16&&!CAB.has(i.s)).sort((p,q)=>q.y-p.y),F=[];for(const i of B){const u=F.at(-1);if(u&&u[0].y-i.y<2.6)u.push(i);else F.push([i])}
  for(const f of F){const en=(a,z)=>f.filter(i=>i.x>a-6&&i.x<z-6).sort((p,q)=>p.x-q.x).map(i=>i.s).join(' '),fd=f.find(i=>FE.test(i.s)&&i.x<60);
   if(fd){const x=fe(fd.s);if(x!=d){d=x;b=e=null}}
   const bl=f.find(i=>/^[A-Z]{3}\/[A-Z]{3}$/.test(i.s)&&i.x<230),id=C?.['Event ID']&&f.find(i=>/^\d{5,9}$/.test(i.s)&&Math.abs(i.x-C['Event ID'].x)<14);
   const nb=C?.['Business Block Name'],tb=nb?en(nb.x,C['Represented by']?.x??420):'';
   if(id&&f.some(i=>/^H\d+$/.test(i.s)&&i.x<60)){ids++;if(!dias[d])throw Error('Hay un evento sin fecha en la lista');
    e={id:id.s,t:en(C.Event.x,C['Event ID'].x),b:b?b.n:'',e:en(C['Event Status'].x,C['Event Time'].x),h:en(C['Event Time'].x,C['Total Time'].x),l:en(C['Function room'].x,C.EXP.x-6)};
    for(const i of f)if(/^\d{1,5}$/.test(i.s)&&i.r>C.EXP.x-8&&i.x<C.Setup.x-6){const c=cerca([{k:'p',r:C.EXP.r},{k:'g',r:C.GTD.r},{k:'a',r:C.ACT.r}],i.r);e[c.k]=+i.s}
    e.b0=b;dias[d].push(e);n++}
   else if(bl){b={n:tb};e=null}
   else if(e){const t=en(C.Event.x,C['Event ID'].x),l=en(C['Function room'].x,C.EXP.x-6);if(t)e.t+=' '+t;if(l)e.l+=' '+l}
   else if(b&&tb)b.n+=' '+tb}}
 const cod=P.flat().filter(i=>C?.['Event ID']&&/^\d{5,9}$/.test(i.s)&&Math.abs(i.x-C['Event ID'].x)<14).length;if(cod!=n)throw Error(`Solo leo ${n} de ${cod} eventos de la lista`);
 for(const L of Object.values(dias)){for(const x of L){x.b=x.b0?x.b0.n:'';delete x.b0;x.t=x.t.replace(/^H\d+ /,'');if(!x.t||!/^\d\d:\d\d-\d\d:\d\d$/.test(x.h))throw Error('No leo bien el evento '+x.id)}L.sort((a,c)=>a.h<c.h?-1:a.h>c.h?1:0)}
 return{tipo:'eventos',ts,dias}}
async function lee(file){let P;try{P=await paginas(await file.arrayBuffer())}catch(e){throw Error('No puedo abrir este archivo como PDF')}
 const t=P.flat().map(i=>i.s).join(' ');if(/PKG BREAKFAST|pkgforecast/i.test(t))return pkg(P);if(/Event List Detailed/i.test(t))return eventos(P);throw Error('No es una lista de eventos ni un PKG')}
return{lee,deCocina,clave,nombre,extra}})();
