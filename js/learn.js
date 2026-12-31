// Guides, formula sheet, quick drill and the exam simulation. Every screen gets the shared context from app.js.
import * as S from './store.js';
import {rich,para,esc,fitMath} from './math.js';
import {circ} from './circ.js';
import {COURSE,key} from './course.js';
import {fig} from './fig.js';
const HEB='אבגדהו';
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- the course path and the guides ---------- */
/** The course is ordered by its tutorials; the units after the last one have none. The field in the data is still called week. */
export const unit=w=>`${w<=COURSE.tutorials?'תרגול':'יחידה'} ${w}`,wk=x=>unit(x.week);
/** Beside the source of a question, which for a tutorial question already names the unit. */
export const place=q=>q.source.type==='tutorial'?'':`<span>ביחידה של ${unit(q.week).replace(/^יחידה /,'מרחב המצב, ')}</span>`;
/** The wording of a question with its circuits and its given graphs. */
export const bodyOf=q=>rich(q.body)+[q.circ,...(q.circs||[])].map(circ).join('')+[q.given,...(q.givens||[])].map(fig).join('');
const PRI={high:'חשיבות גבוהה',medium:'חשיבות בינונית',low:'חשיבות נמוכה'},pri=t=>`<span class="pri ${t.frequency}">${PRI[t.frequency]}</span>`;
const often=t=>esc(t.where);
const done=t=>!!S.state().path[t.id]?.done;
/** The first topic that was not marked as studied, in the order of the course. */
export const nextTopic=c=>c.topics.topics.find(t=>!done(t));
/** The unit of this week of the semester, one tutorial a week, or 0 outside it. */
export const thisWeek=(c,now=Date.now())=>{const n=Math.floor((now-new Date(c.topics.start+'T00:00'))/6048e5)+1;return n>=1&&n<=COURSE.weeks?n:0};
export const guideHTML=(c,id)=>{const t=c.TD[id],g=c.G.guides[id];if(!g)return '';const ex=g.ex&&c.byId[g.ex],n=c.qs.filter(q=>q.topics.includes(id)).length,th=c.G.theorems.filter(x=>x.topics.includes(id));
  return `<div class="meta"><span>${wk(t)}</span>${pri(t)}<span>${often(t)}</span></div><div class="imp box"><b>למה זה חשוב</b><p>${rich(g.imp)}</p></div><p class="lead box">${rich(g.idea)}</p>
  <h3>איך מזהים בשאלה</h3><ul class="box">${g.see.map(x=>`<li>${rich(x)}</li>`).join('')}</ul>
  <h3>המתכון</h3><ol class="recipe box">${g.do.map(x=>`<li>${rich(x)}</li>`).join('')}</ol>
  <h3>איפה מאבדים נקודות</h3><ul class="pits box"><li>${rich(t.trap)}</li>${g.pit.map(x=>`<li>${rich(x)}</li>`).join('')}</ul>
  ${g.test?.length?`<h3>איך בודקים את עצמכם</h3><ul class="box">${g.test.map(x=>`<li>${rich(x)}</li>`).join('')}</ul>`:''}
  ${th.length?`<h3>${th.length>1?'המשפטים והכללים':'המשפט'}</h3>${th.map(thmHTML).join('')}`:''}
  <p class="mute">בחומרי הקורס: ${esc(g.sec)}.</p>
  <div class="row">${ex?`<a class="btn" href="#/q/${g.ex}"><span>דוגמה מלאה: ${rich(ex.title)}</span></a>`:''}${n?`<button class="btn" data-topic="${id}">תרגול הנושא (${n})</button>`:''}</div>`};
/** Quick checks of an answer, from the guide of the main topic. They say nothing about the solution itself. */
export const selfCheck=(c,q)=>{const l=c.G.guides[q.topic]?.test;return l?.length?`<details class="fold"><summary><span>איך בודקים את עצמכם</span></summary><ul class="box">${l.map(x=>`<li>${rich(x)}</li>`).join('')}</ul></details>`:''};
export function guide(c,id){
  const t=c.TD[id];if(!t)return learn(c,'path');const T=c.topics.topics,i=T.indexOf(t),nx=T[i+1],pv=T[i-1],d=done(t);
  c.view.className='';
  c.view.innerHTML=`<div class="row sp"><span class="mute">נושא ${i+1} מתוך ${T.length}</span><a class="btn text" href="#/path">למסלול הקורס</a></div><h1>${esc(t.name)}</h1>${c.methods(id).map(x=>`<a class="btn" href="#/labs/${x.id}">לראות על מעגל: ${x.name}</a>`).join(' ')}<section class="panel ${c.side(t.archetype)}">${guideHTML(c,id)}</section>
  <div class="row sp move">${pv?`<a class="btn text" href="#/guide/${pv.id}">הקודם: ${esc(pv.name)}</a>`:'<span></span>'}${d?'<button class="btn text" data-undo>ביטול הסימון</button>':nx?`<a class="btn text" href="#/guide/${nx.id}">לדלג</a>`:''}</div>
  <div class="go">${d&&nx?`<a class="btn main" href="#/guide/${nx.id}">הבא: ${esc(nx.name)}</a>`:d?'<a class="btn main" href="#/path">למסלול הקורס</a>':`<button class="btn main" data-done>${nx?`למדתי. הבא: ${esc(nx.name)}`:'למדתי, סוף המסלול'}</button>`}</div>`;
  c.view.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.topic)c.topic(b.dataset.topic);else if('done' in b.dataset){S.setPath(id,true);location.hash=nx?'#/guide/'+nx.id:'#/path'}else if('undo' in b.dataset){S.setPath(id,false);guide(c,id);fitMath(c.view)}};
  for(const x of c.view.querySelectorAll('details'))x.ontoggle=()=>fitMath(x);
}
function pathHTML(c){
  const T=c.topics.topics,n=T.filter(done).length,nx=nextTopic(c),now=thisWeek(c),P=S.state().progress;
  // A question sits under every topic of its unit that it needs. One that needs only earlier topics is listed after them.
  const mark=q=>P[q.id]?`<span class="st ${P[q.id].last==='good'?'ok':'half'}">${P[q.id].last==='good'?'נפתר':'לחזור'}</span>`:'';
  const ask=q=>`<li><button class="qlink" data-q="${q.id}"><span>${rich(q.title)}<small>${esc(q.source.label)}</small></span>${mark(q)}</button></li>`;
  const inWeek=w=>c.qs.filter(q=>q.week===w),list=(l,h,more='')=>`<details class="wq"><summary>${h}</summary><ol>${l.map(ask).join('')}</ol>${more}</details>`,many=n=>n===1?'שאלה אחת':`${n} שאלות`;
  const row=(t,W)=>{const q=W.filter(x=>x.topics.includes(t.id)),later=c.qs.filter(x=>x.topics.includes(t.id)&&x.week>t.week).length;
    const more=later?`${later===1?'עוד שאלה אחת':`עוד ${later} שאלות`} עם הנושא הזה מחכות ביחידות הבאות, כי צריך בהן גם חומר מאוחר יותר.`:'';
    return `<li class="${done(t)?'on':t===nx?'cur':''}"><a href="#/guide/${t.id}"><h3>${esc(t.name)}</h3><div class="meta">${pri(t)}<span>${often(t)}</span></div><p class="box">${rich(c.G.guides[t.id].imp)}</p></a>${q.length?list(q,`${many(q.length)} ביחידה הזאת`,more&&`<p class="mute">${more}</p>`):c.qs.length?`<p class="mute wn">${more||'במאגר אין שאלה על הנושא הזה.'}</p>`:''}</li>`};
  return `<p>כל הקורס לפי סדר התרגולים: יחידה לכל תרגול, ואחריהן מרחב המצב. בכל נושא כתוב כמה הוא חשוב ולמה. קוראים את המדריך, מתרגלים, ומסמנים.</p>
  <section class="focal"><h2>${!nx?'עברת על כל הקורס':n?'הנושא הבא':'מתחילים כאן'}</h2>${nx?`<h3>${esc(nx.name)}</h3><p class="mute">${wk(nx)}. ${often(nx)}.</p>`:'<p>עכשיו כדאי לפתור סימולציה מלאה, ולחזור על מה שלא יצא.</p>'}<div class="track thin" role="img" aria-label="${n} מתוך ${T.length} נושאים"><i style="width:${n/T.length*100}%"></i></div><p class="mute">${n} מתוך ${T.length} נושאים</p>${nx?`<a class="btn main" href="#/guide/${nx.id}">${n?'להמשיך':'להתחיל'}</a>`:'<a class="btn main" href="#/exam">לסימולציה</a>'}</section>
  ${c.G.weeks.map(w=>{const l=T.filter(t=>t.week===w.w),W=inWeek(w.w),rest=W.filter(q=>!l.some(t=>q.topics.includes(t.id))),th=c.G.theorems.filter(x=>x.week===w.w),all=l.length&&l.every(done),hi=l.filter(t=>t.frequency==='high').length;
    return `<details class="week" data-w="${w.w}" ${openW.get(w.w)??nx?.week===w.w?'open':''}><summary><span class="no ${all?'on':''}">${all?'✓':w.w}</span><span><b>${esc(w.name)}</b><small>${unit(w.w)}${w.w===now?', השבוע':''}${hi?`. ${hi===1?'נושא אחד':`${hi===2?'שני':hi} נושאים`} בחשיבות גבוהה`:''}</small></span></summary>
     <div><p class="mute">${esc(w.src)}</p><h4>הנושאים והשאלות</h4><ol class="topics">${l.map(t=>row(t,W)).join('')}</ol>${rest.length?list(rest,`עוד ${many(rest.length)} ביחידה, על נושאים קודמים`):''}${W.length?`<button class="btn main" data-week="${w.w}">לתרגל את היחידה (${many(W.length)})</button>`:''}${th.length?`<h4>${th.length>1?`${th.length} משפטים`:'המשפט'} של היחידה</h4>${th.map(thmHTML).join('')}`:''}</div></details>`}).join('')}
  <p class="mute">${esc(c.topics.weeks_note)}</p>`;
}
export const sheetHTML=c=>`<div class="sheet">${c.sheet.map(({h,rows,w,p})=>`<section class="panel"><h2>${h}</h2><p class="src ${p?'on':''}">${p?`בדף הנוסחאות של הבחינה, עמ׳ ${p}`:'לא בדף של הבחינה, צריך לזכור'}</p><table>${rows.map(([a,b])=>`<tr><td style="width:26%">${rich(a)}</td><td style="max-width:0" class="box">${rich(b)}</td></tr>`).join('')}</table>${w?`<div class="note box">${rich(w)}</div>`:''}</section>`).join('')}</div>`;
const thmHTML=x=>{const g=x.cases.find(a=>a.ok),b=x.cases.find(a=>!a.ok);return `<details class="thm"><summary><span>${rich(x.name)}</span><small>${wk(x)}</small></summary><p class="box">${rich(x.say)}</p><h4>מה חייבים לבדוק</h4><ul class="box">${x.cond.map(a=>`<li>${rich(a)}</li>`).join('')}</ul><h4>מה מקבלים</h4><p class="box">${rich(x.then)}</p>
  ${x.split?`<h4>לפי המקרה: ${rich(x.split.h)}</h4><dl class="split2">${x.split.r.map(a=>`<div><dt class="box">${rich(a.w)}</dt><dd class="box">${rich(a.r)}</dd></div>`).join('')}</dl>`:''}
  <h4>דוגמה תקינה</h4><p class="box exm ok">${rich(g.t)} <span class="mute">${rich(g.w)}</span></p><h4>כאן זה לא עובד</h4><p class="box exm no">${rich(b.t)} <span class="mute">${rich(b.w)}</span></p>
  <h4>איך כותבים בפתרון</h4><p class="box cite">${rich(x.cite)}</p><h4>מה לא צריך</h4><ul class="box">${x.no.map(a=>`<li><b>${rich(a.t)}.</b> ${rich(a.w)}</li>`).join('')}</ul><p class="mute">מקור: ${esc(x.src)}. הניסוח כאן מקוצר.</p></details>`};
let tab='path';const WK=key('weeks'),openW=new Map();try{for(const [w,o] of JSON.parse(sessionStorage.getItem(WK))||[])openW.set(+w,!!o)}catch{}
/** Every tab has an address, so Back returns to it; #/sheet opens the tab that was open last. */
export function learn(c,to){
  if(to)tab=to;c.view.className='wide';
  const body={path:()=>pathHTML(c),
    clues:()=>`<p>הרמז בנוסח השאלה, ולידו הכלי שפותח אותה. לחיצה פותחת את המדריך.</p><div class="clues">${c.G.clues.map(([a,b,t])=>`<a href="#/guide/${t}"><span class="box">${rich(a)}</span><span class="box"><b>${rich(b)}</b><small>${wk(c.TD[t])}</small></span></a>`).join('')}</div>`,
    thms:()=>`<p>כל המשפטים לפי סדר הקורס: מה הם אומרים, מה בודקים ומה מקבלים בכל מקרה. <a href="#/drill">לתרגול המשפטים</a></p><details class="fold gloss"><summary><span>מילים וסימונים שחוזרים במשפטים</span></summary><dl class="split2">${c.G.gloss.map(x=>`<div><dt class="box">${rich(x.a)}</dt><dd class="box">${rich(x.b)}</dd></div>`).join('')}</dl></details>${c.G.weeks.map(w=>{const l=c.G.theorems.filter(x=>x.week===w.w);return l.length?`<section class="panel"><h2>${unit(w.w)}: ${esc(w.name)}</h2>${l.map(thmHTML).join('')}</section>`:''}).join('')}`,
    sheet:()=>`<p class="mute">לפי שני דפי הנוסחאות של הקורס. בכל לוח כתוב אם הוא מופיע בדף שמחלקים בבחינה, או שצריך לזכור אותו.</p>${sheetHTML(c)}`}[tab]();
  c.view.innerHTML=`<h1>לימוד</h1><div class="seg wideseg">${[['path','מסלול'],['thms','משפטים'],['clues','איזה כלי'],['sheet','נוסחאות']].map(([k,n])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${n}</button>`).join('')}</div>${body}`;
  c.view.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.tab)location.replace('#/'+(d.tab==='sheet'?'formulas':d.tab))
    else if(d.week||d.q){const w=+d.week||c.byId[d.q].week,ids=c.qs.filter(q=>q.week===w).map(q=>q.id),P=S.state().progress;c.start(d.q?[d.q,...ids.filter(i=>i!==d.q&&!P[i])]:[...ids].sort((x,y)=>!!P[x]-!!P[y]),unit(w))}};
  for(const t of c.view.querySelectorAll('details'))t.ontoggle=()=>{if(t.dataset.w){openW.set(+t.dataset.w,t.open);try{sessionStorage.setItem(WK,JSON.stringify([...openW]))}catch{}}fitMath(t)};
}

/** The three ways to practise share one switch. */
export const modes=k=>`<nav class="seg wideseg modes" aria-label="סוג התרגול">${[['practice','שאלות'],['drill','בזק'],['exam','סימולציה']].map(([h,n])=>`<a href="#/${h}" ${h===k?'aria-current="page"':''}>${n}</a>`).join('')}</nav>`;

/** The hints that were asked for, and a button for the next one. */
export const hintBox=(l,n)=>`<div class="hints">${l.slice(0,n).map((h,i)=>`<div class="hint box" tabindex="-1"><b>רמז${l.length>1?` ${i+1}`:''}</b><p>${rich(h)}</p></div>`).join('')}${n<l.length?`<button class="btn text" data-hint>${!n?l.length>1?`רמז (1 מתוך ${l.length})`:'רמז':'עוד רמז'}</button>`:''}</div>`;

/* ---------- quick drill ---------- */
// The round survives a reload: a phone may drop the page while another app is open.
const RK=key('round');let D=null;
const keepD=()=>{try{D?sessionStorage.setItem(RK,JSON.stringify(D,(k,v)=>v instanceof Set?[...v]:v)):sessionStorage.removeItem(RK)}catch{}};
try{D=JSON.parse(sessionStorage.getItem(RK));if(!Array.isArray(D?.l)||!Number.isInteger(D.i))D=null;else if(D.p)D.p=new Set(D.p)}catch{D=null}
export function drill(c){
  keepD();
  c.view.className='';
  if(!D){
    c.view.innerHTML=`<h1>תרגול</h1>${modes('drill')}<div class="kinds">${[['tool','איזה כלי פותח?','עשר שאלות מנושאי הליבה. רק בוחרים את הצעד הראשון, בלי לפתור. בערך חמש דקות.'],['trap','איפה המלכודת?','אותו רעיון, על הטעות הנפוצה בכל שאלה.'],['thm','משפטים ותנאים','אילו תנאים חייבים לבדוק, והאם השימוש במשפט תקין. עשר שאלות קצרות מתוך '+c.G.theorems.length+' המשפטים של הקורס.'],['cards','כרטיסיות נוסחאות','רואים צד אחד, אומרים בקול את השני, ומגלים. מה שלא ידעתם חוזר ראשון.']].map(([k,h,p])=>`<button data-d="${k}" ${c.qs.length||k==='thm'||k==='cards'?'':'disabled'}><b>${h}</b><span>${p}</span></button>`).join('')}</div>${c.qs.length?'':'<p class="mute">שני התרגולים הראשונים ייפתחו אחרי טעינת השאלות.</p>'}`;
  }else if(D.k==='cards'){
    const x=D.l[D.i];if(!x)return end(c);
    c.view.innerHTML=`${bar()}<section class="panel fr flash"><p class="mute">${rich(x.h)}</p><div class="big box">${rich(x.a)}</div>${D.open?`<div class="back box">${rich(x.b)}</div><div class="row"><button class="btn main" data-kn="1">ידעתי</button><button class="btn" data-kn="0">עוד לא</button></div>`:'<button class="btn main" data-open>לגלות</button>'}</section>`;
  }else if(D.k==='thm'){
    const x=D.l[D.i];if(!x)return end(c);c.view.innerHTML=bar()+thmItem(c,x);for(const t of c.view.querySelectorAll('details'))t.ontoggle=()=>fitMath(t);
  }else{
    const q=c.byId[D.l[D.i]];if(!q)return end(c);const o=D.k==='tool'?q.first_step:q.trap;
    c.view.innerHTML=`${bar()}<section class="panel ${c.side(q.exam_archetype)}"><h2>${rich(q.title)}</h2><p class="mute">${esc(q.source.label)}</p><div class="box">${bodyOf(q)}${q.mc?`<div class="mute gap">${q.mc.options.map((t,i)=>`<div class="box">(${i+1}) ${rich(t)}</div>`).join('')}</div>`:''}</div></section>${q.hints&&D.a==null?hintBox(q.hints.slice(0,1),D.hint||0):''}
    <section class="stage live"><p class="mute">${D.k==='tool'?'הכלי הפותח':'המלכודת'}</p><h2>${rich(o.question)}</h2>${o.options.map((t,i)=>`<button class="opt ${D.a==null?'':i===o.answer?'ok':i===D.a?'no':''}" data-o="${i}" ${D.a==null?'':'disabled'}><span class="k">${HEB[i]}</span><span>${rich(t)}</span></button>${D.a!=null&&i===D.a&&i!==o.answer&&o.why?`<div class="why no box"><b>למה לא:</b> ${rich(o.why[i])}</div>`:''}`).join('')}
    ${D.a==null?'':`<div class="say box ${D.a===o.answer?'ok':'bad'}">${D.a===o.answer?`<b>נכון.</b> ${rich(o.explanation)}`:`<b>התשובה: ${HEB[o.answer]}.</b> ${rich(o.options[o.answer])}<div class="gap">${rich(o.explanation)}</div>`}</div><div class="row"><button class="btn main" data-next>הבאה</button><button class="btn text" data-full>לפתור את כל השאלה</button></div>`}</section>`;
  }
  c.view.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.d){const P=S.state();
      if(d.d==='thm')D={k:'thm',i:0,ok:0,l:thmPick(c,P.cards)};
      else if(d.d==='cards'){const l=c.sheet.flatMap(({h,rows},i)=>rows.map(([a,b],j)=>({id:`c${i}-${j}`,h,a,b})));D={k:'cards',i:0,ok:0,l:shuffle(l).sort((x,y)=>(P.cards[x.id]?.box??.5)-(P.cards[y.id]?.box??.5)).slice(0,12)}}
      else{const k=d.d==='tool'?'first':'trap',h=shuffle(c.qs.filter(q=>q.exam_frequency==='high')).sort((x,y)=>(P.steps[x.id]?.[k]??.5)-(P.steps[y.id]?.[k]??.5));D={k:d.d,i:0,ok:0,l:h.slice(0,10).map(q=>q.id)}}}
    else if(d.c!=null){D.p=new Set(D.p);D.p.has(+d.c)?D.p.delete(+d.c):D.p.add(+d.c)}
    else if('done' in d||d.u!=null){const x=D.l[D.i];D.u=d.u!=null?d.u==='1':null;D.fin=1;D.good=x.j<0?x.o.every((a,i)=>a.ok===!!D.p?.has(i)):x.t.cases[x.j].ok===D.u;D.ok+=D.good;S.card(x.id,D.good)}
    else if('why' in d)return c.pane('אינטואיציה',D.k==='thm'?thmIdea(c,D.l[D.i].t):ideaHTML(c,c.byId[D.l[D.i]]));
    else if('hint' in d)D.hint=1;
    else if('open' in d)D.open=1;
    else if(d.kn){S.card(D.l[D.i].id,+d.kn);D.ok+=+d.kn;D.open=0;D.i++}
    else if(d.o){D.a=+d.o;const q=c.byId[D.l[D.i]],k=D.k==='tool'?'first':'trap',ok=D.a===(k==='first'?q.first_step:q.trap).answer;D.ok+=ok;S.recordStep(q.id,k,ok);if(!ok)S.logError(q.id,k)}
    else if('next' in d){D.a=null;D.p=null;D.fin=0;D.hint=0;D.i++}
    else if('full' in d){const id=D.l[D.i];c.seed(id,D.k==='tool'?'first':'trap',D.a);location.hash='#/q/'+id;return}
    else if('stop' in d)D=null;else return;
    const y=scrollY;drill(c);fitMath(c.view);scrollTo(0,d.o||'hint' in d||d.c!=null||d.u!=null||'done' in d?y:0);c.due();if(d.o||d.u!=null||'done' in d)for(const s of ['[data-next]','.say'])c.view.querySelector(s)?.scrollIntoView({block:'nearest'});
    if(!e.detail)(c.view.querySelector(d.c!=null?`[data-c="${d.c}"]`:'[data-next],[data-kn],[data-open],.opt:not([disabled]),[data-u]:not([disabled]),[data-d]')||c.view).focus({preventScroll:true})};
}
// For a theorem only the idea in plain words: its conditions are what is being asked.
const thmIdea=(c,t)=>`<p class="lead box">${rich(t.say)}</p><h3>${esc(c.TD[t.topics[0]].name)}</h3><p class="box">${rich(c.G.guides[t.topics[0]].idea)}</p>`;
/** Weak cards first; an important topic pulls its theorem forward. At most four of ten ask for the conditions. */
function thmPick(c,B){
  const all=c.G.theorems.flatMap(t=>[-1,...t.cases.keys()].map(j=>({t,j,id:`t:${t.id}:${j}`,s:(B[`t:${t.id}:${j}`]?.box??.5)*12+({0:-100}[B[`t:${t.id}:${j}`]?.box]??(B[`t:${t.id}:${j}`]?100:0))-Math.random()*(4+({high:8,medium:4}[c.TD[t.topics[0]].frequency]||0))}))).sort((a,b)=>a.s-b.s),l=[],n={};
  let q=0;for(const x of all){if(l.length===10)break;if((n[x.t.id]||0)>=2||x.j<0&&q>=4)continue;n[x.t.id]=(n[x.t.id]||0)+1;if(x.j<0){q++;x.o=shuffle([...x.t.cond.map(t=>({t,ok:true})),...x.t.no.map(a=>({t:a.t,w:a.w,ok:false}))])}l.push(x)}
  return shuffle(l);
}
function thmItem(c,x){
  const t=x.t,f=D.fin,side=c.side(c.TD[t.topics[0]].archetype),nx=`<div class="row"><button class="btn main" data-next>הבאה</button></div>`;
  if(x.j<0)return `<section class="panel ${side}"><h2>${rich(t.name)}</h2><p class="mute">${wk(t)}. המסקנה:</p><div class="box">${rich(t.then)}</div></section>${f?'':hintBox([t.say],D.hint||0)}<section class="stage live"><h2>מה חייבים לבדוק כדי לקבל אותה?</h2><p class="mute">מסמנים את כל התנאים הדרושים, ורק אותם.</p>${x.o.map((a,i)=>{const p=!!D.p?.has(i);return `<button class="opt ck ${f?a.ok?'ok':p?'no':'':p?'pick1':''}" data-c="${i}" aria-pressed="${p}" ${f?'disabled':''}><span class="k">${p?'✓':''}</span><span>${rich(a.t)}</span></button>${f&&a.ok&&!p?'<div class="why no"><b>חסר.</b> זה תנאי שחייבים לבדוק.</div>':f&&!a.ok?`<div class="why ${p?'no':'na'} box"><b>לא נדרש.</b> ${rich(a.w)}</div>`:''}`}).join('')}
    ${f?`<div class="say box ${D.good?'ok':'bad'}"><b>${D.good?'בדיוק.':'לא מדויק.'}</b> כך כותבים בפתרון: ${rich(t.cite)}</div>${nx}`:`<button class="btn main" data-done ${D.p?.size?'':'disabled'}>בדיקה</button>`}</section>`;
  const k=t.cases[x.j];
  return `<section class="panel ${side}"><p class="mute">${rich(t.name)}, ${wk(t)}</p><div class="box case">${rich(k.t)}</div></section>${f?'':hintBox(['התנאים שצריך לבדוק: '+t.cond.join('; ')+'.'],D.hint||0)}<section class="stage live"><h2>השימוש במשפט תקין?</h2><div class="grade two">${[[1,'תקין'],[0,'לא תקין']].map(([v,l])=>`<button class="btn ${f?(k.ok===!!v?'right':D.u===!!v?'wrong':''):''}" data-u="${v}" ${f?'disabled':''}>${l}</button>`).join('')}</div>${f?`<div class="say box ${D.good?'ok':'bad'}"><b>${D.good?'נכון.':k.ok?'השימוש דווקא תקין.':'השימוש לא תקין.'}</b> ${rich(k.w)}</div>${thmHTML(t)}${nx}`:''}</section>`;
}
const bar=()=>`<div class="row sp"><span class="mute">${D.i+1} מתוך ${D.l.length}</span><span>${D.k==='cards'?'':'<button class="btn text" data-why>אינטואיציה</button>'}<button class="btn text" data-stop>סיום</button></span></div><div class="track thin"><i style="width:${D.i/D.l.length*100}%"></i></div>`;
function end(c){const {ok,l}=D;D=null;keepD();c.view.innerHTML=`<h1>${ok} מתוך ${l.length}</h1><section class="panel"><p>${ok===l.length?'הכול נכון.':'מה שלא יצא נשמר, ויחזור בסבב הבא.'}</p><div class="row"><a class="btn main" href="#/drill" data-again>עוד סבב</a><a class="btn" href="#/">לדף הבית</a></div></section>`;c.view.onclick=e=>{if(e.target.closest('[data-again]')){e.preventDefault();drill(c);scrollTo(0,0)}}}

/* ---------- simulation: questions of the course put together, with a clock ---------- */
const XK=key('exam');let X=null,C=null;const readX=()=>{try{X=JSON.parse(localStorage.getItem(XK));if(!X?.id||!Array.isArray(X.qs)||!X.pt)X=null}catch{X=null}};readX();
globalThis.addEventListener?.('storage',e=>{if(e.key===XK||e.key===null){readX();const m=location.hash.match(/^#\/exam(?:\/(.+))?$/);if(m&&C){const y=scrollY;exam(C,m[1]);fitMath(C.view);scrollTo(0,y)}}});
/** A page that must not be reloaded for an update: a drill round or an open simulation. */
export const busy=()=>!!D||!!X&&!X.done&&/^#\/exam\//.test(location.hash);
/** The simulation whose clock is running. */
export const running=c=>X&&!X.done&&X.qs.every(q=>c.byId[q])?{id:X.id,label:c.topics.exams.find(e=>e.id===X.id)?.label||'סימולציה אקראית',left:Math.round((X.start+X.min*6e4-Date.now())/6e4)}:null;
export const reset=()=>{D=X=null;keepX();keepD()};
const keepX=()=>{try{X?localStorage.setItem(XK,JSON.stringify(X)):localStorage.removeItem(XK)}catch{}};
let tick;export const stopTick=()=>clearInterval(tick);
export const BASE=[90,120,180],EXTRA=[0,25,50],minutes=(base,extra)=>Math.round(base*(1+extra/100));
/** A random simulation: one question from every part of the course, up to the chosen unit. The points add up to 100. */
export function mix(c,week=COURSE.weeks,rnd=Math.random){
  const l=[];for(const a of c.topics.archetypes){const p=c.qs.filter(q=>q.exam_archetype===a.id&&q.week<=week&&q.exam_frequency!=='low'&&!q.short&&q.source.type!=='exam');if(p.length)l.push(p[Math.floor(rnd()*p.length)].id)}
  return {qs:l,pts:share(l.length)};
}
export const share=n=>Array.from({length:n},(_,i)=>Math.floor(100/n)+(i<100%n?1:0));
const NOTE='זה לא מבחן אמיתי: השאלות נאספו מחומרי הקורס, והניקוד הוא חלוקה שווה. אורך המבחן לבחירתכם.';
/** An exam as it was given: its own length, points and question numbers. The question for the reservists is left out. */
const LONG=180,real=(c,s)=>`מבחן אמיתי, בניקוד המקורי. משך המבחן שלוש שעות.${s.gift?' במבחן ניתנה נקודה אחת לכולם, והיא נוספת כאן לציון.':''}${c.qs.some(q=>q.bonus&&q.id.startsWith(`X${s.id}-`))?' השאלה שיועדה למשרתי מילואים לא נכללת כאן, והיא נמצאת בתרגול.':''}`;
const count=s=>s.names?new Set(s.names.map(x=>x[0])).size:s.qs.length;
/** What is scored one by one: whole questions, or the parts of a question that the exam graded apart. */
const split=s=>!!s?.names&&count(s)<s.qs.length;
/** After a redraw the keyboard goes on from the same place. */
const onto=(v,s)=>{const e=v.querySelector(s);if(e){if(!e.matches('button'))e.tabIndex=-1;e.focus({preventScroll:true})}};
/** A real exam gives points by part, so the score also moves one point at a time. */
const nudge=(r,v,p)=>`<div class="grade step">${[[-1,'נקודה פחות'],[1,'נקודה יותר']].map(([k,t])=>`<button class="btn" data-r="${r}" data-st="${k}" data-p="${Math.min(p,Math.max(0,(v||0)+k))}">${t}</button>`).join(`<b>${v==null?'':v}</b>`)}</div>`;
export function exam(c,id){
  C=c;
  const {view}=c,sim=c.topics.exams.find(e=>e.id===id)||(id==='R'?{id:'R',label:'סימולציה אקראית',about:'שאלה אחת מכל חלק של הקורס.'}:null);
  if(!sim)return examList(c);
  if(X?.id!==id||X.qs.some(q=>!c.byId[q])){
    const now=thisWeek(c)||COURSE.weeks,set=S.state().settings,B=BASE.includes(set.base)?set.base:120,E=EXTRA.includes(set.extra)?set.extra:0;let wkTo=now;
    const seg=(k,l,v)=>`<div class="seg mins" id="${k}">${l.map(([m,t])=>`<button data-k="${k}" data-m="${m}" aria-pressed="${m===v}"><b>${t}</b></button>`).join('')}</div>`;
    view.innerHTML=`<h1>${esc(sim.label)}</h1><section class="panel tm"><p>${esc(sim.about)}${sim.qs?` <b>${count(sim)} שאלות${split(sim)?`, ${sim.qs.length} חלקים`:''}, 100 נקודות.</b>`:''} בלי רמזים. לחצן „אינטואיציה” מראה את הנושא ואת הרעיון, ובסוף רואים בכמה שאלות נעזרתם בו. פותרים על דף, ובסוף מקבלים פתרון מלא לכל שאלה ונותנים לעצמכם ניקוד.</p>
    ${X?'<p class="note">יש סימולציה אחרת פתוחה. התחלה כאן תסגור אותה.</p>':''}${sim.qs?'':`<h3>עד איזו יחידה?</h3>${seg('to',[[now,now<COURSE.weeks?`מה שנלמד (${now})`:'כל הקורס'],...(now<COURSE.weeks?[[COURSE.weeks,'כל הקורס']]:[])],now)}`}
    ${sim.real?'':`<h3>זמן בסיס</h3>${seg('base',BASE.map(m=>[m,`${m} דק׳`]),B)}`}<h3>תוספת זמן</h3>${seg('extra',EXTRA.map(m=>[m,m?`${m}%`:'בלי']),E)}<p class="mute" id="sum"></p><p class="note">${sim.real?real(c,sim):NOTE}</p><div class="row"><button class="btn main" data-begin>להתחיל</button><a class="btn text" href="#/exam">לכל הסימולציות</a></div></section>`;
    const val=k=>k==='base'&&sim.real?LONG:+view.querySelector(`#${k} [aria-pressed=true]`).dataset.m,sum=()=>view.querySelector('#sum').textContent=`סך הכול ${minutes(val('base'),val('extra'))} דקות.`;sum();
    view.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
      if(d.m){for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x===b);if(d.k==='to')wkTo=+d.m;else S.setSetting(d.k,+d.m);sum()}
      else if('begin' in d){const m=sim.qs?{qs:sim.qs,pts:sim.pts}:mix(c,wkTo);X={id,...m,start:Date.now(),min:minutes(val('base'),val('extra')),pt:{},done:false};keepX();exam(c,id);fitMath(view);scrollTo(0,0);if(!e.detail)onto(view,'h2')}};return}
  const gift=sim.gift||0,l=X.qs.map((q,i)=>[String(i+1),c.byId[q],X.pts[i]]),got=l.reduce((a,[r])=>a+(X.pt[r]||0),gift),left=l.filter(([r])=>X.pt[r]==null).length;
  view.innerHTML=`<div class="clock" id="clock"><b>${esc(sim.label)}</b><span id="tm" dir="ltr"></span></div>${X.done?`<section class="panel ${left?'':'tm'}"><h1>${left?'עכשיו נותנים ניקוד':`${got} מתוך 100`}</h1>${gift?'<p class="mute">כולל נקודה שניתנה לכולם.</p>':''}<p>${left?`${left===1?`${split(sim)?'נשאר חלק אחד':'נשארה שאלה אחת'}`:`נשארו ${left} ${split(sim)?'חלקים':'שאלות'}`} בלי ניקוד. עד כאן ${got===1?'נקודה אחת':`${got} נקודות`}. פתחו את הפתרון, השוו לדף שלכם ובחרו כמה קיבלתם.`:'הניקוד נשמר. שאלות שלא קיבלו ניקוד מלא נכנסו לבנק הטעויות.'}</p>${X.look?`<p class="mute">${(n=>n===1?'נעזרתם באינטואיציה בשאלה אחת.':`נעזרתם באינטואיציה ב־${n} שאלות.`)(Object.keys(X.look).length)}</p>`:''}</section>`:''}
  ${l.map(([r,q,p])=>`<section class="panel ${c.side(q.exam_archetype)}"><div class="bar"><h2>שאלה ${sim.names?.[r-1]||r}</h2><b>${p} נקודות</b></div><div class="box">${bodyOf(q)}</div><button class="btn text" data-why="${r}">אינטואיציה</button>
   ${X.done?`<p class="mute">${esc(q.source.label)}</p><details class="sol" ${X.op===r?'open':''} data-op="${r}"><summary>הפתרון המלא</summary>${solution(q)}</details><h3>כמה נקודות?</h3><div class="grade five">${[0,.25,.5,.75,1].map(k=>{const v=Math.round(p*k*2)/2;return `<button class="btn ${X.pt[r]===v?'main':''}" data-r="${r}" data-p="${v}">${v}</button>`}).join('')}</div>${sim.real?nudge(r,X.pt[r],p):''}`:''}</section>`).join('')}
  <div class="go">${X.done?left?`<button class="btn main" data-goto>${split(sim)?'לחלק הבא':'לשאלה הבאה'} בלי ניקוד</button><button class="btn text" data-close>סגירה בלי שמירה</button>`:'<button class="btn main" data-close>סיום</button>':'<button class="btn main" data-end>סיימתי, לפתרונות</button><button class="btn" data-quit>ביטול</button>'}</div>`;
  const clock=()=>{const e=document.querySelector('#tm');if(!e||!X)return stopTick();const s=X.done?0:X.start+X.min*6e4-Date.now(),a=Math.abs(s)/1e3|0;e.textContent=X.done?'':`${s<0?'+':''}${a/3600|0}:${String((a/60|0)%60).padStart(2,'0')}:${String(a%60).padStart(2,'0')}`;e.className=s<0?'late':''};
  stopTick();clock();if(!X.done)tick=setInterval(clock,1000);
  view.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;let top=false;
    if(!X)return exam(c,id);
    if('goto' in d){const r=l.find(([r])=>X.pt[r]==null)[0],s=view.querySelector(`[data-r="${r}"]`).closest('section');s.tabIndex=-1;s.focus({preventScroll:true});return s.scrollIntoView({block:'start'})}
    if(d.why){if(!X.done){(X.look??={})[d.why]=1;keepX()}return c.pane('אינטואיציה',ideaHTML(c,l.find(x=>x[0]===d.why)[1]))}
    if(d.p!=null){X.pt[d.r]=+d.p;X.op=null;if(l.every(([r])=>X.pt[r]!=null)){const s=l.reduce((a,[r])=>a+X.pt[r],gift);
      // Changing a score later corrects this attempt; it is not a new one.
      if(!X.log){X.log={};X.best=S.state().exams[id]?.best||0;X.had=l.map(x=>x[1].id).filter(i=>S.state().errors[i]?.status==='open');S.saveExam(id,s,100)}else S.saveExam(id,s,100,X.best);
      for(const [r,q,p] of l){const k=X.pt[r]/p,g=k===1?'good':k>=.5?'partial':'bad',was=X.log[r];if(g===was)continue;X.log[r]=g;if(g==='good'){if(was&&!X.had.includes(q.id))S.closeError(q.id)}else if(!was||was==='good')S.logError(q.id,'solve');S.grade(q.id,g);(X.rec??={})[r]=S.recordStep(q.id,'solve',k===1,X.rec[r])||X.rec[r]}c.due()}}
    else if(('end' in d||'quit' in d||('close' in d&&left))&&!d.sure){d.sure=1;b.textContent='close' in d?'למחוק את הניקוד? לחצו שוב':'לחיצה נוספת לאישור';return}
    else if('end' in d){X.done=true;top=true}
    else{X=null;keepX();location.hash='#/exam';return}
    // The row of scores stays under the finger, also when the solution above it closes.
    const row=()=>view.querySelector(`[data-r="${d.r}"]`).getBoundingClientRect().top,was=d.p!=null&&row();
    keepX();const y=scrollY;exam(c,id);fitMath(view);scrollTo(0,top?0:y);if(d.p!=null)scrollBy(0,row()-was);if(!e.detail)onto(view,d.p!=null?`[data-r="${d.r}"][data-${d.st?'st':'p'}="${d.st||d.p}"]`:'h1')};
  for(const t of view.querySelectorAll('details'))t.ontoggle=()=>{fitMath(t);if(t.open&&t.dataset.op)X.op=t.dataset.op};
}
/** What the exams looked like, and the kinds of questions that came back in them. */
const again=c=>`<details class="others"><summary>מה חוזר במבחנים</summary><p class="box">${rich(c.topics.form)}</p>${c.topics.patterns.map(k=>`<section class="box"><h3>${rich(k.name)}</h3><p class="mute">ב־${k.n} מתוך ${c.topics.sittings} מבחנים. <a href="#/q/${k.ex}">שאלה לדוגמה</a></p><p><b>המלכודת:</b> ${rich(k.trap)}</p></section>`).join('')}</details>`;
function examList(c){
  const E=S.state().exams;
  c.view.innerHTML=`<h1>תרגול</h1>${modes('exam')}${[['מבחנים אמיתיים',`${c.topics.sittings} המבחנים של 2024 עד 2026, מהחדש לישן, עם שלוש שעות וניקוד מקורי.`,c.topics.exams.filter(e=>e.real)],['סימולציות מחומרי הקורס',NOTE,[{id:'R',label:'סימולציה אקראית',about:'שאלה אחת מכל חלק של הקורס, אחרת בכל פעם.'},...c.topics.exams.filter(e=>!e.real)]]].map(([h,p,l])=>`<h2>${h}</h2><p class="mute">${p}</p>${l[0]?.real?again(c):''}<div class="exams">${l.map(e=>{const r=E[e.id];return `<a class="panel ${X?.id===e.id?'fr':'tm'}" href="#/exam/${e.id}"><h3>${esc(e.label)}</h3><span class="mute">${e.real?`${count(e)} שאלות`:esc(e.about)}</span>${X?.id===e.id?'<b>פתוחה, להמשיך</b>':r?`<b>${r.score} מתוך 100</b>${r.n>1?`<span class="mute"> הטוב ביותר: ${r.best}</span>`:''}`:''}</a>`}).join('')}</div>`).join('')}`;c.view.className='wide';c.view.onclick=null;
}
/** The idea behind a question: what happens here, the topic, and the theorems it leans on. */
export function ideaHTML(c,q){
  const T=q.topics.map(t=>c.TD[t]),th=c.G.theorems.filter(x=>x.topics.some(t=>q.topics.includes(t)));
  return `<p class="lead box">${rich(q.idea)}</p>${T.map(t=>`<h3>${esc(t.name)}</h3><p class="box">${rich(c.G.guides[t.id].idea)}</p><p><a class="btn text" href="#/guide/${t.id}">למדריך המלא</a></p>`).join('')}${th.length?`<h3>${th.length>1?'המשפטים והכללים שעומדים מאחורי זה':'המשפט שעומד מאחורי זה'}</h3>${th.map(thmHTML).join('')}`:''}`;
}
/** Steps with their elaboration, the figure and the final answer. */
export const steps=(q,n=99,det=true)=>q.solution.slice(0,n).map((s,i)=>`<li class="box"><div>${para(s)}</div>${det&&q.detail?.[i]?`<div class="det"><b>איך ולמה</b>${para(q.detail[i])}</div>`:''}</li>`).join('');
/** How many steps can be revealed one by one: titled steps of the full solution, or the short path of an American question. */
export const total=q=>q.full&&!q.mc?q.full.reduce((a,x)=>a+x.s.length,0):q.solution.length;
// The complete solution, part by part: the idea of the part, then short numbered steps, each with a title. n limits how many steps are shown.
const cut=s=>{const m=s.match(/^\*\*((?:\$[^$]*\$|[^*$])+)\*\*\s*([\s\S]*)$/);return [m?m[1].replace(/[.:]$/,''):'',(m?m[2]:s).replace(/^[,.:]\s*/,'')]};
const step=(s,i)=>{const [t,b]=cut(s);return `<li class="st box"><h4><span class="no">${i+1}</span><span>${rich(t)}</span></h4>${para(b)}</li>`};
/** The part that holds step n (counted from 0 over the whole solution). */
export const partOf=(q,n)=>{let s=0;const i=q.full.findIndex(x=>(s+=x.s.length)>n);return i<0?q.full.length-1:i};
/** The solution inside a question: one part at a time, and in it only the newest step open. A.all opens every step. */
export function guided(q,A){
  const F=q.full,all=A.all||!!q.mc,n=all?1e3:A.steps,now=all?0:partOf(q,n-1),pick=A.part??now;let at=0;
  const L=F.map((x,i)=>{const a=at;at+=x.s.length;return {x,i,a,k:Math.max(0,Math.min(x.s.length,n-a))}}),sel=L[pick]?.k?pick:now;
  return `<div class="guided">${F.length>1?`<div class="seg wideseg ptabs">${L.map(({x,i,k})=>`<button data-part="${i}" aria-pressed="${i===sel}" ${k?'':'disabled'}>${(x.h||'').length>2?x.h:`סעיף ${x.h||i+1}`}</button>`).join('')}</div>`:''}
  ${L.map(({x,i,a,k})=>`<section class="part" ${i===sel?'':'hidden'}><p class="mute">${[all||k===x.s.length?`${x.s.length===1?'צעד אחד':`${x.s.length} צעדים`}`:`צעד ${k} מתוך ${x.s.length}${F.length>1?' בסעיף':''}`,x.p?`${x.p} נקודות`:''].filter(Boolean).join(', ')}</p>${k&&x.plan?`<details class="plan box" ${all||k===1?'open':''}><summary>הרעיון</summary>${para(x.plan)}</details>`:''}<ol class="sts">${x.s.slice(0,k).map((s,j)=>{const [t,b]=cut(s),o=all||a+j===n-1||i!==now&&j===k-1;return `<li class="st box"><details ${o?'open':''}><summary><h4><span class="no">${j+1}</span><span>${rich(t)}</span></h4></summary><div>${para(b)}</div></details></li>`}).join('')}</ol></section>`).join('')}</div>`;
}
export const full=(q,n=1e3)=>q.full.map(x=>{const k=Math.min(n,x.s.length);n-=k;return k>0?`<section class="part">${x.h||x.p?`<h3>${x.h?`סעיף ${x.h} `:''}${x.p?`<span class="mute">${x.p} נקודות</span>`:''}</h3>`:''}${x.plan?`<div class="plan box"><b>הרעיון</b>${para(x.plan)}</div>`:''}<ol class="sts">${x.s.slice(0,k).map(step).join('')}</ol></section>`:''}).join('');
export const why=q=>q.solution.length?`<details class="others"><summary>תקציר לחזרה, עם הערה לכל שלב</summary><ol class="path">${steps(q)}</ol></details>`:'';
export const solution=q=>`${q.full?full(q):`<ol class="path">${steps(q)}</ol>`}${fig(q.fig)}${fig(q.fig2)}<div class="say box"><b>תשובה סופית</b>${para(q.answer.replace(/\$;\s+/g,"$$\n"))}</div>${q.note?`<div class="note box"><b>שימו לב:</b> ${rich(q.note)}</div>`:''}${q.full?why(q):''}`;
