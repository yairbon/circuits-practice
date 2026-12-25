// Progress and error log live in localStorage; the question pack lives in IndexedDB. Nothing leaves the device.
import {COURSE,PACK,PROGRESS,DB,key} from './course.js';
const KEY=key('v1'), DAY=864e5, GAPS=[1,3,7,16];
const fresh=()=>({errors:{},progress:{},steps:{},exams:{},cards:{},path:{},settings:{theme:'auto'}});
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const nums=v=>Object.entries(v).every(([a,x])=>a==='last'||Number.isFinite(x)),tidy=v=>({...v,step:Number.isInteger(v.step)&&v.step>=0?v.step:0,count:Number.isFinite(v.count)?v.count:1});
/** Whatever was stored, the result has every section, and a damaged record is dropped alone. */
const read=t=>{const o=fresh();let d;try{d=JSON.parse(t||'{}')}catch{}
  if(obj(d))for(const k in o){if(obj(d[k]))for(const [id,v] of Object.entries(d[k]))if(k==='settings'||obj(v)&&(k==='errors'?Array.isArray(v.kinds)&&Number.isFinite(v.due):nums(v)))o[k][id]=k==='errors'?tidy(v):v}
  return o};
let S=fresh();try{S=read(localStorage.getItem(KEY))}catch{}
// Another open tab may have saved in the meantime; take its version instead of overwriting it.
globalThis.addEventListener?.('storage',e=>{if(e.key===KEY||e.key===null)S=read(e.newValue)});
let warn=()=>{};export const onSaveError=f=>{warn=f};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{warn()}};
export const state=()=>S;
export const setSetting=(k,v)=>{S.settings[k]=v;save()};
export function logError(id,kind,note){
  const now=Date.now(),e=S.errors[id]&&S.errors[id].status==='open'?S.errors[id]:{kinds:[],note:S.errors[id]?.note||'',createdAt:now,count:0};
  if(!e.kinds.includes(kind)) e.kinds.push(kind);
  S.errors[id]={...e,note:note??e.note,status:'open',step:0,count:e.count+1,due:plan(now,1),updatedAt:now};save();
}
export function setNote(id,note){const e=S.errors[id];if(e){e.note=note;e.updatedAt=Date.now();save()}}
export function closeError(id,status='removed'){const e=S.errors[id];if(e){e.status=status;e.updatedAt=Date.now();save()}}
/** Reviews are planned for before the exam: not later than the day before it, when the date is known. */
const inDays=(t,n)=>{const d=new Date(t);d.setDate(d.getDate()+n);return d.getTime()};
const plan=(now,days)=>{const x=S.settings.exam?new Date(S.settings.exam+'T00:00')-DAY:0,far=inDays(now,days);return x>now-DAY?Math.min(far,Math.max(x,inDays(now,1))):far};
export function setExam(v){setSetting('exam',v);const now=Date.now();for(const e of Object.values(S.errors))if(e.status==='open')e.due=Math.min(e.due,plan(now,99));save()}
/** grade: good | partial | bad. A good answer on an open error moves it 1, 3, 7, 16 days ahead, then resolves it. */
export function grade(id,g){
  const now=Date.now(),p=S.progress[id]||{n:0};S.progress[id]={n:p.n+1,last:g,updatedAt:now};
  if(g==='good')advance(S.errors[id],now);
  save();
}
const advance=(e,now)=>{if(e?.status==='open'&&daysTo(e.due,now)<=0){e.step++;e.updatedAt=now;if(e.step>=GAPS.length)e.status='resolved';else e.due=plan(now,GAPS[e.step])}};
/** A review of the failed stages alone moves the mistake on, but says nothing about solving the whole question. */
export function review(id,good){if(good){advance(S.errors[id],Date.now());save()}}
/** First attempt of each stage, for the weakness map. Only an attempt on another day, or a corrected score (fix), replaces it. Returns whether it was written. */
export function recordStep(id,k,good,fix){const now=Date.now(),o=S.steps[id];if(!fix&&o&&k in o&&new Date(o[k+'At']??o.updatedAt).toDateString()===new Date(now).toDateString())return false;S.steps[id]={...o,[k]:good?1:0,[k+'At']:now,updatedAt:now};save();return true}
/** best: the record before this attempt, given when its score is corrected. other: the record of another device, which a correction here must not lower. */
export function saveExam(id,score,of,best){const b=S.exams[id],top=best==null?b?.best??0:Math.max(best,b?.other??0);S.exams[id]={...(b?.other!=null&&{other:b.other}),score,of,best:Math.max(score,top),n:(b?.n||0)+(best==null||!b?1:0),updatedAt:Date.now()};save()}
export function card(id,known){const b=S.cards[id]?.box||0;S.cards[id]={box:known?Math.min(4,b+1):0,updatedAt:Date.now()};save()}
/** Topics of the course path that were marked as studied. */
export function setPath(id,done){S.path[id]={done:done?1:0,updatedAt:Date.now()};save()}
/** Share of right first attempts per topic, weighted by the importance of the topic. */
export function weakness(qs,topics){
  return topics.map(t=>{let n=0,g=0;for(const q of qs)if(q.topics[0]===t.id||q.topics.includes(t.id)&&q.topics.length<3){const s=S.steps[q.id];if(s)for(const k of ['first','trap','solve'])if(k in s){n++;g+=s[k]}}
    return {t,n,rate:n?g/n:null,need:n?(1-g/n)*({high:3,medium:2}[t.frequency]||1):0}}).filter(x=>x.n>=2&&x.rate<1).sort((a,b)=>b.need-a.need);
}
export function stageRates(){const o={};for(const k of ['first','trap','solve']){const v=Object.values(S.steps).filter(s=>k in s);o[k]={n:v.length,rate:v.length?v.reduce((a,s)=>a+s[k],0)/v.length:null}}return o}
export const openErrors=()=>Object.entries(S.errors).filter(([,e])=>e.status==='open').sort((a,b)=>a[1].due-b[1].due);
/** Whole calendar days until t, on the clock of the device. */
export const daysTo=(t,now=Date.now())=>Math.round((new Date(t).setHours(0,0,0,0)-new Date(now).setHours(0,0,0,0))/DAY);
export const dueErrors=(now=Date.now())=>openErrors().filter(([,e])=>daysTo(e.due,now)<=0);
export const exportData=()=>({kind:PROGRESS,course:COURSE.id,version:1,exportedAt:new Date().toISOString(),errors:S.errors,progress:S.progress,steps:S.steps,exams:S.exams,cards:S.cards,path:S.path,exam:S.settings.exam||''});
/** The newest record of a question wins, but what only the other device knows is kept: each stage has its own time, an open mistake keeps all its kinds, and a note is not replaced by an empty one. */
const at=(o,k)=>o&&k in o?o[k+'At']??o.updatedAt:-1;
const flat=o=>JSON.stringify(Object.entries(o||{}).sort(([a],[b])=>a<b?-1:1));
const join={steps:(a,b)=>{const o={updatedAt:Math.max(a.updatedAt,b.updatedAt)};for(const k of ['first','trap','solve']){const s=at(b,k)>at(a,k)?b:a;if(k in s){o[k]=s[k];o[k+'At']=at(s,k)}}return o},
  errors:(a,b)=>{const [n,o]=b.updatedAt>a.updatedAt?[b,a]:[a,b];return {...n,kinds:n.status==='open'&&o.status==='open'?[...new Set([...n.kinds,...o.kinds])]:n.kinds,note:n.note||o.note||''}},
  exams:(a,b)=>({...(b.updatedAt>a.updatedAt?b:a),best:Math.max(a.best??0,b.best??0),...(flat(a)!==flat(b)&&{other:Math.max(a.other??0,b.best??0)}),n:Math.max(a.n||0,b.n||0)})};
export function importData(d){
  if(d?.kind!==PROGRESS||d.course!==COURSE.id||d.version!==1||typeof d.errors!=='object'||typeof d.progress!=='object') throw Error('format');
  let n=0;
  for(const k of ['errors','progress','steps','exams','cards','path']) for(const [id,v] of Object.entries(d[k]||{})){
    if(!(k==='cards'?/^[A-Za-z0-9:_-]{1,60}$/:/^[A-Za-z0-9-]{1,24}$/).test(id)||id==='__proto__'||id==='constructor'||typeof v!=='object'||!v||!Number.isFinite(v.updatedAt)) continue;
    if(k==='errors'&&!(Array.isArray(v.kinds)&&Number.isFinite(v.due)&&['open','resolved','removed'].includes(v.status))) continue;
    if(k!=='errors'&&Object.entries(v).some(([a,x])=>a==='last'?!['good','partial','bad'].includes(x):!Number.isFinite(x))) continue;
    const old=S[k][id],w=k==='errors'?{...tidy(v),kinds:v.kinds.map(String),note:String(v.note||'')}:v,z=!old?w:join[k]?join[k](old,w):w.updatedAt>old.updatedAt?w:old;
    if(flat(z)!==flat(old)){S[k][id]=z;n++}
  }
  if(!S.settings.exam&&/^\d{4}-\d\d-\d\d$/.test(d.exam))S.settings.exam=d.exam;
  save();return n;
}
export function clearAll(){S={...fresh(),settings:S.settings};save()}
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('kv',m),r=f(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
export const savePack=p=>tx('readwrite',s=>s.put(p,'pack'));
export const dropPack=()=>tx('readwrite',s=>{s.delete('key');return s.delete('pack')});
export const packKey=()=>tx('readonly',s=>s.get('key')).catch(()=>null);
export function validPack(p){
  return p?.kind===PACK&&p.course===COURSE.id&&Array.isArray(p.topics?.topics)&&p.guides?.guides&&Array.isArray(p.sheet)&&Array.isArray(p.questions)&&p.questions.length>0&&p.questions.every(q=>
    typeof q.id==='string'&&/^[A-Za-z0-9-]{1,24}$/.test(q.id)&&typeof q.body==='string'&&q.week>=1&&q.week<=COURSE.weeks&&['high','medium','low'].includes(q.exam_frequency)&&q.source?.label&&q.first_step?.options&&q.trap?.options&&Array.isArray(q.topics));
}
export async function loadPack(){
  try{const p=await tx('readonly',s=>s.get('pack'));if(validPack(p)) return p}catch{}
  return null;
}

/** Encrypted pack: 12-byte IV + AES-GCM of the gzipped JSON. The 256-bit key travels only in the personal link. */
export async function unlockPack(key){
  const raw=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const r=await fetch('data/pack.bin',{cache:'no-cache'});if(!r.ok) throw Error('missing');
  const d=new Uint8Array(await r.arrayBuffer()),k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  const z=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12)},k,d.slice(12));
  const p=JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  if(!validPack(p)) throw Error('format');
  navigator.storage?.persist?.().catch(()=>{});
  try{await savePack(p);await tx('readwrite',s=>s.put(key,'key'))}catch{p.unsaved=true}return p;
}
