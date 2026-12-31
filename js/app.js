import * as S from './store.js';
import {emptyFilter,tapWeek,applyFilter,matcher} from './filter.js';
import {rich,para,esc,fitMath,tex} from './math.js';
import {LABS,openLab,closeLab,refreshLab} from './labs.js';
import {METHODS,openMethod,stopMethod} from './method.js';
import {fig} from './fig.js';
import * as L from './learn.js';
import {check,show} from './calc.js';
import {COURSE,PACK,PROGRESS,key} from './course.js';

const $=s=>document.querySelector(s),view=$('#view');
const EMPTY={topics:[],archetypes:[],exams:[],weeks_note:''};
let topics=EMPTY,G={guides:{},theorems:[],weeks:[],clues:[],gloss:[]},sheet=[],meta={},ver,qs=[],byId={},TD={},F=load(key('f'),emptyFilter()),session=load(key('s'),{ids:[],title:''}),live=null,tries={};
try{for(const [id,A] of Object.entries(JSON.parse(sessionStorage.getItem(key('t')))||{}))if(whole(A))tries[id]=A}catch{}
/** Only values of the expected type are taken from storage. */
function load(k,d){try{const o={...d},x=JSON.parse(sessionStorage.getItem(k)||'{}');for(const n in d)if(typeof x[n]===typeof d[n]&&Array.isArray(x[n])===Array.isArray(d[n]))o[n]=x[n];return o}catch{return d}}
function whole(A){return !!A&&['first','trap','mc'].every(k=>Array.isArray(A.tried?.[k]))&&Array.isArray(A.ans)&&A.ans.every(x=>x==null||typeof x==='string')&&Array.isArray(A.res)&&!!A.shown&&(A.only===undefined||Array.isArray(A.only))}
const keep=()=>{try{sessionStorage.setItem(key('f'),JSON.stringify(F));sessionStorage.setItem(key('s'),JSON.stringify(session))}catch{}};
// Attempts live for the whole visit, so Back, a reload or a look at another screen never loses a half-solved question.
const keepTries=()=>{try{sessionStorage.setItem(key('t'),JSON.stringify(tries))}catch{}};
const finished=(q,A)=>A.only&&A.reviewed?true:q.mc?A.mc!==null:!!A.graded;
// The question that was left in the middle is also kept after the app closes, so the home screen can offer to go on.
const LK=key('last'),forget=()=>{try{localStorage.removeItem(LK)}catch{}};
const lastOpen=()=>{try{const x=JSON.parse(localStorage.getItem(LK));return whole(x?.A)&&byId[x.id]&&Array.isArray(x.s?.ids)?x:null}catch{return null}};
function keepLast(q,A){if(finished(q,A)){if(lastOpen()?.id===q.id)forget()}else if(A.hint||A.first!==null||A.tried.first.length)try{localStorage.setItem(LK,JSON.stringify({id:q.id,A,s:session}))}catch{}}
/** Opening a question from a list starts it afresh if it was already finished, or if only a part of it was being reviewed. */
const renew=id=>{if(tries[id]&&byId[id]&&(tries[id].only||finished(byId[id],tries[id]))){delete tries[id];if(lastOpen()?.id===id)forget()}};
const SRC={exam:'מבחנים',tutorial:'תרגולים',lecture:'הרצאות',homework:'תרגילי בית'};
const LV={high:'חשיבות גבוהה',medium:'חשיבות בינונית',low:'חשיבות נמוכה'};
const NEW={first:null,trap:null,mc:null,tried:{first:[],trap:[],mc:[]},shown:{},hold:null,steps:0,graded:null,ans:[],res:[],miss:0,hint:0};
const KIND={first:'הכלי הפותח',trap:'מלכודת',solve:'פתרון'};
const HEB='אבגדהו';
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),3200)};
const badge=(t,brief)=>`<span class="freq ${t.frequency}">${LV[t.frequency]}${brief?'':`<span class="mute">${esc(t.where.split(' · ')[0])}</span>`}</span>`;
const plural=(n,one,many)=>n===1?one:`${n} ${many}`;
const start=(ids,title)=>{if(!ids.length)return;session={ids,title};keep();ids.forEach(renew);keepTries();const h='#/q/'+ids[0];if(location.hash===h){route();scrollTo(0,0)}else location.hash=h};

/** Reviews of the stages that failed: the stages before them are filled in, and the solution is asked only if it failed too. */
const wrongOnly=id=>{const k=S.state().errors[id]?.kinds.filter(x=>KIND[x])||[];return k.length&&k.length<3?k:null};
function review(ids,title){if(!ids.length)return;session={ids,title};keep();for(const id of ids){renew(id);const only=wrongOnly(id),q=byId[id];if(!only)continue;const A=tries[id]={...structuredClone(NEW),id,only};if(!only.includes('first'))A.first=q.first_step.answer;if(!only.includes('trap')&&!only.includes('first'))A.trap=q.trap.answer}keepTries();location.hash='#/q/'+ids[0]}
/** Closes a review of single stages once they were all answered. */
function endReview(A,id){if(!A.only||A.reviewed||A.hold)return;if(A.first!==null&&A.trap===null&&!A.only.includes('trap'))A.trap=byId[id].trap.answer;if(A.trap===null||A.only.includes('solve'))return;
  const good=!['first','trap'].some(k=>A.tried[k].length||A.shown[k]),o=S.state().errors[id]?.status==='open';A.reviewed=1;S.review(id,good);A.won=o&&S.state().errors[id].status==='resolved'}

/* ---------- home ---------- */
const dayPick=a=>a[Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5)%a.length];
/** The question of the day stays the same until midnight, also after it was solved. */
function dayQ(l){const d=new Date().toDateString();let o;try{o=JSON.parse(localStorage.getItem(key('day')))}catch{}if(o?.d===d&&byId[o.id])return byId[o.id];const q=dayPick(l);try{localStorage.setItem(key('day'),JSON.stringify({d,id:q.id}))}catch{}return q}
const side=a=>'DEF'.includes(a)?'fr':'tm';
const GEAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>';
function home(sel){
  view.className='home';
  const due=S.dueErrors().filter(([id])=>byId[id]).map(([id])=>id),P=S.state().progress,hy=applyFilter(qs,{...emptyFilter(),high:true}),left=hy.filter(q=>!P[q.id]);
  const has=qs.length>0;if(!has){view.innerHTML=`<div class="row sp"><h1>${COURSE.name}</h1><a class="gear" href="#/settings" aria-label="גיבוי, מאגר והגדרות">${GEAR}</a></div>${noPack()}`;view.onclick=e=>{const a=e.target.closest('[data-a]');a&&act(a.dataset.a)};return}
  const T=topics.topics,now=L.thisWeek(ctx),c=TD[sel]||T.find(t=>t.week===now&&t.frequency==='high')||T.find(t=>t.week===now)||T[0],cnt=t=>qs.filter(q=>q.topics.includes(t.id)).length,n=cnt(c),top=Math.max(...T.map(cnt)),go=lastOpen(),lq=go&&byId[go.id],xm=L.running(ctx);
  const seen=left.filter(q=>!now||q.week<=now),q=dayQ(seen.length?seen:left.length?left:hy),done=qs.filter(q=>P[q.id]).length,nx=L.nextTopic(ctx),first=!go&&!xm&&!done&&nx===T[0]&&!Object.keys(S.state().steps).length;
  // Once the question of the day was solved, the next thing to do takes its place.
  const did=P[q.id]&&S.daysTo(P[q.id].updatedAt)===0,nq=did&&(seen[0]||left[0]),peek=(h,q)=>`<section class="focal"><h2>${h}</h2><h3>${rich(q.title)}</h3><p class="mute">${esc(q.source.label)}</p><div class="peek box">${rich(q.body)}</div><button class="btn main" data-go="one" data-id="${q.id}">לפתור עכשיו</button></section>`,dueTop=did&&due.length&&!xm&&!first&&!go;
  view.innerHTML=`<div class="row sp"><h1>היום</h1><a class="gear" href="#/settings" aria-label="גיבוי, מאגר והגדרות">${GEAR}</a></div>${pace(left.length)}${stale()}
  ${xm?`<section class="focal"><h2>סימולציה פתוחה</h2><h3>${esc(xm.label)}</h3><p class="mute">${xm.left>=0?`נשארו ${plural(xm.left,'דקה אחת','דקות')}.`:'הזמן נגמר. אפשר להמשיך, או לעבור לפתרונות.'}</p><a class="btn main" href="#/exam/${xm.id}">חזרה לסימולציה</a></section>`:first?`<section class="focal"><h2>מתחילים כאן</h2><h3>${esc(nx.name)}</h3><p>קוראים מדריך קצר לכל נושא ומתרגלים אותו. בכל שאלה שלושה שלבים: בוחרים את הכלי, מזהים את המלכודת, ופותרים על דף.</p><button class="btn main" data-go="path">למסלול הקורס</button></section>`:go?`<section class="focal"><h2>להמשיך מאיפה שעצרת</h2><h3>${rich(lq.title)}</h3><p class="mute">${esc(lq.source.label)}. עצרת בשלב ${go.A.first===null||go.A.hold==='first'?'הכלי הפותח':go.A.trap===null||go.A.hold==='trap'?'המלכודת':'הפתרון'}.</p><button class="btn main" data-go="last">להמשיך</button></section>`
   :!did?peek('השאלה של היום',q):dueTop?`<section class="focal"><h2>השאלה של היום מאחוריך</h2><h3>${plural(due.length,'טעות אחת מחכה לחזרה','טעויות מחכות לחזרה')}</h3><p>פתרון חוזר של מה שלא יצא הוא הצעד הכי משתלם עכשיו.</p><button class="btn main" data-go="due">לחזרה</button></section>`:nq?peek('השאלה של היום מאחוריך. הבאה בתור',nq):`<section class="focal"><h2>השאלה של היום מאחוריך</h2><p>עברת על כל שאלות הליבה.</p><button class="btn main" data-go="high">סיבוב נוסף</button></section>`}
  <div class="lines">${has&&due.length&&!dueTop?`<button data-go="due"><b>${plural(due.length,'טעות אחת מחכה לחזרה','טעויות מחכות לחזרה')}</b><span>חזרה</span></button>`:''}${xm&&go?`<button data-go="last"><b>להמשיך מאיפה שעצרת</b><span>${rich(lq.title)}</span></button>`:''}${!did&&(first||xm&&!go||go&&q.id!==lq.id)?`<button data-go="one" data-id="${q.id}"><b>השאלה של היום</b><span>${rich(q.title)}</span></button>`:''}${first?'':`<button data-go="path"><b>מסלול הקורס</b><span>${nx?`${L.wk(nx)}: ${esc(nx.name)}`:'הושלם'}</span></button>`}${has?`<button data-go="high"><b>שאלות הליבה</b><span>${left.length?`נשארו ${left.length}`:'סיבוב נוסף'}</span></button>`:''}</div>
  <section><h2>מפת הקורס</h2><div class="big" id="spec">${T.map(t=>`<button data-t="${t.id}" class="${t.frequency}" aria-pressed="${t===c}" aria-label="${esc(t.name)}, ${cnt(t)} שאלות"><i style="height:${cnt(t)/top*100}%"></i></button>`).join('')}</div>
   <div class="bigax"><span dir="rtl">${L.unit(1)}</span><span dir="rtl">כל קו הוא נושא, והגובה הוא מספר השאלות עליו במאגר</span><span dir="rtl">${L.unit(COURSE.weeks)}</span></div>
   <div class="picked"><div><h3>${esc(c.name)}</h3><p class="mute">${L.wk(c)}. ${LV[c.frequency]}</p></div><button class="btn" data-go="topic" data-t="${c.id}" ${n?'':'disabled'}>${n?plural(n,'שאלה אחת','שאלות'):'אין שאלות'}</button><p><b>המלכודת:</b> ${rich(c.trap)}</p></div></section>
  ${has?`<section><div class="bar"><h2>ההתקדמות שלך</h2><span class="mute">${done} מתוך ${qs.length}</span></div>
   ${topics.archetypes.map(a=>{const l=qs.filter(q=>q.exam_archetype===a.id),g=l.filter(q=>P[q.id]?.last==='good').length,m=l.filter(q=>P[q.id]&&P[q.id].last!=='good').length;return `<button class="prog" data-go="arch" data-id="${a.id}"><span>${esc(a.name.split(':')[0])}</span><span class="track"><i style="width:${g/l.length*100}%"></i><i class="half" style="width:${m/l.length*100}%"></i></span><span class="n">${g+m}/${l.length}</span></button>`}).join('')}
   ${done?'<p class="mute">מלא: נפתרה נכון. בהיר: כדאי לחזור אליה.</p>':''}</section>`:''}`;
  view.onclick=e=>{const b=e.target.closest('button');if(!b)return;const g=b.dataset.go;
    if(g==='path')location.hash='#/path';
    else if(g==='due')start(due,'חזרה על טעויות');
    else if(g==='last'){tries[go.id]??=go.A;session=go.s;keep();keepTries();location.hash='#/q/'+go.id}
    else if(g==='high')start((left.length?left:hy).map(q=>q.id),'שאלות הליבה');
    else if(g==='one')start([b.dataset.id,...left.map(q=>q.id).filter(i=>i!==b.dataset.id)],'שאלות הליבה');
    else if(g==='arch'){F={...emptyFilter(),arch:[b.dataset.id]};keep();location.hash='#/practice'}
    else if(g==='topic')start(applyFilter(qs,{...emptyFilter(),topics:[b.dataset.t]}).map(q=>q.id),TD[b.dataset.t].name);
    else if(b.dataset.t){home(b.dataset.t);fitMath(view);view.querySelector(`#spec [data-t="${b.dataset.t}"]`).focus({preventScroll:true})}
    else if(b.dataset.a)act(b.dataset.a)};
}
const pace=n=>{const d=S.state().settings.exam;if(!d)return qs.length?'<p class="pace"><a href="#/settings">קבעו את תאריך הבחינה</a> כדי לראות כמה שאלות ביום מספיקות.</p>':'';const k=Math.ceil((new Date(d+'T00:00')-Date.now())/864e5);return k<0?'':`<p class="pace"><b>${k===0?'הבחינה היום. בהצלחה.':`${plural(k,'נשאר יום אחד','ימים')} לבחינה.`}</b> ${n&&k?`${n===1?'נשארה שאלה אחת':`נשארו ${n} שאלות`} בנושאי הליבה, כלומר ${Math.ceil(n/k)} ביום.`:''}</p>`};
/** Devices that loaded the pack before the detailed explanations need the personal link once more. */
const stale=()=>qs.length&&meta.version&&ver!==meta.version?'<section class="panel fr"><h2>יש גרסה חדשה של התוכן</h2><p>פתחו שוב את הקישור האישי, או הדביקו אותו כאן. ההתקדמות נשמרת.</p><div class="row"><input type="text" id="lk" dir="ltr" autocomplete="off" aria-label="הקישור האישי" style="flex:1;width:auto;min-width:0"><button class="btn main" data-a="link">עדכון</button></div></section>':'';
const noPack=()=>`<section class="panel tm"><h2>התוכן עוד לא נטען למכשיר הזה</h2><p>השאלות, הפתרונות והמדריכים מוצפנים, ונפתחים עם הקישור האישי. טוענים פעם אחת, והם נשארים זמינים גם בלי רשת.</p><label for="lk"><b>הדבקת הקישור האישי</b></label><div class="row" style="margin:6px 0 12px"><input type="text" id="lk" dir="ltr" autocomplete="off" style="flex:1;width:auto;min-width:0"><button class="btn main" data-a="link">טעינה</button></div><button class="btn text" data-a="pack">טעינה מקובץ</button><a class="btn text" href="#/labs">בינתיים, למעבדות</a></section>`;

/* ---------- practice ---------- */
let shown=30,pane='';
const weeksName=w=>!w.length?'יחידה':w.length===1?`יחידה ${w[0]}`:w.at(-1)-w[0]===w.length-1?`יחידות ${w[0]} עד ${w.at(-1)}`:`${w.length} יחידות`;
function practice(){
  view.className='wide';
  if(!qs.length){view.innerHTML=`<h1>תרגול</h1>${L.modes('practice')}${noPack()}`;view.onclick=e=>{const a=e.target.closest('[data-a]');a&&act(a.dataset.a)};return}
  const chip=(k,v,l)=>`<button class="chip" data-f="${k}" data-v="${v}" aria-pressed="${F[k].includes(v)}">${l}</button>`;
  const count=(n,l)=>l.length?`${n} (${l.length})`:n,any=F.weeks.length||F.arch.length||F.src.length||F.topics.length||F.high||F.status!=='all'||F.text;
  // On a phone each filter opens from its button; on a wide screen all of them stay open beside the list.
  const opener=(k,l,on)=>`<button class="chip" data-pane="${k}" aria-expanded="${pane===k}" aria-pressed="${!!on}">${l}</button>`,box=(k,h,x)=>`<div class="f" ${pane===k?'':'data-shut'}><h3>${h}</h3>${x}</div>`;
  view.innerHTML=`<div class="split"><div class="side"><div class="row sp"><h1>תרגול</h1><button class="gear" data-pane="text" aria-expanded="${pane==='text'}" aria-label="חיפוש"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg></button></div>${L.modes('practice')}
   <div class="fl"><button class="chip" data-f="high" aria-pressed="${F.high}">נושאי ליבה</button>${opener('week',weeksName(F.weeks),F.weeks.length)}${opener('arch',count('נושא',F.arch),F.arch.length)}${opener('src',count('מקור',F.src),F.src.length)}${opener('status',{all:'מצב',new:'חדשות',err:'טעיתי'}[F.status],F.status!=='all')}</div>
   ${box('week','יחידה, לפי מספר התרגול',`<div class="seg" style="margin-bottom:10px">${[['single','יחיד'],['range','טווח'],['multi','כמה']].map(([k,n])=>`<button data-f="mode" data-v="${k}" aria-pressed="${F.mode===k}">${n}</button>`).join('')}</div><div class="chips">${Array.from({length:COURSE.weeks},(_,i)=>`<button class="chip" data-f="week" data-v="${i+1}" aria-pressed="${F.weeks.includes(i+1)}">${i+1}</button>`).join('')}</div><p class="mute">${esc(topics.weeks_note)}</p>`)}
   ${box('arch','נושא',`<div class="chips">${topics.archetypes.map(a=>chip('arch',a.id,esc(a.name))).join('')}</div>`)}
   ${box('src','מקור',`<div class="chips">${Object.entries(SRC).map(([k,n])=>chip('src',k,n)).join('')}</div>`)}
   ${box('status','מצב',`<div class="seg">${[['all','הכול'],['new','עוד לא תרגלתי'],['err','טעיתי']].map(([k,n])=>`<button data-f="status" data-v="${k}" aria-pressed="${F.status===k}">${n}</button>`).join('')}</div>`)}
   ${box('text','<label for="txt">חיפוש</label>',`<input type="search" id="txt" value="${esc(F.text)}" placeholder="נושא, משפט, תרגול או הרצאה">`)}
   ${F.topics.length?`<div class="chips picks">${F.topics.map(t=>`<button class="chip" data-f="topics" data-v="${t}" aria-pressed="true" aria-label="הסרת ${esc(TD[t].name)}">${esc(TD[t].name)} ✕</button>`).join('')}</div>`:''}
   </div><div id="list"></div></div><div class="go" id="go"></div>`;
  const list=()=>{const r=applyFilter(qs,F,{...S.state(),names}),P=S.state().progress,hits=F.text.trim().length>1?found(F.text):[];
    $('#list').innerHTML=`<div class="bar"><h2 aria-live="polite">${r.length?plural(r.length,'שאלה אחת','שאלות'):'אין שאלה שמתאימה לכל הסינונים'}</h2>${any||F.text?'<button class="btn text" data-clear>ניקוי הסינון</button>':''}</div>${hits.length?`<div class="found">${hits.map(([h,s])=>`<a href="${h}">${s}</a>`).join('')}</div>`:''}${r.length?'':'<p>הסירו אחד מהסינונים, למשל היחידה או המקור.</p>'}
     ${r.slice(0,shown).map(q=>`<a class="q ${P[q.id]?.last==='good'?'done':''}" href="#/q/${q.id}" data-id="${q.id}"><h3>${rich(q.title)}</h3><div class="meta"><span>${esc(q.source.label)}</span>${badge(TD[q.topic],1)}</div></a>`).join('')}
     ${r.length>shown?'<button class="btn" data-more>עוד שאלות</button>':''}`;
    $('#go').innerHTML=`<button class="btn main" data-start ${r.length?'':'disabled'}>${r.length?'להתחיל לפי הסדר':'אין שאלות מתאימות'}</button><button class="btn" data-shuf ${r.length>1?'':'disabled'}>סדר אקראי</button>`;
    list.r=r;fitMath($('#list'))};
  list();
  $('#txt').oninput=e=>{F.text=e.target.value;shown=30;keep();list()};
  view.onclick=e=>{const b=e.target.closest('button,a.q');if(!b)return;const {f,v,pane:pn}=b.dataset;if(f||'clear' in b.dataset)shown=30;
    if(b.matches('a.q')){session={ids:list.r.map(q=>q.id),title:'תרגול מסונן'};keep();return}
    if('more' in b.dataset){shown+=30;return list()}
    if('start' in b.dataset)return start(list.r.map(q=>q.id),'תרגול מסונן');
    if('shuf' in b.dataset){const a=list.r.map(q=>q.id);for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return start(a,'תרגול מעורבב')}
    if(pn)pane=pane===pn?'':pn;
    else if('clear' in b.dataset){F=emptyFilter();pane=''}
    else if(f==='week')F=tapWeek(F,+v);
    else if(f==='mode')F={...F,mode:v,weeks:v==='single'?F.weeks.slice(0,1):F.weeks};
    else if(f==='high')F.high=!F.high;
    else if(f==='status')F.status=v;
    else if(f)F[f]=F[f].includes(v)?F[f].filter(x=>x!==v):[...F[f],v];
    else return;
    keep();const y=scrollY,s=$('.side').scrollTop;practice();scrollTo(0,y);$('.side').scrollTop=s;
    (f?view.querySelector(`[data-f="${f}"]${v?`[data-v="${v}"]`:''}`):pn?pn==='text'&&pane?$('#txt'):view.querySelector(`[data-pane="${pn}"]`):$('#go .main'))?.focus({preventScroll:true})};
}

/** Names that a search may use: the topics of a question, and the theorems whose main topic it is about. */
const names=q=>q.topics.map(t=>TD[t]?.name).join(' ')+' '+G.theorems.filter(x=>q.topics.includes(x.topics[0])).map(x=>x.name).join(' ');
/** Topics and theorems that match by their own name, with the guide that explains them. */
function found(t){const m=matcher(t);return [...topics.topics.filter(x=>m(x.name)).map(x=>['#/guide/'+x.id,`<b>מדריך:</b> ${esc(x.name)}`]),...G.theorems.filter(x=>m(x.name)).map(x=>['#/guide/'+x.topics[0],`<b>משפט:</b> ${rich(x.name)}`])].slice(0,4)}

/* ---------- trainer: opening tool, trap, solution ---------- */
/** The walk-throughs on the circuit of this question. */
const seen=id=>{const L=METHODS.filter(x=>meth[x.id]?.some(w=>w.q===id));return L.length?`<p>${L.map(x=>`<a class="btn" href="#/labs/${x.id}/${id}">המעגל הזה צעד אחר צעד: ${x.name}</a>`).join('')}</p>`:''};
function question(id){
  const q=byId[id];if(!q){view.innerHTML=qs.length?'<h1>השאלה לא נמצאה</h1><p>ייתכן שהיא שייכת לגרסה אחרת של המאגר.</p><a class="btn" href="#/practice">לכל השאלות</a>':noPack();view.onclick=e=>{const a=e.target.closest('[data-a]');a&&act(a.dataset.a)};return}
  const at=session.ids.indexOf(id),A=live=tries[id]??=lastOpen()?.id===id?lastOpen().A:{...structuredClone(NEW),id},e=S.state().errors[id];
  const part=k=>k==='mc'?q.mc:k==='first'?q.first_step:q.trap;
  // A wrong choice explains itself and leaves the rest open, so the right idea can still be found alone.
  const quiz=k=>{const o=part(k),fin=A[k]!==null,T=A.tried[k],rest=o.options.map((_,i)=>i).filter(i=>i!==o.answer&&!T.includes(i)&&o.why?.[i]);
    return o.options.map((t,i)=>{const no=T.includes(i),ok=fin&&i===o.answer;return `<button class="opt ${ok?'ok':no?'no':''}" data-k="${k}" data-i="${i}" ${fin||no?'disabled':''}><span class="k">${HEB[i]}</span><span>${rich(t)}</span></button>${no&&o.why?.[i]?`<div class="why no box"><b>איפה זה נשבר:</b> ${rich(o.why[i])}</div>`:ok&&k==='mc'&&!A.shown.mc?`<div class="why box"><b>למה זה נכון:</b> ${rich(o.why[i])}</div>`:''}`}).join('')
    +(fin?`${A.shown[k]?`<div class="say box" data-say><b>התשובה: ${HEB[o.answer]}.</b> ${rich(o.options[o.answer])}<div class="gap">${rich(k==='mc'?o.why[o.answer]:o.explanation)}</div></div>`:k==='mc'?'':`<div class="say box ok" data-say><b>נכון.</b> ${rich(o.explanation)}</div>`}${rest.length?`<details class="others"><summary>למה לא ${rest.length===1?'האפשרות שנשארה':'האפשרויות האחרות'}</summary>${rest.map(i=>`<div class="box"><b>${HEB[i]}.</b> ${rich(o.why[i])}</div>`).join('')}</details>`:''}`:'')};
  const s1=A.first!==null&&A.hold!=='first',s2=s1&&A.trap!==null&&A.hold!=='trap',N=L.total(q),all=A.steps>=N,done=q.mc?A.mc!==null:A.steps>0&&all,steps=s2&&!q.mc&&A.steps>0;
  // A finished stage folds to one line. The explanation of the latest right answer stays open until the next choice.
  const stage=(k,name,past)=>{const o=part(k);return past?`<section class="stage past"><details class="fold"><summary><span class="ic">${A.shown[k]?'•':'✓'}</span><span><b>${name}:</b> ${rich(o.options[o.answer])}</span></summary><p>${rich(o.question)}</p>${quiz(k)}</details>${A.fresh===k?`<div class="say box ok"><b>נכון.</b> ${rich(o.explanation)}</div>`:''}</section>`:`<section class="stage live"><h2>${name}</h2><p>${rich(o.question)}</p>${quiz(k)}</section>`};
  const cur=A.first===null?'first':A.hold?null:A.trap===null?'trap':q.mc&&A.mc===null?'mc':null,last=at===session.ids.length-1,rev=!!A.only&&!!A.reviewed,drawn=!!(q.circ||q.given||q.circs||q.givens),clip=s1&&!s2&&!drawn||steps,ready=done&&(q.mc||A.graded)||rev;
  const clean=!['first','trap','mc'].some(k=>A.tried[k].length||A.shown[k])&&!A.missed&&(q.mc||rev||A.graded==='good');
  // Why the question went to the mistake bank, by the stages that failed now.
  const why=[...['first','trap'].filter(k=>A.tried[k].length||A.shown[k]),...(A.missed||A.tried.mc.length||A.graded&&A.graded!=='good'?['solve']:[])].map(k=>KIND[k]),when=(d=>d<=0?'היום':d===1?'מחר':`בעוד ${d} ימים`)(S.daysTo(e?.due||0));
  const primary=A.hold?`<button class="btn main" data-cont>${A.hold==='first'?'הבנתי, למלכודת':q.mc?'הבנתי, לבחירת התשובה':'הבנתי, לפתרון'}</button>`
    :cur?A.tried[cur].length?`<button class="btn" data-give="${cur}">להראות את התשובה</button>`:''
    :!done&&!rev?`<button class="btn ${q.check&&!steps?'':'main'}" data-step="1">${steps?'הצעד הבא':'לצעד הראשון'}</button>`
    :at<0?`<a class="btn ${ready?'main':''}" href="#/practice">לכל השאלות</a>`:last?`<a class="btn ${ready?'main':''}" href="#/">סיום הסבב</a>`:`<a class="btn ${ready?'main':''}" href="#/q/${session.ids[at+1]}">השאלה הבאה</a>`;
  // Hints open one at a time, only on request, and only before the solution.
  const hints=`<div class="aid">${!q.hints||done||steps||rev?'':L.hintBox(q.hints,A.hint||0)}<button class="btn text" data-help="idea"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2"/></svg>אינטואיציה</button></div>`,atEnd=s2&&!q.mc;
  view.className='solve';
  view.innerHTML=`<div class="qbar"><a class="gear" href="#/practice" aria-label="סגירה, לכל השאלות"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a><ol class="steps">${[['הכלי הפותח',s1,'first'],['המלכודת',s2,'trap'],['פתרון',done,'solve']].filter(x=>!A.only||A.only.includes(x[2])).map(([t,d],i,l)=>`<li class="${d?'done':!i||l[i-1][1]?'now':''}"><span>${t}</span></li>`).join('')}</ol>${at>=0?`<span class="mute" title="${esc(session.title)}">${at+1} מתוך ${session.ids.length}</span>`:''}</div>
  <div class="duo"><div class="qside"><section class="qhead"><h1>${rich(q.title)}</h1><div class="meta"><span>${esc(q.source.label)}</span>${q.pts?`<span>${q.pts} נקודות${q.bonus?' בונוס':''}</span>`:q.bonus?'<span>שאלת בונוס</span>':''}${L.place(q)}${badge(TD[q.topic])}</div>${A.only?`<p class="mute">חוזרים רק על מה שהשתבש: ${A.only.map(k=>KIND[k]).join(' ו')}.</p>`:''}</section>
  <div class="card box body"><div class="bt ${clip&&!A.body?'clip':''}">${L.bodyOf(q)}${q.mc&&!s2?`<div class="mute" style="margin-top:10px">${q.mc.options.map((o,i)=>`<div class="box"><b>${HEB[i]}.</b> ${rich(o)}</div>`).join('')}</div>`:''}</div>${clip?`<button class="btn text" data-body aria-expanded="${!!A.body}">${A.body?'לצמצם את הנוסח':q.circ?'לנוסח ולשרטוט':'לנוסח המלא'}</button>`:''}</div></div><div class="qwork">
  ${atEnd?'':hints}${stage('first','הכלי הפותח',s1)}${s1?stage('trap','המלכודת',s2):''}
  ${rev?`<section><button class="btn text" data-whole>להמשיך לפתרון המלא</button></section>`:s2?`<section class="stage live end"><h2>${q.mc?'בחירת התשובה':'פתרון'}</h2>${atEnd?hints:''}
    ${q.check&&(!A.steps||A.res.length)?answerBox(q,A):''}
    ${q.mc?`${quiz('mc')}${done&&q.solution.length?`<h3 style="margin-top:18px">${q.full?'הפתרון המלא':'הדרך המלאה'}</h3>${q.full?L.guided(q,A)+L.why(q):`<ol class="path">${L.steps(q)}</ol>`}`:''}`:`${A.steps?L.guided(q,A):`<p${q.check?' class="or"':''}>${q.check?'או השוו לפתרון המלא, צעד אחרי צעד.':'פתרו על דף, ורק אז חשפו את הפתרון המלא, צעד אחרי צעד.'}</p>`}
      ${A.all?'':`<button class="btn text" data-step="99">${all?'לפתוח את כל הצעדים':'להראות את כל הפתרון'}</button>`}`}
    ${done?fig(q.fig)+fig(q.fig2):''}${done&&!q.mc?`<div class="say box"><b>תשובה סופית</b>${para(q.answer.replace(/\$;\s+/g,"$$\n"))}</div>${L.why(q)}`:''}
    ${done?'':L.selfCheck(ctx,q)}${done&&q.note?`<div class="note box"><b>שימו לב:</b> ${rich(q.note)}</div>`:''}${done&&q.related?`<p class="mute box">${rich(q.related)}</p>`:''}
    ${done?`<p class="mute">${q.verified==='numeric'?'התוצאות החישוביות בשאלה נבדקו גם נומרית.':'התשובה נבדקה בגזירה ידנית.'}</p>`:''}
    ${done&&!q.mc&&!A.graded?`<h3>איך הלך?</h3><div class="grade"><button class="btn" data-g="good">פתרתי נכון</button><button class="btn" data-g="partial">חלקית</button><button class="btn" data-g="bad">טעיתי</button></div>`:''}</section>`:''}
  ${ready?`<section>${A.won?'<p class="say ok"><b>יפה, הפעם זה יצא.</b> השאלה יצאה מבנק הטעויות.</p>':e?.status==='open'&&clean?`<p class="say ok"><b>יפה, הפעם זה יצא.</b> השאלה תחזור לבדיקה נוספת ${when}.</p>`:e?.status==='open'?`${A.graded==='good'?'<p class="say ok"><b>הפתרון נכון.</b></p>':''}<p>השאלה בבנק הטעויות${why.length?` בגלל ${why.length>1?'השלבים':'השלב'} ${why.map(x=>`„${x}”`).join(' ו')}`:''}. היא תחזור ${when}.</p><label for="note">כתבו במשפט אחד מה השתבש. זה מה שיופיע בחזרה.</label><textarea id="note" rows="2" placeholder="למשל: הפכתי את סימן הזרם במקור התלוי">${esc(e.note)}</textarea>`:''}${seen(id)}${sim(q).length?`<h3 style="margin-top:18px">עוד שאלות עם אותו רעיון</h3>${sim(q).map(x=>`<a class="q" href="#/q/${x.id}"><h3>${rich(x.title)}</h3><div class="mute">${esc(x.source.label)}</div></a>`).join('')}`:''}</section>`:''}
  </div></div><div class="row sp move">${at>0?`<a class="btn text" href="#/q/${session.ids[at-1]}">לשאלה הקודמת</a>`:'<span></span>'}${finished(q,A)?'<button class="btn text" data-redo>לתרגל מחדש</button>':at>=0&&!last&&!done?`<a class="btn text" href="#/q/${session.ids[at+1]}">לדלג על השאלה</a>`:''}</div>
  <div class="go">${s2&&!rev?'<button class="btn text" data-help="body">השאלה</button>':''}<button class="btn text" data-help="sheet">נוסחאות</button>${steps&&!done?'':`<button class="btn text" data-help="${q.topic}">מדריך</button>`}${primary}</div>`;
  {const t=view.querySelector('.bt.clip');if(t&&t.scrollHeight-t.clientHeight<48){t.classList.remove('clip');view.querySelector('[data-body]').remove()}}
  keepLast(q,A);
  fitMath(view);keepTries();
  for(const t of view.querySelectorAll('details'))t.ontoggle=()=>fitMath(t);
  if(q.check)bindAnswers(q,A);
  const n=$('#note');if(n)n.onchange=()=>{S.setNote(id,n.value);toast('ההערה נשמרה')};
  view.onclick=ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;const {k,i,step,g,give,help:h,part:pt}=b.dataset;
    if(h)return help(h,q);
    if('body' in b.dataset||pt){if(pt)A.part=+pt;else A.body=!A.body;const y=scrollY;question(id);scrollTo(0,y);view.querySelector(pt?`[data-part="${pt}"]`:'[data-body]')?.focus({preventScroll:true});return}
    if('hint' in b.dataset){A.hint=(A.hint||0)+1;const y=scrollY;question(id);scrollTo(0,y);const t=view.querySelector('.hint:last-of-type');t.focus({preventScroll:true});t.scrollIntoView({block:'nearest'});return}
    if('check' in b.dataset)return checkAnswers(q,A);
    if(b.dataset.ins)return;
    if('whole' in b.dataset){delete A.only;question(id);const s=view.querySelector('.stage.end');s.tabIndex=-1;s.focus({preventScroll:true});return toStage(s)}
    if('redo' in b.dataset){delete tries[id];if(lastOpen()?.id===id)forget();question(id);return scrollTo(0,0)}
    if('cont' in b.dataset){const j=A.hold==='first'?1:2;A.hold=null;endReview(A,id);question(id);due();const s=view.querySelectorAll('.stage')[j];if(s){s.tabIndex=-1;s.focus({preventScroll:true});toStage(s)}return}
    const K=k||give,fresh=K&&!A.tried[K].length;
    A.fresh=null;
    if(K){const o=part(K),ok=k&&+i===o.answer;if(ok&&K!=='mc')A.fresh=K;
      if(fresh)S.recordStep(id,K==='mc'?'solve':K,ok);
      if(k&&!ok){A.tried[K].push(+i);S.logError(id,K==='mc'?'solve':K);if(A.tried[K].length>=o.options.length-1)A[K]=o.answer}else A[K]=o.answer;
      // An answer that was shown, not found, stays alone on the screen until the reader moves on.
      if(A[K]!==null&&!ok){A.shown[K]=1;if(K!=='mc')A.hold=K}
      if(K==='mc'&&A.mc!==null)mark(A,id,A.tried.mc.length?'bad':A.tried.first.length||A.tried.trap.length?'partial':'good')}
    else if(step){const was=A.steps;A.steps=Math.min(L.total(q),was+ +step);A.at=+step>1?was:A.steps-1;A.part=null;if(+step>1){A.all=1;A.part=L.partOf(q,was)}}
    else if(g){A.graded=g;if(g!=='good')S.logError(id,'solve');if(!A.missed)S.recordStep(id,'solve',g==='good');mark(A,id,g)}
    else return;
    if(K)endReview(A,id);
    const y=scrollY;question(id);scrollTo(0,y);due();keepTries();
    // A right answer brings its explanation and the next stage to the top; the first step of a part opens at the head of the part.
    const st=view.querySelectorAll('.stage')[K==='first'?0:K==='trap'?1:2],s0=step&&view.querySelectorAll('.st')[A.at],t=K?(A.fresh===K?st:k&&A[K]===null?st.querySelector(`[data-k][data-i="${i}"]+.why`):st.querySelector('[data-say]')):s0&&!s0.previousElementSibling?s0.closest('.guided'):s0;
    if(t){t.tabIndex=-1;t.focus({preventScroll:true});if(K&&A.fresh===K)toStage(t);else t.scrollIntoView({block:K&&A.shown[K]?'center':t.matches('.guided')?'start':'nearest'})}};
}
/** Records the result, and remembers when it was the last review that the question needed. */
function mark(A,id,g){const o=S.state().errors[id]?.status==='open';S.grade(id,g);A.won=o&&S.state().errors[id].status==='resolved'}
/** Moves on to a stage with the question still on the screen, unless the stage would then start too low. */
function toStage(e){const b=view.querySelector('.body');if(getComputedStyle(b.parentNode).position==='sticky')return e.scrollIntoView({block:'start'});(e.getBoundingClientRect().top-b.getBoundingClientRect().top<innerHeight*.5?b:e).scrollIntoView({block:'start'})}
/* ---------- typed final answers ---------- */
const PAD=[['j','j'],['∠','∠'],['√','√(|)'],['xⁿ','^(|)'],['e','e^(|)'],['a/b','/'],['( )','(|)'],['π','π']];
const vname=v=>v==='w'?'ω':v;
const proves=q=>/הוכיחו|הראו|נמקו|הסבירו|ציירו|קבעו|רשמו|האם/.test(q.body);
function answerBox(q,A){
  const ok=q.check.every((_,i)=>A.res[i]?.ok),lock=A.steps>0;
  return `<div class="ans"><div class="row sp"><h3>בדיקת התשובה שלי</h3>${lock?'':'<button class="btn text" data-help="body">השאלה</button>'}</div>${lock?'':'<p class="mute">הקלידו את מה שיצא על הדף. אפשר למלא רק חלק מהסעיפים.</p>'}
  ${q.check.map((f,i)=>{const r=A.res[i];return `<div class="af ${r?r.ok?'ok':'bad':''}"><label for="a${i}" class="box">${rich(f.l)}</label><input id="a${i}" data-ans="${i}" type="text" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(A.ans[i]||'')}" ${r?.ok||lock?'readonly':''}><div class="prev" id="p${i}">${preview(A.ans[i],f,r)}</div>${r?r.ok?'<div class="fb"><b>נכון.</b></div>':`<div class="fb box"><b>${r.bad?'לא הצלחתי לקרוא את התשובה.':r.soft?'כמעט.':'לא מתאים.'}</b> ${rich(r.bad?esc(r.bad):r.hint||'לא זיהיתי טעות מוכרת. חזרו לשלב הראשון על הדף, או פתחו את הפתרון שלב אחרי שלב.')}</div>`:''}</div>`}).join('')}
  ${ok?`<div class="say ok"><b>כל התוצאות נכונות.</b> ${proves(q)?'יש בשאלה גם חלק שלא נבדק כאן, ולכן השוו את הדרך לפתרון וסמנו איך הלך.':'הפתרון המלא מופיע למטה, להשוואה עם הדרך שלכם.'}</div>`:lock?'':`<div class="pad" dir="ltr">${PAD.map(([l,v])=>`<button data-ins="${esc(v)}" aria-label="הוספת ${esc(l)}">${esc(l)}</button>`).join('')}${[...new Set(q.check.flatMap(f=>f.v||[]))].map(v=>`<button data-ins="${vname(v)}">${vname(v)}</button>`).join('')}</div><button class="btn main" data-check>בדיקה</button>`}</div>`;
}
function preview(s,f,r){if(!s?.trim())return '';try{return `<span class="md" dir="ltr" tabindex="0">${tex(r?.tex||show(s,f),true)}</span>`}catch(e){return `<span class="mute">${esc(e.message)}</span>`}}
let field=null;
function bindAnswers(q,A){
  for(const e of view.querySelectorAll('[data-ans]')){const i=+e.dataset.ans;e.onfocus=()=>field=e;e.oninput=()=>{A.ans[i]=e.value;A.res[i]=null;keepTries();e.closest('.af').className='af';e.closest('.af').querySelector('.fb')?.remove();$('#p'+i).innerHTML=preview(e.value,q.check[i]);fitMath($('#p'+i))};e.onkeydown=k=>{if(k.key==='Enter')checkAnswers(q,A)}}
  // Looking at the question from here leaves the field active, so closing it returns to the typing.
  const look=view.querySelector('.ans [data-help]');if(look)look.onpointerdown=e=>e.preventDefault();
  // pointerdown keeps the phone keyboard open while a symbol is inserted.
  for(const b of view.querySelectorAll('[data-ins]')){b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{
    const e=field?.isConnected&&!field.readOnly?field:view.querySelector('[data-ans]:not([readonly])');if(!e)return;const [a,z,c]=[e.selectionStart,e.selectionEnd,b.dataset.ins],bar=c.includes('\u0001')?'\u0001':'|',one=c.length===1,at=one?-1:c.indexOf(bar),t=at<0?c:c.replace(bar,e.value.slice(a,z));
    e.focus();e.setRangeText(t,a,z,'end');if(at>=0){const p=a+at+(z-a);e.setSelectionRange(p,p)}e.dispatchEvent(new Event('input'))}}
}
function checkAnswers(q,A){
  let n=0;q.check.forEach((f,i)=>{const s=A.ans[i];if(A.res[i]?.ok||!s?.trim())return;n++;try{A.res[i]=check(s,f)}catch(e){A.res[i]={ok:false,bad:e.message};return}if(!A.res[i].ok&&!A.res[i].soft)A.miss++});
  if(!n)return toast('קודם מקלידים תשובה');
  if(A.miss&&!A.missed){A.missed=1;S.logError(q.id,'solve');S.recordStep(q.id,'solve',false)}
  if(q.check.every((_,i)=>A.res[i]?.ok)){A.steps=L.total(q);A.all=1;A.part=0;if(!proves(q)){A.graded=A.miss?'partial':'good';if(!A.miss)S.recordStep(q.id,'solve',true);mark(A,q.id,A.graded)}}
  const y=scrollY,on=document.activeElement,typing=on?.dataset.ans??(on?.closest('.ans')&&on.matches(':focus-visible')?'':null);question(q.id);scrollTo(0,y);due();
  if(typing!=null){const e=view.querySelector(`[data-ans="${typing}"]:not([readonly])`)||view.querySelector('.af.bad [data-ans]:not([readonly])')||[...view.querySelectorAll('[data-ans]:not([readonly])')].find(x=>!x.value.trim())||view.querySelector('.ans .say');if(e){if(!e.matches('input'))e.tabIndex=-1;e.focus({preventScroll:true})}}
  view.querySelector('.af.bad,.ans .say')?.scrollIntoView({block:'center'});
}
/** Same main topic first, then most shared topics; unseen questions before seen ones. */
function sim(q){const P=S.state().progress;return qs.filter(x=>x.id!==q.id&&x.topic===q.topic).map(x=>[x,x.topics.filter(t=>q.topics.includes(t)).length-(P[x.id]?2:0)+(x.source.type==='exam'?.5:0)]).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0])}
function help(k,q){
  if(k==='sheet')showHelp('דף נוסחאות',L.sheetHTML(ctx));else if(k==='body')showHelp('השאלה',`<div class="card box">${L.bodyOf(q)}</div>`);else if(k==='idea')showHelp('אינטואיציה',L.ideaHTML(ctx,q));else showHelp(esc(TD[k].name),L.guideHTML(ctx,k));
}
function showHelp(title,html){
  const d=$('#help');d.innerHTML=`<div class="row sp"><h2>${title}</h2><button class="btn" data-x>סגירה</button></div>${html}`;
  d.onclick=e=>{const b=e.target.closest('[data-topic]');if(e.target===d||e.target.closest('[data-x],a'))d.close();if(b){d.close();ctx.topic(b.dataset.topic)}};d.showModal();d.scrollTop=0;fitMath(d);for(const t of d.querySelectorAll('details'))t.ontoggle=()=>fitMath(t);
}

/* ---------- labs ---------- */
let meth={},redrawM=null;const MK=key('methods');let labAt={};try{labAt=JSON.parse(sessionStorage.getItem(MK))||{}}catch{}
function labs(){
  const grid=X=>`<div class="labgrid">${X.map(l=>`<a class="card labcard" href="#/labs/${l.id}"><svg viewBox="0 0 96 64" aria-hidden="true">${l.ico}</svg><div><h2>${l.name}</h2><p class="mute">${l.desc}</p></div></a>`).join('')}</div>`;
  view.innerHTML=`<h1>מעבדות</h1><h2>שיטות לפתרון מעגלים</h2><p>רואים כל שיטה על המעגל עצמו, צעד אחר צעד, במעגלים מהתרגולים ומההרצאות.</p>${grid(METHODS)}<h2>מעבדות להזזה</h2><p>נחשו קודם, ורק אז הזיזו.</p>${grid(LABS)}`;view.className='wide';view.onclick=null;
}
function lab(id,at){
  const M=METHODS.find(x=>x.id===id),l=M||LABS.find(x=>x.id===id);if(!l)return labs();view.className='wide';
  if(M&&!meth[id]?.length){view.innerHTML=`<h1>${l.name}</h1>${noPack()}`;view.onclick=e=>{const x=e.target.closest('[data-a]');x&&act(x.dataset.a)};return}
  const rel=applyFilter(qs,{...emptyFilter(),topics:l.topics,high:false});
  view.innerHTML=`<div class="row sp"><h1>${l.name}</h1><a class="btn text" href="#/labs">לכל המעבדות</a></div>${M?'':`<p class="mute">${l.desc}</p>`}<div id="lab"></div>${rel.length?`<section><button class="btn" id="rel">${plural(rel.length,'שאלה קשורה אחת','שאלות קשורות')}</button></section>`:''}`;
  if($('#rel'))$('#rel').onclick=()=>{F={...emptyFilter(),topics:[...l.topics]};keep();location.hash='#/practice'};
  view.onclick=null;if(M){redrawM=openMethod(id,$('#lab'),{items:meth[id],q:i=>byId[i],at,saved:labAt[id],keep:(q,x)=>{labAt[id]=x;try{sessionStorage.setItem(MK,JSON.stringify(labAt))}catch{}const h=`#/labs/${id}/${q}`;if(location.hash!==h){history.replaceState(null,'',h);here=h}}});return}
  openLab(id,$('#lab'));fitMath(view);
  $('#lab').addEventListener('click',e=>{if(e.target.closest('button')){fitMath($('#lab'));const r=$('#lab .say');if(r&&e.target.closest('#ck,#sl,#rv'))r.scrollIntoView({block:'nearest'})}});
}

/* ---------- errors and weakness map ---------- */
const pct=x=>Math.round(x*100)+'%';
function weakPanel(n){
  const w=S.weakness(qs,topics.topics).slice(0,n),r=S.stageRates(),tot=r.first.n+r.trap.n+r.solve.n;
  if(tot<4||!qs.length)return `<section class="panel"><h2>מפת החולשות</h2><p class="mute">אחרי כמה שאלות תופיע כאן תמונה של מה כדאי לחזק: באיזה נושא, ובאיזה שלב של הפתרון.</p></section>`;
  const st=[['first','זיהוי הכלי'],['trap','המלכודת'],['solve','הפתרון']].filter(([k])=>r[k].n),low=[...st].sort((a,b)=>r[a[0]].rate-r[b[0]].rate)[0],tip={first:'כדאי תרגול בזק על הכלי הפותח, ומעבר על הטבלה „איזה כלי” בלימוד.',trap:'כדאי לעבור על המלכודות במדריכים לפני כל סבב.',solve:'השלב החלש הוא הפתרון עצמו. כדאי לפתור על דף עד הסוף ולהשוות לפירוט שלב אחר שלב.'}[low[0]];
  return `<section class="panel"><h2>מפת החולשות</h2><div class="rates">${st.map(([k,l])=>`<div><b>${pct(r[k].rate)}</b><span>${l}</span></div>`).join('')}</div><p class="mute">אחוז ההצלחה בניסיון הראשון. ${r[low[0]].rate<.85?tip:''}</p>${w.map(x=>`<div class="weak ${side(x.t.archetype)}"><div><b>${esc(x.t.name)}</b></div><span class="n">${pct(x.rate)}</span><span class="track"><i style="width:${x.rate*100}%"></i></span><div class="row"><button class="btn" data-topic="${x.t.id}">תרגול</button><a class="btn text" href="#/guide/${x.t.id}">מדריך</a></div></div>`).join('')}</section>`;
}
function errors(){
  const o=S.openErrors(),now=Date.now(),day=t=>{const d=S.daysTo(t,now);return d<=0?'לחזרה היום':d===1?'לחזרה מחר':`לחזרה בעוד ${d} ימים`};
  const cnt={};for(const [,e] of o)for(const k of e.kinds)cnt[k]=(cnt[k]||0)+1;
  view.innerHTML=`<h1>טעויות וחולשות</h1>${weakPanel(6)}<h2 style="margin-top:22px">בנק הטעויות</h2>${o.length?`<p>${Object.entries(cnt).map(([k,n])=>`${KIND[k]||esc(k)}: ${n}`).join(', ')}</p><div class="row"><button class="btn main" data-a="run">תרגול הטעויות</button>${o.some(([i])=>byId[i]&&wrongOnly(i))?'<button class="btn" data-a="part">רק השלבים שהשתבשו</button>':''}</div>`:'<div class="card"><p>עוד אין טעויות. כל תשובה שגויה בשלב הכלי הפותח, המלכודת או הפתרון תישמר כאן ותחזור אחרי יום, 3, 7 ו־16 ימים.</p><a class="btn" href="#/practice">לתרגול</a></div>'}
  ${o.map(([id,e])=>{const q=byId[id];return `<article class="card"><h3>${q?`<a class="tap" href="#/q/${id}">${rich(q.title)}</a>`:esc(id)}</h3><div class="meta"><span>${q?esc(q.source.label):'שאלה שאינה במאגר הטעון'}</span><b>${day(e.due)}</b><span>${e.kinds.map(k=>KIND[k]||esc(k)).join(', ')}</span></div><textarea rows="1" data-n="${id}" aria-label="הערה לטעות" placeholder="מה השתבש?" style="margin-top:10px">${esc(e.note)}</textarea>${q&&wrongOnly(id)?`<button class="btn text" data-part="${id}">לחזור רק על: ${wrongOnly(id).map(k=>KIND[k]).join(' ו')}</button>`:''}<button class="btn text" data-rm="${id}">הסרה מהבנק</button></article>`}).join('')}
  <section><h2>מעבר בין הטלפון לטאבלט</h2><p class="mute">מייצאים קובץ במכשיר אחד וטוענים בשני. לכל שאלה נשמר העדכון האחרון, ודבר לא נמחק.</p><div class="row"><button class="btn" data-a="export">ייצוא</button><button class="btn" data-a="import">ייבוא</button></div></section>`;
  view.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='run')start(o.map(([i])=>i).filter(i=>byId[i]),'תרגול טעויות');else if(b.dataset.a==='part')review(o.map(([i])=>i).filter(i=>byId[i]),'חזרה על השלבים שהשתבשו');else if(b.dataset.part)review([b.dataset.part],'חזרה על שלב');else if(b.dataset.a)act(b.dataset.a);else if(b.dataset.topic)ctx.topic(b.dataset.topic);else if(b.dataset.rm){S.closeError(b.dataset.rm);errors();due();toast('הוסר מהבנק')}};
  view.onchange=e=>{if(e.target.dataset.n){S.setNote(e.target.dataset.n,e.target.value);toast('ההערה נשמרה')}};
}

function settings(){
  const t=S.state().settings.theme;
  view.innerHTML=`<h1>גיבוי, מאגר והגדרות</h1>
  <section class="card"><h2>מאגר השאלות</h2><p>${qs.length?`טעונות ${qs.length} שאלות. המאגר שמור במכשיר הזה בלבד.`:'עדיין לא נטען מאגר.'}</p><div class="row"><button class="btn ${qs.length?'':'main'}" data-a="pack">${qs.length?'טעינת גרסה אחרת':'טעינת מאגר השאלות'}</button>${qs.length?'<button class="btn text" data-a="drop">הסרה מהמכשיר</button>':''}</div></section>
  <section class="card"><h2>ההתקדמות שלי</h2><p>שאלות שתורגלו: ${Object.keys(S.state().progress).length}. טעויות פתוחות: ${S.openErrors().length}.</p><div class="row"><button class="btn" data-a="export">ייצוא</button><button class="btn" data-a="import">ייבוא</button><button class="btn text" data-a="wipe">מחיקת ההתקדמות</button></div></section>
  <section class="card"><h2>תאריך הבחינה</h2><label for="xd" class="mute">לחישוב קצב יומי בדף הבית</label><input type="date" id="xd" value="${esc(S.state().settings.exam||'')}"></section>
  <section class="card"><h2>תצוגה</h2><div class="seg">${[['auto','לפי המכשיר'],['light','בהיר'],['dark','כהה']].map(([k,n])=>`<button data-th="${k}" aria-pressed="${t===k}">${n}</button>`).join('')}</div></section>
  <section class="card"><h2>התקנה למסך הבית</h2><p>באייפון ובאייפד: פתחו בספארי, הקישו על שיתוף ואז על „הוספה למסך הבית”. באנדרואיד: תפריט הדפדפן ואז „התקנת אפליקציה”.</p><p>האפליקציה המותקנת שומרת נתונים בנפרד מהדפדפן, לכן ייתכן שתתבקשו להדביק בה את הקישור האישי פעם אחת. בלי התקנה, ספארי עלול למחוק נתונים של אתר שלא נפתח שבוע, ולכן כדאי להתקין או לייצא גיבוי.</p></section>`;
  $('#xd').onchange=e=>{S.setExam(e.target.value);due();toast('נשמר')};
  view.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.th){S.setSetting('theme',b.dataset.th);theme();settings()}
    else if((b.dataset.a==='wipe'||b.dataset.a==='drop')&&!b.dataset.sure){b.dataset.sure=1;b.textContent='לחיצה נוספת תמחק';b.style.color='var(--bad)'}else act(b.dataset.a)};
}

/* ---------- actions ---------- */
async function unlock(k){
  try{const p=await S.unlockPack(k);use(p);toast(p.unsaved?'השאלות נטענו, אבל אין מקום לשמור אותן במכשיר. בפתיחה הבאה תצטרכו שוב את הקישור.':`נטענו ${p.questions.length} שאלות`);return true}catch{toast(navigator.onLine===false?'אין חיבור לרשת, ולכן הקישור לא נטען. התחברו ונסו שוב.':'הקישור לא תקין, או שאין חיבור לרשת');return false}
}
async function act(a){
  if(a==='link'){const k=$('#lk').value.trim().split(/[\/#]/).pop();if(!k)return toast('קודם מדביקים את הקישור האישי');if(await unlock(k)){route();due()}return}
  if(a==='pack'||a==='import'){const i=$('#file');i.value='';i.onchange=async()=>{try{const f=i.files[0];if(!f)return;const d=JSON.parse(await f.text());
      if(d.kind===PACK){if(!S.validPack(d))throw 0;await S.savePack(d);use(d);toast(`נטענו ${d.questions.length} שאלות`)}
      else if(d.kind===PROGRESS)toast(`עודכנו ${S.importData(d)} רשומות`);else throw 0;
      route();due()}catch{toast('הקובץ אינו קובץ מאגר או גיבוי תקין של הקורס הזה')}};i.click()}
  else if(a==='export'){const name=`${COURSE.id}-${new Date().toLocaleDateString('en-CA')}.json`,f=new File([JSON.stringify(S.exportData())],name,{type:'application/json'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
    const l=document.createElement('a');l.href=URL.createObjectURL(f);l.download=name;l.click();setTimeout(()=>URL.revokeObjectURL(l.href),5e3);toast('קובץ הגיבוי ירד למכשיר')}
  else if(a==='wipe'){S.clearAll();L.reset();tries={};keepTries();forget();due();settings();toast('ההתקדמות נמחקה')}
  else if(a==='drop'){await S.dropPack();use(null);settings();toast('המאגר הוסר מהמכשיר')}
}
const use=p=>{qs=p?.questions||[];topics=p?.topics||EMPTY;G=p?.guides||{guides:{},theorems:[],weeks:[],clues:[],gloss:[]};sheet=p?.sheet||[];TD=Object.assign(Object.create(null),Object.fromEntries(topics.topics.map(t=>[t.id,t])));ver=p?.version;meth=p?.methods||{};byId=Object.assign(Object.create(null),Object.fromEntries(qs.map(q=>[q.id,q])))};
const due=()=>{const n=S.dueErrors().filter(([i])=>byId[i]).length,b=$('#due');b.hidden=!n;b.textContent=n};
const theme=()=>{const t=S.state().settings.theme;t==='auto'?delete document.documentElement.dataset.theme:document.documentElement.dataset.theme=t;for(const m of document.querySelectorAll('meta[name=theme-color]')){m.dataset.own??=m.content;m.content=t==='auto'?m.dataset.own:getComputedStyle(document.body).backgroundColor}refreshLab();redrawM?.()};
function route(){
  const [,a='',b,c]=location.hash.split('/');
  if(a==='unlock'){history.replaceState(null,'','#/');view.innerHTML='<h1>טוען את השאלות</h1>';unlock(b||'').then(()=>{route();due()});return}
 view.className='';view.onclick=view.onchange=null;document.body.classList.toggle('solving',a==='q'&&!!byId[b]);closeLab();stopMethod();redrawM=null;L.stopTick();$('#help').close();if(a!=='q')live=null;
  const open=['','labs','settings'].includes(a)||qs.length;
  if(!open){view.innerHTML=`<h1>${{practice:'תרגול',exam:'תרגול',drill:'תרגול',errors:'טעויות'}[a]||'לימוד'}</h1>${noPack()}`;view.onclick=e=>{const x=e.target.closest('[data-a]');x&&act(x.dataset.a)}}else ({__proto__:null,'':home,practice,q:()=>question(b),labs:()=>b?lab(b,c):labs(),errors,sheet:()=>L.learn(ctx),path:()=>L.learn(ctx,'path'),thms:()=>L.learn(ctx,'thms'),clues:()=>L.learn(ctx,'clues'),formulas:()=>L.learn(ctx,'sheet'),guide:()=>L.guide(ctx,b),exam:()=>L.exam(ctx,b),drill:()=>L.drill(ctx),settings}[a]||home)();
  fitMath(view);const tab={q:'practice',exam:'practice',drill:'practice',guide:'sheet',path:'sheet',thms:'sheet',clues:'sheet',formulas:'sheet',settings:''}[a]??a;
  for(const l of document.querySelectorAll('#nav a'))l.getAttribute('href')==='#/'+tab?l.setAttribute('aria-current','page'):l.removeAttribute('aria-current');
}
// Back returns to the place that was left; a tap on a link opens at the top.
const YK=key('scroll');let back0={};try{back0=JSON.parse(sessionStorage.getItem(YK))||{}}catch{}
history.scrollRestoration='manual';const pos={...back0.pos};if(back0.shown>30)shown=back0.shown;let here=location.hash,tapped=0;
addEventListener('scroll',()=>{pos[here]=scrollY},{passive:true});
addEventListener('hashchange',()=>{const back=Date.now()-tapped>700,h=$('#help');
  // Where the browser does not close a dialog on Back by itself, Back closes it and the page underneath stays.
  if(h.open){h.close();history.forward();return}
  here=location.hash;const y=back?pos[here]||0:0;route();scrollTo(0,y);view.focus({preventScroll:true})});
// A swipe that turned into scrolling gives a slider its value back.
let slid=null;addEventListener('pointerdown',e=>{slid=e.target.type==='range'?[e.target,e.target.value]:null},true);
addEventListener('pointercancel',()=>{if(slid){const [e,v]=slid;slid=null;setTimeout(()=>{if(e.value!==v){e.value=v;e.dispatchEvent(new Event('input'))}})}},true);
// The second tap of a double tap must not land on whatever the first one has just drawn, or confirm a deletion.
let last={t:0};addEventListener('click',e=>{const now=Date.now(),b=e.target.closest?.('button,a');tapped=now;
  if(b&&e.clientX&&now-last.t<350&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<12&&(b!==last.b||b.dataset.sure)&&!b.closest('#lab')){e.preventDefault();e.stopPropagation();return}
  last={t:now,x:e.clientX,y:e.clientY,b};
  if(b?.matches('a[href^="#/q/"]')&&!b.closest('.go,.move')){renew(b.hash.slice(4));keepTries()}},true);
let rs,wide=innerWidth;addEventListener('resize',()=>{clearTimeout(rs);rs=setTimeout(()=>{fitMath(view);refreshLab();if(wide!==innerWidth){wide=innerWidth;redrawM?.()}},120)});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{refreshLab();redrawM?.()});
document.querySelector('.skip').onclick=e=>{e.preventDefault();view.focus();view.scrollIntoView()};
addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='lk')act('link')});
// The app often stays in memory overnight: the due badge and the home screen follow the date.
let today=new Date().toDateString();document.addEventListener('visibilitychange',()=>{const d=new Date().toDateString();if(document.hidden||d===today)return;today=d;due();if(/^#?\/?$/.test(location.hash)||location.hash==='#/errors')route()});
// Progress that was erased or imported in another tab shows here too, on the screens that only display it.
let st;addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(key('')))clearTimeout(st),st=setTimeout(()=>{if(['','#/','#/errors','#/path','#/sheet'].includes(location.hash)&&!$('#help').open&&!document.activeElement?.matches('input,textarea')){const y=scrollY;route();due();scrollTo(0,y)}},80)});
// A reload returns to the same place.
addEventListener('pagehide',()=>{try{sessionStorage.setItem(YK,JSON.stringify({h:location.hash,y:scrollY,pos,shown}))}catch{}});
const ctx={view,methods:t=>METHODS.filter(x=>x.topics[0]===t&&meth[x.id]?.length),start,pane:showHelp,badge,side,noPack,act:a=>act(a),due:()=>due(),/** Carry a drill answer into the full question, so it is not asked again. */
  seed(id,k,a){const q=byId[id],A=tries[id]={...structuredClone(NEW),id},o=k==='first'?q.first_step:q.trap;A[k]=o.answer;if(a!==o.answer){A.tried[k]=[a];A.shown[k]=1}keepTries()},topic:t=>start(applyFilter(qs,{...emptyFilter(),topics:[t]}).map(q=>q.id),TD[t].name),get qs(){return qs},get byId(){return byId},get TD(){return TD},get topics(){return topics},get G(){return G},get sheet(){return sheet},get meta(){return meta}};
S.onSaveError(()=>toast('אין מקום פנוי במכשיר, ולכן ההתקדמות לא נשמרת. פנו מקום וייצאו גיבוי.'));
try{meta=await (await fetch('data/meta.json')).json()}catch{}
theme();use(await S.loadPack());route();due();
if(back0.h===location.hash&&performance.getEntriesByType('navigation')[0]?.type!=='navigate')scrollTo(0,back0.y);
if(qs.length&&meta.version&&ver!==meta.version)S.packKey().then(async k=>{if(k){use(await S.unlockPack(k));if(!live)route()}}).catch(()=>{});
document.fonts?.ready.then(()=>{fitMath(view);refreshLab()});
// A symbol font may arrive only with the first matrix or large bracket; what was measured before it is measured again.
document.fonts?.addEventListener?.('loadingdone',()=>{for(const m of document.querySelectorAll('.md[data-w]'))m.dataset.w=0;fitMath(view);if($('#help').open)fitMath($('#help'))});
if(navigator.serviceWorker?.controller){let once;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!once&&!live&&!L.busy()){once=1;location.reload()}})}
if('serviceWorker' in navigator&&location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(()=>{});
