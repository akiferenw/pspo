/* Eşitleme: kayıtlar kişinin kendi GitHub hesabındaki gizli bir gist'te durur.
   Her cihaz yalnızca kendi dosyalarına yazar, okurken hepsi birleşir; böylece iki cihaz birbirini ezemez.
   Her kaydın damgası (w) var, en büyüğü geçerlidir. "app/state" alan alan tutulur. */
(()=>{
const API='https://api.github.com',KT='pspo1-gh',KO='pspo1-gh-own',DESC='PSPO I kayıtları (uygulama yazar, elle değiştirme)',ls=localStorage;
const get=(k,d)=>{try{return JSON.parse(ls.getItem(k))??d}catch(e){return d}},put=(k,v)=>{try{ls.setItem(k,JSON.stringify(v))}catch(e){}};
let cf=get(KT,null),own=get(KO,null);if(!own?.dev)own={dev:Math.random().toString(36).slice(2,8),f:{},dirty:[]};
const M=new Map(),L=new Set();let etag='',ready=false,dead=null,net=true,pt=0,lastPush=0,pushT=0,pollT=0,last=0,hist=[],pulling=null,pushing=false;
const G=window.GIST={get on(){return !!cf?.t},get dead(){return dead},get wait(){return own.dirty.length},get net(){return net},onchange:null};
const note=()=>{try{G.onchange?.()}catch(e){}};
class Er extends Error{constructor(c){super(c);this.code=c}}
async function api(path,o={},t=cf?.t){
  let r;try{r=await fetch(API+path,{...o,cache:'no-store',headers:{accept:'application/vnd.github+json',authorization:'Bearer '+t,...(o.body?{'content-type':'application/json'}:{}),...o.headers}})}catch(e){throw new Er('unavailable')}
  if(r.status===401)throw new Er('revoked');
  if(r.status===403||r.status===429){if(r.headers.get('retry-after')||/rate limit/i.test(await r.clone().text()))throw new Er('resource_exhausted');throw new Er('not_granted')}
  if(r.status>=500)throw new Er('unavailable');return r}
const mix=(p,e)=>{const o=M.get(p);if(o&&o.w>=e.w)return false;M.set(p,e);return true};
let lam=0;const tick=()=>lam=Math.max(Date.now(),lam+1);
for(const f in own.f)for(const p in own.f[f]){mix(p,own.f[f][p]);lam=Math.max(lam,own.f[f][p].w)}
function write(p,d){
  const e={w:tick(),d},f=`${own.dev}-`+(p.startsWith('attempts/')?((d?.day||new Date().toISOString()).slice(0,7)):'canli')+'.json';
  mix(p,e);for(const k in own.f)if(k!==f)delete own.f[k][p];(own.f[f]=own.f[f]||{})[p]=e;if(!own.dirty.includes(f))own.dirty.push(f);put(KO,own);emit();plan();note()}
/* okuma */
const SK='app/state';
function doc(path){
  if(path!==SK){const e=M.get(path);return e&&e.d!==null?e.d:undefined}
  const b=M.get(SK);let o=b?JSON.parse(JSON.stringify(b.d)):{},any=!!b;const bw=b?.w||0;
  for(const [p,e] of [...M].filter(([p,e])=>p.startsWith(SK+'#')&&e.w>bw).sort((x,y)=>x[1].w-y[1].w)){any=true;const ks=JSON.parse(p.slice(SK.length+1));let t=o;ks.slice(0,-1).forEach(k=>{if(!t[k]||typeof t[k]!=='object'||Array.isArray(t[k]))t[k]={};t=t[k]});t[ks[ks.length-1]]=e.d}
  return any?o:undefined}
const cp=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)),meta={fromCache:false};
const snap=p=>{const d=cp(doc(p));return {id:p.split('/')[1],exists:d!==undefined,data:()=>d,metadata:meta}};
const col=c=>({docs:[...M].filter(([p,e])=>p.startsWith(c+'/')&&e.d!==null).map(([p])=>snap(p)).sort((a,b)=>a.id<b.id?-1:1),metadata:meta});
let et=0;function emit(){if(!ready||et)return;et=setTimeout(()=>{et=0;for(const f of [...L])f()},0)}
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length;
function patch(o,pre=[]){for(const k in o){if(plain(o[k]))patch(o[k],[...pre,k]);else write(SK+'#'+JSON.stringify([...pre,k]),o[k])}}
const listen=(f,err)=>{L.add(f);if(ready)setTimeout(f,0);return ()=>L.delete(f)};
const db={
  doc:p=>({get:async()=>{await first();return snap(p)},set:async d=>{await first();write(p,d)},update:async d=>{await first();if(p===SK)patch(d);else write(p,{...doc(p),...d})},delete:async()=>{await first();if(M.get(p)?.d!=null)write(p,null);else emit()},onSnapshot:(n,e)=>listen(()=>n(snap(p)),e)}),
  collection:c=>({onSnapshot:(n,e)=>listen(()=>n(col(c)),e)})};
/* ilk okuma bitmeden yazılmaz: internet yoksa uygulamanın kendi kutusu bekletir */
const first=async()=>{if(dead)throw new Er(dead);if(!ready)throw new Er('unavailable')};
async function take(g){
  let ch=false;const mine=own.dev+'-';
  for(const f of Object.values(g.files||{})){
    if(!f||!f.filename.endsWith('.json'))continue;let c=f.content;
    if(f.truncated){try{const r=await fetch(f.raw_url,{cache:'no-store'});if(!r.ok)throw 0;c=await r.text()}catch(e){throw new Er('unavailable')}}
    let o;try{o=JSON.parse(c)}catch(e){continue}
    for(const p in o){const e=o[p];if(!e||typeof e.w!=='number')continue;lam=Math.max(lam,Math.min(e.w,Date.now()+864e5));if(mix(p,e)){ch=true;last=Date.now()}
      if(f.filename.startsWith(mine)&&!own.f[f.filename]?.[p]&&M.get(p)===e)(own.f[f.filename]=own.f[f.filename]||{})[p]=e}}
  return ch}
function pull(){return pulling||(pulling=(async()=>{
  try{
    const r=await api('/gists/'+cf.g,{headers:etag?{'if-none-match':etag}:{}});net=true;
    if(r.status===304){if(!ready){ready=true;emit()}return}
    if(r.status===404){dead='revoked';return}
    if(!r.ok)throw new Er('unavailable');const ch=await take(await r.json());etag=r.headers.get('etag')||'';
    const f=!ready;ready=true;if(f||ch)emit();
  }catch(e){if(e.code==='revoked'||e.code==='not_granted')dead=e.code;else net=false}
  finally{pulling=null;note()}})())}
/* yazma: birkaç saniyede bir toplu gider; saatlik GitHub sınırına yaklaşınca yavaşlar */
const gap=()=>{const n=Date.now();hist=hist.filter(x=>n-x<36e5);return hist.length>300?15000:3000};
function plan(ms){if(!own.dirty.length||dead)return;clearTimeout(pushT);pushT=setTimeout(push,ms??Math.max(1200,lastPush+gap()-Date.now()))}
async function push(last_){
  if(pushing||!own.dirty.length||!ready||dead)return;pushing=true;const fs=own.dirty.slice(),files={},live=own.dev+'-canli.json';
  if(own.f[live])for(const p in own.f[live]){const e=own.f[live][p];if(M.get(p)?.w>e.w||e.d===null&&Date.now()-e.w>2592e6)delete own.f[live][p]}
  for(const f of fs)files[f]={content:JSON.stringify(own.f[f]||{})};own.dirty=[];const body=JSON.stringify({files});
  try{const r=await api('/gists/'+cf.g,{method:'PATCH',body,keepalive:last_===true&&body.length<6e4});net=true;
    if(r.status===404)dead='revoked';if(!r.ok)throw new Er(dead||'unavailable');
    hist.push(lastPush=Date.now());last=Date.now();if(await take(await r.json()))emit();put(KO,own)
  }catch(e){own.dirty=[...new Set([...fs,...own.dirty])];put(KO,own);if(e.code==='revoked'||e.code==='not_granted')dead=e.code;else{net=false;setTimeout(()=>plan(),e.code==='resource_exhausted'?60000:8000)}}
  finally{pushing=false;note();if(net)plan()}}
function loop(){clearTimeout(pollT);if(!cf?.g||dead)return;const n=async()=>{if(!document.hidden){await pull();if(net)plan()}loop()};pollT=setTimeout(n,net?4000:6000)}
document.addEventListener('visibilitychange',()=>{if(!cf?.g||dead)return;if(document.hidden)push(true);else pull().then(()=>{plan(0);loop()})});
addEventListener('pagehide',()=>push(true));addEventListener('online',()=>{if(cf?.g&&!dead)pull().then(()=>{plan(0);loop()})});
/* bağlama */
G.connect=async t=>{
  t=t.trim();let l=[];for(let i=1;i<=5;i++){const r=await api('/gists?per_page=100&page='+i,{},t);if(!r.ok)throw new Er('unavailable');const x=await r.json();l.push(...x);if(x.length<100)break}
  let g=l.filter(x=>x.description===DESC).sort((a,b)=>a.created_at<b.created_at?-1:1)[0];
  if(!g){const r=await api('/gists',{method:'POST',body:JSON.stringify({description:DESC,public:false,files:{'oku.txt':{content:'PSPO I uygulamasının kayıtları. Silersen eşitleme durur; cihazlardaki kayıtlar kalır.'}}})},t);if(!r.ok)throw new Er(r.status===404?'not_granted':'unavailable');g=await r.json()}
  put(KT,{t,g:g.id});return true};
G.leave=()=>{ls.removeItem(KT)};
if(cf?.t&&cf.g){pull().then(()=>{if(net)plan(500);loop()});window.claude={use:async n=>n==='db'&&!dead?db:null}}
})();
