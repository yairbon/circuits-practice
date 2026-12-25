// The solving methods, step by step on the drawing itself. The circuits come from the encrypted pack; everything shown about them is worked out by net.js.
import {circ,xy} from './circ.js';
import {Net,nodal,mesh,nt} from './net.js';
import {esc,rich,fitMath} from './math.js';
import {Plot} from './plot.js';
export const METHODS=[
 {id:'nodal',name:'מתחי צמתים',desc:'מוצאים צמתים על המעגל ובונים KCL, זרם אחרי זרם. כולל צומת־על ומקור תלוי.',topics:['nodal'],ico:'<path stroke="var(--mute)" d="M14 14h68M14 50h68M48 14v36M14 14v36M82 14v36"/><circle cx="48" cy="14" r="7" fill="var(--time)" stroke="none"/><circle cx="82" cy="14" r="7" fill="var(--freq)" stroke="none"/><path stroke="var(--act)" d="M40 56h16M44 61h8"/>'},
 {id:'mesh',name:'זרמי חוגים',desc:'מסמנים חוגים, הולכים לאורכם ואוספים מתחים. כולל חוג־על ומקור זרם.',topics:['mesh'],ico:'<path stroke="var(--mute)" d="M8 10h80v44H8zM48 10v44"/><path stroke="var(--time)" d="M20 34a9 9 0 1 1 5 7m0 0 6-1m-6 1 1-6"/><path stroke="var(--freq)" d="M60 34a9 9 0 1 1 5 7m0 0 6-1m-6 1 1-6"/>'},
 {id:'superpos',name:'סופרפוזיציה',desc:'מקור אחד בכל פעם, השאר מאופסים, ואז סכום עם הסימנים.',topics:['superpos'],ico:'<path stroke="var(--time)" d="M10 16h40m0 0-7-5m7 5-7 5"/><path stroke="var(--freq)" d="M86 32H62m0 0 7-5m-7 5 7 5"/><path stroke="var(--act)" d="M10 52h18m0 0-7-5m7 5-7 5"/><path stroke="var(--mute)" d="M6 42h84"/>'},
 {id:'thevenin',name:'תבנין ונורטון',desc:'נתק, קצר ומקורות מאופסים. ואז מזיזים את העומס ורואים שהשקול מתנהג אותו דבר.',topics:['thevenin','maxpower'],ico:'<path stroke="var(--mute)" d="M6 14h24v36H6zM66 14h18v36H66zM66 24h0"/><circle cx="66" cy="32" r="6" stroke="var(--time)" fill="var(--soft-t)"/><path stroke="var(--act)" d="M38 28h14M38 36h14"/>'},
 {id:'source',name:'המרת מקורות',desc:'מתח בטור לזרם במקביל ובחזרה, עד שנשאר מקור אחד ונגד אחד.',topics:['thevenin'],ico:'<circle cx="18" cy="32" r="10" stroke="var(--time)"/><path stroke="var(--time)" d="M18 27v10M13 32h10"/><path stroke="var(--act)" d="M38 27h20m0 0-5-4M58 37H38m0 0 5 4"/><circle cx="78" cy="32" r="10" stroke="var(--freq)"/><path stroke="var(--freq)" d="M78 38V26m0 0-4 4m4-4 4 4"/>'},
 {id:'reduce',name:'צמצום נגדים',desc:'טור, מקביל, ומשולש לכוכב. מקישים על מה שאפשר לאחד עכשיו.',topics:['req'],ico:'<path stroke="var(--mute)" d="M6 32h16M74 32h16M22 16v32M74 16v32M22 16h8M66 16h8M22 48h8M66 48h8"/><path stroke="var(--time)" d="M30 16l4-6 6 12 6-12 6 12 6-12 5 6"/><path stroke="var(--freq)" d="M30 48l4-6 6 12 6-12 6 12 6-12 5 6"/>'}
];
const {abs,hypot,atan2,PI,max}=Math;
const fmt=v=>{const a=+abs(v).toPrecision(12);return a<5e-7?'0':(v<0?'−':'')+String(+a.toPrecision(4))};
const N=(v,u='')=>`<b dir="ltr" class="nv">${typeof v==='number'?fmt(v):v}${u?' '+u:''}</b>`;
let names=new Map();
/** A formula in which every node or mesh keeps its colour. */
function m(s){
  const c=[...names].sort((a,b)=>b[0].length-a[0].length).reduce((t,[n,k])=>t.split(n).join(`\\htmlClass{k${k}}{\u0001${k}}`),s),back=c.replace(/\u0001(\d)/g,(_,k)=>[...names].find(e=>e[1]===+k)[0]);
  return `<span class="m" dir="ltr">${window.katex.renderToString(back,{trust:true,strict:'ignore',throwOnError:false,output:'htmlAndMathml'})}</span>`;
}
/** Symbol = value, read from left to right. */
const is=(s,v,u)=>`<span class="is" dir="ltr">${m(s)} = ${N(v,u)}</span>`;
/* ---------- drawing over the circuit ---------- */
const P=p=>xy(p).map(v=>v.toFixed(1)).join(' ');
const line=(a,b,c,x='')=>`<path class="${c}" d="M${P(a)}L${P(b)}"${x}/>`;
const mid=e=>[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2];
/** The part of an element that holds its symbol. */
const body=e=>{const [mx,my]=mid(e),L=hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),h=Math.min(.5,L/2),u=[(e.b[0]-e.a[0])/L*h,(e.b[1]-e.a[1])/L*h];return [[mx-u[0],my-u[1]],[mx+u[0],my+u[1]]]};
const halo=(e,c='hl')=>line(...body(e),c);
const glow=(net,n,k)=>`<g class="gl k${k}">${net.wires.filter(([a])=>net.at(a)===n).map(([a,b])=>line(a,b,'')).join('')}${net.points(n).map(p=>`<path d="M${P(p)}h0"/>`).join('')}</g>`;
/** One closed line around two nodes and the source between them. */
const bubble=(net,q)=>{const d=q.els.map(i=>net.els.find(e=>e.i===i)).map(e=>[e.a,e.b]).concat(q.nodes.flatMap(n=>net.wires.filter(([a])=>net.at(a)===n))).map(([a,b])=>`M${P(a)}L${P(b)}`).join('');return `<path class="bub" d="${d}"/><path class="bub in" d="${d}"/>`};
/** An arrow head at a point, along a direction of the circuit. */
const head=(p,d,c,s=1)=>{const [x,y]=xy(p),t=atan2(-d[1],d[0])*180/PI;return `<path class="hd ${c}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${t.toFixed(1)}) scale(${s})" d="M-7 -8L8 0L-7 8Z"/>`};
const mark=(p,t,c)=>{const [x,y]=xy(p),w=max(30,t.replace(/[_{}]/g,'').length*11+12);return `<g class="mk ${c}"><rect x="${x-w/2}" y="${y-15}" width="${w}" height="30" rx="15"/><text x="${x}" y="${y+6}" text-anchor="middle">${esc(t).replace(/_\{?(\w)\}?/g,(_,a)=>`<tspan dy="4" font-size="13">${a}</tspan><tspan dy="-4">\u200b</tspan>`)}</text></g>`};
const poly=(L,c)=>`<path class="${c}" d="M${L.map(P).join('L')}Z"/>`;
const hitE=(e,label,tab)=>`<g class="hit" data-e="${e.i}" ${tab?`tabindex="0" role="button" aria-label="${esc(label)}"`:''}>${line(e.a,e.b,'')}</g>`;
const plain=t=>t.replace(/[_{}]/g,'');
/** Moving charge: dots on every line, faster where the current is larger. */
const dots=(fl,top)=>fl.filter(f=>abs(f.i)>top*.004).map(f=>{const [a,b]=f.i>0?[f.a,f.b]:[f.b,f.a];return `<path class="mv" data-s="${(8+52*abs(f.i)/top).toFixed(1)}" d="M${P(a)}L${P(b)}"/>`}).join('');
let raf=0;
function run(root){
  cancelAnimationFrame(raf);const L=[...root.querySelectorAll('.mv')].map(e=>[e,+e.dataset.s]);if(!L.length)return;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const t0=performance.now(),go=t=>{if(!root.isConnected)return;for(const [e,s] of L)e.style.strokeDashoffset=-((t-t0)/1000*s%18);raf=requestAnimationFrame(go)};raf=requestAnimationFrame(go);
}
const topOf=(net,fl)=>max(1e-9,...fl.map(f=>abs(f.i)));
/** Direction of the current in every element, for still pictures and for reduced motion. */
const arrows=(net,sol,skip=new Set())=>{const T=max(1e-9,...net.els.map(e=>abs(sol.I(e))));return net.els.filter(e=>!skip.has(e.i)&&abs(sol.I(e))>T*.004).map(e=>{const s=Math.sign(sol.I(e)),L=hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]),d=[(e.b[0]-e.a[0])/L*s,(e.b[1]-e.a[1])/L*s],q=s>0?e.b:e.a,g=Math.min(.16,(L/2-.3)/2);return head([q[0]-d[0]*g,q[1]-d[1]*g],d,'cur',.72)}).join('')};
const moving=(net,sol,skip)=>{const fl=net.flow(sol);return dots(fl,topOf(net,fl))+arrows(net,sol,skip)};
/* ---------- the player ---------- */
const mem={};
/** ctx: items (the walk-throughs of this method), q (question by id), at (question id from the address), saved (place before a reload), keep(circuit, step) after every move. */
export function openMethod(id,root,ctx){
  const items=ctx.items,at=items.findIndex(w=>w.q===ctx.at),S=mem[id]??={w:items[ctx.saved?.w]?ctx.saved.w:0,i:ctx.saved?.i||0};if(at>=0&&at!==S.w){S.w=at;S.i=0;S.st=null}
  root.innerHTML=`<label class="pick"><span>המעגל</span><select id="w">${items.map((w,i)=>`<option value="${i}"${i===S.w?' selected':''}>${esc(w.name||ctx.q(w.q).title)}</option>`).join('')}</select></label>
  <div class="lab mth"><div class="pic"><div id="pic"></div><p id="cap" class="mute"></p></div><div class="txt"><div class="mbar" id="bar" aria-hidden="true"></div><div id="txt" aria-live="polite"></div><div class="row mgo"><button class="btn main" id="nx"></button><button class="btn" id="bk">חזרה</button><button class="btn text" id="all">הצגת הכול</button></div></div></div><p class="row" id="also"></p>`;
  const $=s=>root.querySelector(s);let steps,cur;
  const load=()=>{const w=items[S.w],q=ctx.q(w.q),src=q.circ+(w.add?'; '+w.add:'');names=new Map();S.st??={};
    steps=({nodal:nodalSteps,mesh:meshSteps,superpos:superSteps,thevenin:thevSteps,source:frameSteps,reduce:frameSteps})[id](w,src,S.st,{redo:()=>{steps=null;load()},draw,kilo:/kΩ/.test(src)});S.i=Math.min(S.i,steps.length-1);
    $('#also').innerHTML=`<a class="btn text" href="#/q/${w.q}">השאלה המלאה (${esc(q.source.label)})</a>${w.also?`<a class="btn text" href="#/labs/${w.also[0]}/${w.also[1]}">${w.also[2]}</a>`:''}`;draw()};
  function draw(msg=''){
    cur=steps[S.i];ctx.keep(items[S.w].q,{w:S.w,i:S.i});const D=S.st[S.i]??={n:0},v=cur(D);D.v=v;const left=v.todo?v.todo-D.n:0;
    $('#pic').innerHTML=v.pic;$('#cap').innerHTML=v.cap||'';$('#cap').hidden=!v.cap;$('#txt').innerHTML=`<h2>${v.h}</h2>${v.t}${msg}`;
    $('#bar').innerHTML=steps.map((_,i)=>`<i class="${i<S.i?'on':i===S.i?'now':''}"></i>`).join('');
    const end=S.i===steps.length-1&&left<=0;$('#nx').textContent=left>0?v.ask||'גלו לי אחד':end?S.w<items.length-1?'למעגל הבא':'התחלה מחדש':'לצעד הבא';
    $('#all').hidden=!(left>1);$('#bk').disabled=!S.i;v.after?.(root);run(root);fitMath(root);
  }
  const give=D=>{D.v.give?D.v.give():D.n++};
  // The second tap of a double tap must not leave a step that the first one has just completed.
  let filled=0;
  $('#nx').onclick=e=>{const D=S.st[S.i],v=D.v;if(e.timeStamp-filled<300)return;if(v.todo&&D.n<v.todo){give(D);if(D.n>=v.todo)filled=e.timeStamp}else if(S.i<steps.length-1){S.i++;draw();up();return}else{const w=S.w<items.length-1?S.w+1:0;S.i=0;S.st=null;if(S.w===w){load();return}S.w=w;$('#w').value=w;load();up();return}draw()};
  // A new step starts where the drawing and the text are both in view.
  const up=()=>{const r=root.getBoundingClientRect();if(r.top<0)root.scrollIntoView({block:'start'})};
  $('#bk').onclick=()=>{if(S.i){S.i--;draw();up()}};
  $('#all').onclick=()=>{const D=S.st[S.i];let k=60;while(D.v.todo&&D.n<D.v.todo&&k--){give(D);D.v=cur(D)}draw();$('#nx').focus({preventScroll:true})};
  $('#w').onchange=e=>{S.w=+e.target.value;S.i=0;S.st=null;load()};
  // On a small drawing a finger rarely lands exactly on a line, so the nearest target within reach is taken.
  const near=e=>{const g=$('#pic svg'),M=g.getScreenCTM().inverse(),x=M.a*e.clientX+M.e,y=M.d*e.clientY+M.f;let best=null,r=24*M.a;
    for(const p of g.querySelectorAll('g.hit path')){const [a,b,c=a,d=b]=p.getAttribute('d').replace('h0','').match(/-?[\d.]+/g).map(Number),l=(c-a)**2+(d-b)**2,t=l?max(0,Math.min(1,((x-a)*(c-a)+(y-b)*(d-b))/l)):0,q=hypot(x-a-t*(c-a),y-b-t*(d-b));if(q<r){r=q;best=p.parentNode}}return best};
  root.onclick=e=>{const pic=e.target.closest('#pic svg'),h=pic&&(e.clientX||e.clientY)&&near(e)||e.target.closest('.hit,[data-t],[data-c]'),D=S.st[S.i];
    if(!h){if(pic&&D.v.miss){draw(bad(D.v.miss));say()}return}
    const [k,v]=Object.entries(h.dataset)[0],held=h.contains(document.activeElement);D.v.tap?.(h.dataset);draw();say();if(held)root.querySelector(`[data-${k}="${v}"]`)?.focus({preventScroll:true})};
  const say=()=>[...root.querySelectorAll('#txt .say:not(.box)')].at(-1)?.scrollIntoView({block:'nearest'});
  root.onkeydown=e=>{const h=e.target.closest?.('.hit');if(h&&(e.key==='Enter'||e.key===' ')){e.preventDefault();h.dispatchEvent(new MouseEvent('click',{bubbles:true}))}};
  root.oninput=e=>{if(e.target.dataset.v){S.st[S.i].v.slide(e.target.dataset.v,+e.target.value);live()}};
  /** While a slider moves, only the picture and the numbers are redrawn, so the slider keeps the finger. */
  const live=()=>{const D=S.st[S.i],v=D.v=cur(D);$('#pic').innerHTML=v.pic;for(const x of root.querySelectorAll('[data-live]'))x.innerHTML=v.live[x.dataset.live];v.after?.(root);run(root)};
  load();return draw;
}
export const stopMethod=()=>cancelAnimationFrame(raf);
/* ---------- shared pieces ---------- */
const bad=t=>`<p class="say bad">${t}</p>`,good=t=>`<p class="say ok">${t}</p>`;
/** Terms of an equation. Those still hidden show a question mark; a tap on one opens it. */
const eqLine=(T,open,last)=>`<div class="eq" dir="ltr">${T.map((t,i)=>{const s=t.s<0?'−':i?'+':'';return open.has(i)?`<button class="term${i===last?' on':''}" data-t="${i}">${s?`<i>${s}</i>`:''}${m(t.tex)}</button>`:`<button class="term hid" data-t="${i}" aria-label="איבר שעוד לא נחשף">?</button>`}).join('')}<span class="z">= 0</span></div>`;
const eqTex=q=>q.T?q.T.map((t,i)=>(t.s<0?'-':i?'+':'')+t.tex).join('')+'=0':`${q.lhs}=${q.rhs}`;
const unit=(e,kilo)=>e.k==='R'?kilo?'kΩ':'Ω':e.k==='V'?'V':kilo?'mA':'A';
/** Values can be changed on any element that has a number of its own. */
function playground(net,src,D,o){
  const val=D.val??={},sol=net.solve({val}),A=o.kilo?'mA':'A',W=o.kilo?'mW':'W',can=net.els.filter(e=>'RVI'.includes(e.k));D.e??=can.find(e=>e.k!=='R')?.i??can[0].i;const e=net.els.find(x=>x.i===D.e);
  const lab={};for(const x of net.els)if(x.i in val)lab[x.i]=/^[A-Za-z]/.test(x.t)?x.t.split('=')[0]+'='+fmt(val[x.i]):fmt(val[x.i])+unit(x,o.kilo);
  const has='RVI'.includes(e.k),v0=e.val,v=val[e.i]??v0,b=abs(v0),step=b/20,lo=e.k==='R'?step:-2*b,hi=e.k==='R'?3*b:2*b,name=/^[A-Za-z]/.test(e.t)?`<span dir="ltr">${plain(e.t.split('=')[0])}</span>`:`<span>${{R:'ההתנגדות',V:'מתח המקור',I:'זרם המקור'}[e.k]}</span>`,V=!sol?0:sol.V(e),I=!sol?0:sol.I(e),p=V*I,all=!sol?0:net.els.reduce((s,x)=>s+sol.V(x)*sol.I(x),0);
  const role=abs(p)<1e-9?'לא צורך ולא מספק':p>0?'צורך':'מספק';
  // the drawn arrow and the drawn + are the reference, so no reading depends on how the element was entered
  const read=e.k==='R'?`<span>מתח ${N(abs(V),'V')}</span><span>זרם ${N(abs(I),A)}, בכיוון החץ</span>`:'VE'.includes(e.k)?`<span>מתח ${N(V,'V')}</span><span>זרם שיוצא מה־+: ${N(-I,A)}</span>`:`<span>זרם ${N(I,A)}</span><span>מתח ${N(-V,'V')}, כשה־+ בצד שהחץ מצביע אליו</span>`;
  const live={o:fmt(v)+' '+unit(e,o.kilo),r:!sol?'בערך הזה אין למעגל פתרון יחיד. הזיזו מעט את הערך.':`${read}<span>הספק ${N(p,W)}, ${role}</span><span>סכום ההספקים במעגל ${N(abs(all)<1e-6?0:all,W)}</span>`};
  return {sol,val,live,pic:x=>circ(src,{tag:1,lab,hide:x.hide,under:(x.under||'')+halo(e),over:(sol?moving(net,sol):'')+(x.over||'')+net.els.map(y=>hitE(y,'בחירת הרכיב '+(plain(y.t)||nt(y.val)),true)).join('')}),
    html:`<p>הקישו על רכיב במעגל ושנו אותו. החיצים הכתומים מראים את כיוון הזרם, והנקודות זזות מהר יותר היכן שהוא גדול.</p>${has?`<label class="ctl">${name}<input type="range" data-v="${e.i}" min="${lo}" max="${hi}" step="${step}" value="${v}"><output data-live="o">${live.o}</output></label>`:`<p class="mute">זה מקור תלוי: הערך שלו נקבע לפי ${m(e.sym)}.</p>`}<p class="read" data-live="r">${live.r}</p>`,
    tap:k=>{if(k.e!=null)D.e=+k.e},slide:(i,x)=>{val[i]=abs(x)<step/2?0:x}};
}
/** The equations next to each other, and as a table when they are regular. */
function system(R,D,o){
  const main=R.eqs.filter(q=>q.T),vars=o.vars,reg=R.eqs.length===main.length&&main.length===vars.length,f=v=>fmt(abs(v)<1e-9?0:v);
  if(!reg)return {html:`<p>${R.names.length} נעלמים ו־${R.eqs.length} משוואות. מציבים את המשוואות הקצרות בתוך הארוכות, וכך נשארים פחות נעלמים.</p><div class="sys">${R.eqs.map(q=>`<div class="box">${m(eqTex(q))}</div>`).join('')}</div>`};
  const [r,c]=D.c||[0,0],cell=(i,j,v)=>`<button class="ce${r===i&&c===j?' on':''}" data-c="${i},${j}">${f(v)}</button>`;
  return {r,c,html:`<p>מסדרים לפי הנעלמים, ומתקבלת מטריצה. היא סימטרית, כי אין כאן מקור תלוי. הקישו על מספר כדי לראות מאיפה הוא בא.</p><div class="mat" dir="ltr" style="--n:${vars.length+3}">${main.map((q,i)=>vars.map((v,j)=>cell(i,j,q.x[v]||0)).join('')+`<span class="va">${m(vars[i])}</span><b>=</b>`+cell(i,vars.length,-(q.x[1]||0))).join('')}</div>`,tap:k=>{if(k.c)D.c=k.c.split(',').map(Number)}};
}
const solved=(R,vars,u)=>`<p class="read">${vars.map(v=>`<span>${is(v,R[v],u)}</span>`).join('')}</p>`;
const red=t=>t?`<p class="say box">${rich(t)}</p>`:'';
const count=net=>{const a=nodal(net,[]).groups.length,b=mesh(net,[]).groups.length;return `<p class="mute">להשוואה, במעגל הזה: משוואות KCL בשיטת הצמתים ${a}, משוואות KVL בשיטת החוגים ${b}. אילוצי המקורות לא נספרים כאן.</p>`};
/* ---------- node voltages ---------- */
function nodalSteps(w,src,st,o){
  const net=new Net(src),g=net.ground,ref=st.ref??g,R=nodal(net,w.nodes,ref),sym=n=>R.nm.get(n),col=new Map(R.keep.map(n=>[n,n===ref?0:n===g?5:1+w.nodes.findIndex(x=>net.at([x[1],x[2]])===n)]));names=new Map([...R.nm].map(([n,s])=>[s,col.get(n)]));
  const tint=(L=R.keep)=>R.eqs.filter(q=>q.kind==='super'&&(L===R.keep?0:L.includes(q.nodes[0])&&L.includes(q.nodes[1]))).map(q=>bubble(net,q)).join('')+L.map(n=>glow(net,n,col.get(n))).join(''),hitN=()=>net.nodes.map(n=>`<g class="hit nd" data-n="${n}">${net.wires.filter(([a])=>net.at(a)===n).map(([a,b])=>line(a,b,'')).join('')}${net.points(n).map(p=>`<path d="M${P(p)}h0"/>`).join('')}</g>`).join('');
  const moved=ref!==g?(()=>{const p=net.points(g).sort((a,b)=>a[1]-b[1]||a[0]-b[0])[0];return mark([p[0]+.35,p[1]-.05],'v_0','k5')})():'',refmark=()=>{const p=net.points(ref);const q=p.sort((a,b)=>a[1]-b[1]||abs(a[0]-3)-abs(b[0]-3))[0];return ref===g&&/K /.test(src)?'':mark(q,'0V','k0')};
  const pic=(under,over='',x={})=>circ(src,{tag:1,pad:16,under,over:over+moved,...x}),vars=[...R.nm.values()].sort((a,b)=>[...names.keys()].indexOf(a)-[...names.keys()].indexOf(b)),el=i=>net.els.find(e=>e.i===i);
  const S=[];
  S.push(D=>{const F=D.f??=[],all=R.keep;D.n=F.length;return {h:'מוצאים את הצמתים',miss:'כאן יש רכיב או מקום ריק. צומת הוא חוט או נקודה שבהם נפגשים כמה ענפים.',todo:all.length,pic:pic(tint(F),hitN()),
    t:`<p>צומת הוא כל הקטע של חוטים שנמצא באותו מתח, ונפגשים בו לפחות שלושה ענפים. הקישו על הצמתים במעגל.</p><p class="read"><span>נמצאו ${N(`${F.length} / ${all.length}`)}</span></p>${D.msg||''}${F.length===all.length?good('אלה כל הצמתים. כל צבע הוא מתח אחד, גם אם החוט ארוך ומתפצל.'):''}`,
    give:()=>{const n=all.find(x=>!F.includes(x));if(n)F.push(n);D.msg=''},tap:k=>{if(!k.n)return;if(all.includes(k.n)){if(!F.includes(k.n))F.push(k.n);D.msg=''}else D.msg=bad('כאן נפגשים רק שני רכיבים, ואותו זרם עובר בשניהם. זו נקודה פנימית של ענף, ולא צריך בשבילה משוואה.')}}});
  S.push(D=>({h:'בוחרים צומת ייחוס',pic:pic(tint(),refmark()+hitN()),t:`<p>מתח הייחוס הוא ${N(0,'V')}, וכל שאר המתחים נמדדים ביחס אליו. ${ref===g?'נוח לבחור צומת עם הרבה ענפים, כמו זה שמסומן כאן.':'בחרתם ייחוס אחר. המשוואות ייראו אחרת, אבל הזרמים במעגל יהיו אותם זרמים.'}</p><p>הנעלמים: ${vars.map(m).join(', ')}.</p><p class="mute">אפשר להקיש על צומת אחר ולכתוב את המשוואות ביחס אליו.</p>`,tap:k=>{if(k.n&&R.keep.includes(k.n)&&k.n!==ref){const i=st[1],f=st[0];for(const x in st)delete st[x];st[0]=f;st[1]=i;st.ref=k.n;o.redo()}}}));
  const rel=R.eqs.filter(q=>q.kind==='known'||q.kind==='super'),sup=rel.filter(q=>q.kind==='super');
  if(rel.length)S.push(D=>{const L=rel.slice(0,D.n+1),q=rel[D.n]||rel.at(-1);return {h:sup.length?rel.length>sup.length?'מתח ידוע וצומת־על':'צומת־על':'מתח שכבר ידוע',todo:rel.length-1,ask:'למקור הבא',pic:pic(tint(q.nodes.filter(n=>q.kind==='super'||n!==ref))+q.els.map(i=>halo(el(i),'hl wide')).join(''),refmark()),
    t:L.map((x,i)=>`<div class="say box"><p>${L.findIndex(y=>y.kind===x.kind)<i?'גם כאן, אותו עיקרון:':x.kind==='known'?'מקור מתח מחובר ישר לייחוס, ולכן המתח של הצומת נתון ולא צריך בשבילו KCL. הסימן לפי הקוטביות: חיובי אם ה־+ פונה אל הצומת.':'מקור מתח בין שני צמתים. הזרם שלו לא ידוע, ולכן מקיפים את שני הצמתים בבועה אחת, צומת־על, וכותבים לה KCL אחד. המקור נותן את ההפרש: המתח בצד ה־+ פחות המתח בצד ה־−.'}</p>${m(eqTex(x))}</div>`).join('')}});
  for(const q of R.eqs.filter(q=>q.kind==='kcl')){const G=q.nodes;S.push(D=>{const open=new Set(D.o??=[]),last=D.l,t=q.T[last];D.n=open.size;const [dx,dy,tip]=t?(e=>{const at=net.find(e.a.map(v=>v.toFixed(3)).join(','))===t.node,[a,b]=at?[e.a,e.b]:[e.b,e.a],L=hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/L,(b[1]-a[1])/L,a]})(el(t.first)):[];
    const why=!t?'':t.kind==='r'?`${t.to?`הזרם אל ${m(t.to)}: הפרש המתחים חלקי ההתנגדות.`:'הזרם אל הייחוס: המתח חלקי ההתנגדות.'}${t.emf?' ומקור המתח שבענף: הולכים מהצומת החוצה. אם נכנסים אליו ב־+ מחסרים אותו, ואם נכנסים ב־− מוסיפים.':''}`:`${t.kind==='out'?'המקור מוציא זרם מהצומת, ולכן הסימן פלוס.':'המקור מכניס זרם לצומת, ולכן הסימן מינוס.'}${t.dep?' זה מקור תלוי, והערך שלו כתוב בעזרת הגודל ששולט בו.':''}${t.R?' הנגד שבטור איתו לא משנה את הזרם, ולכן הוא לא מופיע.':''}`;
    const inn=t?.kind==='in';return {h:`KCL ${G.length>1?'על צומת־העל':'בצומת'} ${G.map(n=>m(sym(n))).join(' ו־')}`,miss:`כאן אין ענף שמחובר ${G.length>1?'לבועה':'לצומת הזה'}.`,todo:q.T.length,ask:'האיבר הבא',pic:pic(tint(G)+(t?t.els.map(i=>halo(el(i))).join(''):''),(t?head([tip[0]+dx*.2,tip[1]+dy*.2],inn?[-dx,-dy]:[dx,dy],'k'+col.get(t.node),1.25):'')+q.T.flatMap((x,i)=>x.els.map(j=>`<g class="hit" data-t="${i}">${line(el(j).a,el(j).b,'')}</g>`)).join('')),
      t:`<p>מסכמים את כל הזרמים <b>שיוצאים</b> ${G.length>1?'מהבועה':'מהצומת'}. הקישו על ענף שמחובר ${G.length>1?'אליה':'אליו'}, או עברו איבר אחר איבר.${o.kilo?' וולט חלקי kΩ נותן mA.':''}</p>${eqLine(q.T,open,last)}${t?`<p class="say">${why}</p>`:''}${open.size===q.T.length?good('כל הענפים נספרו, והסכום הוא אפס.'):''}`,
      give:()=>{const i=q.T.findIndex((_,i)=>!open.has(i));if(i>=0){D.o.push(i);D.l=i}},tap:k=>{if(k.t==null)return;const i=+k.t;if(!D.o.includes(i))D.o.push(i);D.l=i}}})}
  const ctl=R.eqs.filter(q=>q.kind==='ctl');
  if(ctl.length)S.push(D=>({h:'המקור התלוי',pic:pic(tint()+ctl.flatMap(q=>q.els).map(i=>halo(el(i))).join('')+net.els.filter(e=>'EG'.includes(e.k)).map(e=>halo(e,'hl two')).join(''),refmark()),t:`<p>מבטאים את הגודל ששולט במקור בעזרת מתחי הצמתים. זרם נמדד בכיוון החץ שלו, ומתח מה־+ אל ה־−.</p>${ctl.map(q=>`<div class="box">${m(eqTex(q))}</div>`).join('')}<p class="row"><span class="lg" style="--c:var(--act)">היכן נמדד הגודל ששולט</span><span class="lg" style="--c:var(--freq)">המקור התלוי</span></p>`}));
  S.push(D=>{const y=system(R,D,{vars}),n=y.html.includes('class="mat"'),un=vars.map(v=>[...R.nm].find(e=>e[1]===v)[0]);let hl='',say='';if(n){const {r,c}=y,on=R.branches.filter(b=>c<un.length&&(r===c?b.a===un[r]||b.b===un[r]:[b.a,b.b].includes(un[r])&&[b.a,b.b].includes(un[c]))&&!b.src);
      hl=(c<un.length?on.flatMap(b=>b.L).filter(l=>l.e.k==='R'):R.branches.filter(b=>[b.a,b.b].includes(un[r])).flatMap(b=>b.L).filter(l=>l.e.k!=='R')).map(l=>halo(l.e)).join('');
      say=c>=un.length?`הזרם שהמקורות מכניסים לצומת ${m(vars[r])}.`:r===c?`סכום המוליכויות של כל הענפים שנוגעים ב־${m(vars[r])}: ${m(on.map(b=>`\\tfrac{1}{${nt(b.R)}}`).join('+'))}.`:on.length?`מינוס המוליכות שבין ${m(vars[r])} ל־${m(vars[c])}.`:'אין ענף ישיר בין שני הצמתים.'}
    return {h:'המערכת',pic:pic(tint()+hl,refmark()),t:y.html+(say?`<p class="say">${say}</p>`:'')+red(ref===g&&w.red)+`<p>הפתרון:</p>${solved(R.sol,vars,'V')}${count(net)}`,tap:y.tap}});
  S.push(D=>{const p=playground(net,src,D,o);p.live.v=!p.sol?'':vars.map(v=>{const n=[...R.nm].find(e=>e[1]===v)[0];return `<span>${is(v,p.sol.v.get(n)-p.sol.v.get(ref),'V')}</span>`}).join('');return {h:'משנים ורואים',pic:p.pic({under:tint(),over:moved}),t:`${p.html}<p class="read" data-live="v">${p.live.v}</p>`,live:p.live,tap:p.tap,slide:p.slide}});
  return S;
}
/* ---------- mesh currents ---------- */
function meshSteps(w,src,st,o){
  const net=new Net(src),R=mesh(net,w.loops),A=o.kilo?'mA':'A',vars=w.loops.map(l=>l[0]),k=f=>1+vars.indexOf(f.name);names=new Map(vars.map((v,i)=>[v,i+1]));
  const el=i=>net.els.find(e=>e.i===i),drawn=n=>new RegExp(`T [\\d.,-]+ ${n}(;|$)`).test(src),hide=new Set(net.parts.map((p,i)=>p.k==='T'&&vars.includes(p.t)?i:-1).filter(i=>i>=0));
  // the circulating arrow of a mesh, around its name
  const spin=f=>{const [x,y]=xy(f.mid),r=25;return `<g class="sp k${k(f)}"><path d="M${x-r*.87} ${y+r*.5}A${r} ${r} 0 1 1 ${x+r*.87} ${y+r*.5}"/><path class="hd" transform="translate(${x+r*.87} ${y+r*.5}) rotate(118)" d="M-6 -7L8 0L-6 7Z"/><text x="${x}" y="${y+6}" text-anchor="middle">${f.name.replace(/_(\w)/,'<tspan dy="4" font-size="13">$1</tspan>')}</text></g>`};
  const spins=(L=R.F)=>L.map(spin).join(''),fill=(L,c='wn')=>L.map(f=>poly(f.poly,`${c} k${k(f)}`)).join(''),pic=(under,over='',lab)=>circ(src,{tag:1,pad:16,hide,under,over,lab}),hitF=R.F.map(f=>`<path class="hit wn" data-f="${f.name}" d="M${f.poly.map(P).join('L')}Z"/>`).join('');
  const S=[],pt=q=>net.pts.get(q);
  S.push(D=>{const F=D.f??=[];D.n=F.length;const got=R.F.filter(f=>F.includes(f.name));return {h:'מוצאים את החוגים',todo:R.F.length,pic:pic(fill(got),spins(got)+hitF),t:`<p>חוג הוא חלון במעגל: לולאה סגורה שאין בתוכה ענף נוסף. הקישו על החלונות.</p><p class="read"><span>נמצאו ${N(`${F.length} / ${R.F.length}`)}</span></p>${F.length===R.F.length?good('לכל חוג נותנים זרם משלו, וכולם בכיוון השעון.'):''}`,give:()=>{const f=R.F.find(x=>!F.includes(x.name));if(f)F.push(f.name)},tap:q=>{if(q.f&&!F.includes(q.f))F.push(q.f)}}});
  const shared=net.els.filter(e=>R.side.get(e.i).every(Boolean));
  S.push(D=>{const seen=D.s??=[],e=D.e!=null?el(D.e):null,todo=Math.min(shared.length,3);D.n=seen.filter(i=>shared.some(x=>x.i===i)).length;const sd=e&&R.side.get(e.i),[p,q]=sd||[],F=e?[p,q].filter(Boolean):R.F,d=e&&p?1:-1,c=e&&mid(e),L=e&&hypot(e.b[0]-e.a[0],e.b[1]-e.a[1]);
    // both arrows sit beside the element, each on the side of its own mesh
    const ar=e?F.map(f=>{const s=f===p?1:-1,u=[(e.b[0]-e.a[0])/L*s,(e.b[1]-e.a[1])/L*s],n=[u[1],-u[0]];return head([c[0]+n[0]*.42,c[1]+n[1]*.42],u,'k'+k(f),1.3)}).join(''):'';
    return {h:'איזה זרם עובר בכל ענף?',todo,ask:'ענף משותף נוסף',pic:pic(fill(F)+(e?halo(e):''),spins()+ar+net.els.map(x=>hitE(x,'')).join(''),e&&{[e.i]:''}),t:`<p>ענף חיצוני שייך לחוג אחד, והזרם בו הוא זרם החוג. בענף משותף עוברים שני זרמי חוגים בכיוונים הפוכים, ולכן הזרם הוא <b>ההפרש</b>. הקישו על רכיבים ובדקו.</p>${e?`<p class="say">${p&&q?`ענף משותף. בכיוון של ${m(p.name)} הזרם הוא ${m(R.ctex(p,q))}.`:`ענף חיצוני. הזרם הוא ${m((p||q).name)} לבדו.`}</p>`:''}`,
      give:()=>{const x=shared.find(y=>!seen.includes(y.i));if(x){seen.push(x.i);D.e=x.i}},tap:z=>{if(z.e!=null){D.e=+z.e;if(!seen.includes(D.e))seen.push(D.e)}}}});
  const rel=R.eqs.filter(q=>q.kind==='known'||q.kind==='super');
  if(rel.length)S.push(D=>{const L=rel.slice(0,D.n+1),q=rel[D.n]||rel.at(-1);return {h:rel.some(x=>x.kind==='super')?'מקור זרם וחוג־על':'מקור זרם בענף חיצוני',todo:rel.length-1,ask:'למקור הבא',pic:pic(fill(q.F)+q.els.map(i=>halo(el(i),'hl wide')).join(''),spins()),t:L.map((x,i)=>`<div class="say box"><p>${L.findIndex(y=>y.kind===x.kind)<i?'גם כאן, אותו עיקרון:':x.kind==='known'?'מקור הזרם נמצא בענף חיצוני ולכן קובע לבדו את זרם החוג, '+(/^-/.test(x.rhs)!==/^-/.test(x.lhs)?'במינוס כי החץ שלו נגד כיוון השעון':'בפלוס כי החץ שלו בכיוון השעון')+'. המתח עליו לא ידוע, ולכן לא כותבים KVL לחוג הזה.':'מקור הזרם משותף לשני חוגים. המתח עליו לא ידוע, ולכן עוקפים אותו: כותבים KVL סביב החוגים שחולקים אותו יחד. המקור נותן את ההפרש: זרם החוג שבכיוון החץ פחות זרם החוג שנגדו.'}</p>${m(eqTex(x))}</div>`).join('')}});
  for(const q of R.eqs.filter(q=>q.kind==='kvl'))S.push(D=>{const open=new Set(D.o??=[]),last=D.l,t=q.T[last];D.n=open.size;const all=open.size===q.T.length,upto=t&&!all?q.walk.indexOf(t.h)+1:all?q.walk.length:0,way=q.walk.slice(0,upto).map(h=>line(pt(h.u),pt(h.v),'way')).join('');
    const h=t?.h,a=h&&pt(h.u),b=h&&pt(h.v),L=h&&hypot(b[0]-a[0],b[1]-a[1]),u=h&&[(b[0]-a[0])/L,(b[1]-a[1])/L],st0=pt(q.walk[0].u),between=net.els.filter(e=>R.side.get(e.i).every(f=>q.F.includes(f))),byp=between.filter(e=>'IG'.includes(e.k)),Rin=between.some(e=>e.k==='R');
    const why=!t?'':t.kind==='r'?t.to?`נגד משותף: הזרם בו הוא ${m(`${t.f}-${t.to}`)}, כי הולכים בכיוון של ${m(t.f)}.`:`נפילת המתח על הנגד, לפי הזרם ${m(t.f)} שהולכים איתו.`:`${t.kind==='out'?`נכנסים ב־${N('+')} ויוצאים ב־${N('−')}: המתח יורד, ולכן פלוס.`:`נכנסים ב־${N('−')} ויוצאים ב־${N('+')}: המתח עולה, ולכן מינוס.`}${t.dep?' זה מקור תלוי, והערך שלו כתוב בעזרת הגודל ששולט בו.':''}`;
    return {h:`KVL ${q.F.length>1?'על חוג־העל':'בחוג'} ${q.F.map(f=>m(f.name)).join(', ')}`,miss:'כאן אין רכיב שנמצא על המסלול.',todo:q.T.length,ask:'לרכיב הבא',pic:pic(fill(q.F)+way+(t?halo(el(t.first)):''),spins()+(h?head([b[0]-u[0]*.17,b[1]-u[1]*.17],u,'wy',1.2):head(st0,[0,0],'wy',.01))+q.T.map((x,i)=>`<g class="hit" data-t="${i}">${line(el(x.first).a,el(x.first).b,'')}</g>`).join('')),
      t:`<p>הולכים עם כיוון השעון ${q.F.length>1?'סביב החוגים יחד, '+(byp.length>1?'בלי לעבור במקורות הזרם שביניהם':'בלי לעבור במקור הזרם שביניהם')+',':'סביב החוג'} ומסכמים <b>ירידות</b> מתח.</p>${eqLine(q.T,open,last)}${t?`<p class="say">${why}</p>`:''}${all?good('חזרנו לנקודת ההתחלה, ולכן הסכום הוא אפס.')+(Rin?'<p class="say">הנגד שבטור עם מקור הזרם נמצא בענף שעוקפים, ולכן הוא לא מופיע. הוא משנה רק את המתח על המקור.</p>':''):''}`,
      give:()=>{const i=q.T.findIndex((_,i)=>!open.has(i));if(i>=0){D.o.push(i);D.l=i}},tap:z=>{if(z.t==null)return;const i=+z.t;if(!D.o.includes(i))D.o.push(i);D.l=i}}});
  const ctl=R.eqs.filter(q=>q.kind==='ctl');
  if(ctl.length)S.push(D=>({h:'המקור התלוי',pic:pic(ctl.flatMap(q=>q.els).map(i=>halo(el(i))).join('')+net.els.filter(e=>'EG'.includes(e.k)).map(e=>halo(e,'hl two')).join(''),spins()),t:`<p>מבטאים את הגודל ששולט במקור בעזרת זרמי החוגים: זרם חוג שהולך בכיוון החץ של הגודל השולט בפלוס, ונגדו במינוס.</p>${ctl.map(q=>`<div class="box">${m(eqTex(q))}</div>`).join('')}<p class="row"><span class="lg" style="--c:var(--act)">היכן נמדד הגודל ששולט</span><span class="lg" style="--c:var(--freq)">המקור התלוי</span></p>`}));
  S.push(D=>{const y=system(R,D,{vars}),n=y.html.includes('class="mat"');let hl='',say='',F=R.F;if(n){const {r,c}=y,f=R.F[r],g=R.F[c],on=net.els.filter(e=>{const s=R.side.get(e.i);return c<R.F.length?e.k==='R'&&s.includes(f)&&s.includes(g):e.k!=='R'&&s.includes(f)});hl=on.map(e=>halo(e)).join('');F=c<R.F.length?[...new Set([f,g])]:[f];
      say=c>=R.F.length?`סכום המקורות שמעלים מתח לאורך החוג של ${m(vars[r])}.`:r===c?`סכום כל ההתנגדויות בחוג של ${m(vars[r])}: ${m(on.map(e=>nt(e.val)).join('+'))}.`:on.length?`מינוס ההתנגדות המשותפת לשני החוגים: ${m(on.map(e=>nt(e.val)).join('+'))}.`:'אין נגד משותף לשני החוגים.'}
    return {h:'המערכת',pic:pic(fill(F)+hl,spins()),t:y.html+(say?`<p class="say">${say}</p>`:'')+red(w.red)+`<p>הפתרון:</p>${solved(R.sol,vars,A)}${count(net)}`,tap:y.tap}});
  S.push(D=>{const p=playground(net,src,D,o);
    // the current of a mesh is read on an element of its outer side, or built from its neighbours
    const X={},E=!p.sol?[]:net.els.map(e=>[R.cur(e),p.sol.I(e)]);for(let i=0;i<vars.length+1;i++)for(const [c,v] of E){const u=Object.keys(c).filter(z=>!(z in X));if(u.length===1)X[u[0]]=(v-Object.keys(c).filter(z=>z in X).reduce((s,z)=>s+c[z]*X[z],0))/c[u[0]]}
    p.live.v=!p.sol?'':vars.map(v=>`<span>${is(v,X[v],A)}</span>`).join('');return {h:'משנים ורואים',pic:p.pic({under:spins(),hide}),t:`${p.html}<p class="read" data-live="v">${p.live.v}</p>`,live:p.live,tap:p.tap,slide:p.slide}});
  return S;
}
/* ---------- superposition ---------- */
function superSteps(w,src,st,o){
  const net=new Net(src),ind=net.els.filter(e=>'VI'.includes(e.k)),dep=net.els.filter(e=>'EG'.includes(e.k)),[nm,of,sym]=w.out,out=net.by[nm],A=o.kilo?'mA':'A',u=of==='v'?'V':A,get=s=>of==='v'?s.V(out):s.I(out),only=L=>net.solve({off:new Set(ind.filter(e=>!L.includes(e.i)).map(e=>e.i))}),off=L=>new Set(ind.filter(e=>!L.includes(e.i)).map(e=>e.i)),part=ind.map(e=>get(only([e.i]))),tot=get(net.solve()),S=[],nmE=e=>N(plain(e.t)||fmt(e.val)),hide=new Set(net.parts.map((p,i)=>p.k==='T'&&/^i_\d$/.test(p.t)?i:-1)),pic=x=>circ(src,{tag:1,pad:12,hide,...x}),prime=i=>sym+"'".repeat(i+1);
  S.push(D=>{const F=D.f??=[];D.n=F.length;return {h:'מוצאים את המקורות הבלתי תלויים',todo:ind.length,pic:pic({under:F.map(i=>halo(net.els.find(e=>e.i===i))).join('')+halo(out,'hl two'),over:net.els.map(e=>hitE(e,'')).join('')}),t:`<p>מחפשים את ${m(sym)}, על הרכיב שמסומן בכתום. כל מקור בלתי תלוי יפעל פעם אחת לבד. הקישו על המקורות האלה.</p><p class="read"><span>נמצאו ${N(`${F.length} / ${ind.length}`)}</span></p>${D.msg||''}${F.length===ind.length?good(`${ind.length} מקורות, ולכן ${ind.length} חישובים קטנים.${dep.length?' המקור התלוי נשאר במעגל בכל אחד מהם.':''}`):''}`,
    give:()=>{const e=ind.find(x=>!F.includes(x.i));if(e)F.push(e.i);D.msg=''},tap:k=>{if(k.e==null)return;const e=net.els.find(x=>x.i==k.e);if(ind.includes(e)){if(!F.includes(e.i))F.push(e.i);D.msg=''}else D.msg=bad('EG'.includes(e.k)?'זה מקור תלוי. לא מאפסים אותו, והוא לא מקבל חישוב משלו.':'זה נגד. מחפשים מקורות.')}}});
  ind.forEach((e,i)=>S.push(D=>{const z=off([e.i]),sol=only([e.i]),V=ind.filter(x=>x!==e&&x.k==='V').length,I=ind.filter(x=>x!==e&&x.k==='I').length;
    return {h:`רק ${nmE(e)}`,todo:1,ask:'הצגת הזרמים והתרומה',pic:pic({off:z,under:halo(e)+halo(out,'hl two'),over:D.n?moving(net,sol,z):''}),cap:'בצבע: מה שנשאר ממקור מאופס.',
      t:`<p>${V?`${V>1?'מקורות המתח האחרים הופכים לקצר':'מקור המתח האחר הופך לקצר'}: אפס וולט הוא חוט.`:''} ${I?`${I>1?'מקורות הזרם האחרים הופכים לנתק':'מקור הזרם האחר הופך לנתק'}: אפס זרם הוא ענף פתוח.`:''}${dep.length?' המקור התלוי נשאר, עם הערך ששולט בו בחישוב הזה.':''}</p>${D.n?`<p class="say">${is(prime(i),part[i],u)}${part[i]<0?'. הסימן שלילי, כי התרומה הפוכה לכיוון שסומן.':'.'}</p>${red(w.work?.[i])}`:`<p>נחשו קודם: באיזה כיוון יזרום הזרם ברכיב הכתום, ומה יהיה הסימן של התרומה?</p>`}`}}));
  S.push(D=>{const on=D.on??=ind.map(e=>e.i),sol=only(on),big=max(...part.map(abs),abs(tot),1e-9),v=on.length?get(sol):0,bar=(x,c)=>`<span class="br"><i class="${c}" style="${x<0?`right:50%`:`left:50%`};width:${(abs(x)/big*50).toFixed(1)}%"></i></span>`;
    const R=out.k==='R'?out.val:0,pw=x=>of==='v'?x*x/R:x*x*R,W=o.kilo?'mW':'W';
    return {h:'מחברים את התרומות',pic:pic({off:off(on),under:halo(out,'hl two'),over:on.length?moving(net,sol,off(on)):''}),t:`<p>הדליקו וכבו מקורות. הסכום תמיד שווה למה שקורה במעגל עם המקורות הדולקים.</p><div class="sup">${ind.map((e,i)=>`<button class="chip" data-c="${e.i}" aria-pressed="${on.includes(e.i)}">${nmE(e)}</button>${bar(on.includes(e.i)?part[i]:0,'')}${N(on.includes(e.i)?part[i]:0,u)}`).join('')}<b>${m(sym)}</b>${bar(v,'s')}${N(v,u)}</div>
      ${R&&on.length===ind.length?`<p class="say bad">הספקים לא מחברים. סכום ההספקים של התרומות הוא ${N(part.reduce((s,x)=>s+pw(x),0),W)}, אבל ההספק האמיתי בנגד הוא ${N(pw(tot),W)}.</p>`:''}${w.note?`<p class="mute">${w.note}</p>`:''}`,tap:k=>{if(k.c!=null){const i=+k.c;D.on=on.includes(i)?on.filter(x=>x!==i):[...on,i]}}}});
  return S;
}
/* ---------- Thevenin and Norton ---------- */
function thevSteps(w,src,st,o){
  const net=new Net(src),L=net.by[w.load],A=o.kilo?'mA':'A',ind=net.els.filter(e=>'VI'.includes(e.k)),dep=net.els.some(e=>'EG'.includes(e.k)),z=new Set(ind.map(e=>e.i)),as=(k,val)=>({[L.i]:{k,val}}),oc=net.solve({as:as('I',0)}),sc=net.solve({as:as('V',0)}),tst=net.solve({off:z,as:as('I',-1)}),Voc=oc.V(L),Isc=sc.I(L),Rth=tst.V(L),dead=abs(Voc)<1e-9&&abs(Isc)<1e-9,lone=net.parts.map((p,i)=>p.k==='T'&&/^i_\d$/.test(p.t)?i:-1),hide=new Set([L.i,...lone]);
  const ends=[L.a,L.b].map((p,i)=>w.ab[i]?'':mark([p[0]+.32,p[1]+(i?-.3:.3)],'ab'[i],'k0')).join(''),port=ends+[L.a,L.b].map(p=>{const [x,y]=xy(p);return `<circle class="pt" cx="${x}" cy="${y}" r="7"/>`}).join(''),pic=x=>circ(src,{tag:1,pad:14,see:[[...mid(L),.75]],hide:new Set(lone),...x}),S=[],c0=mid(L),a=w.ab[0]||'a',b=w.ab[1]||'b';
  const tag=(t,c)=>mark(c0,t,c);
  S.push(()=>({h:'מפרידים את העומס מהמעגל',pic:pic({under:halo(L,'hl two'),over:port}),t:`<p>כל מה שמחוץ לעומס יוחלף במקור אחד ובנגד אחד. העומס מחובר בין שני ההדקים ${m(a)} ו־${m(b)}, והוא לא ירגיש בהבדל.</p>${dep?'<p>יש כאן מקור תלוי. הוא נשאר במעגל בכל השלבים, ולכן צמצום נגדים לבדו לא יספיק בשביל ההתנגדות.</p>':'<p>אין כאן מקור תלוי, ולכן את ההתנגדות אפשר למצוא מאיפוס המקורות וצמצום נגדים.</p>'}`}));
  S.push(D=>({h:'נתק: מתח תבנין',todo:1,ask:'הצגת המתח',pic:pic({hide,over:(D.n?moving(net,oc,hide):'')+port+tag(D.n?`${fmt(Voc)}V`:'?','k1')}),t:`<p>מוציאים את העומס. דרך ההדקים לא עובר זרם, והמתח ביניהם הוא ${m('V_{oc}=V_{th}')}.</p>${D.n?`<p class="say">${is('V_{oc}',Voc,'V')}${dead?'. אין מקור בלתי תלוי, ולכן שום דבר לא מתחיל לזרום.':', מ־'+m(a)+' אל '+m(b)+'.'}</p>${red(w.work[0])}`:'<p>נסו לחשב על דף, ואז חשפו.</p>'}`}));
  S.push(D=>({h:'קצר: זרם נורטון',todo:1,ask:'הצגת הזרם',pic:pic({hide,under:line(L.a,L.b,'short'),over:(D.n?moving(net,sc,new Set):'')+port+(D.n?tag(`${fmt(Isc)}${A}`,'k2'):'')}),t:`<p>מחברים חוט בין ההדקים. המתח ביניהם אפס, והזרם בחוט הוא ${m('I_{sc}=I_N')}.</p>${D.n?`<p class="say">${is('I_{sc}',Isc,A)}${dead?'. גם כאן אפס, ולכן החלוקה ביניהם לא מוגדרת.':', מ־'+m(a)+' אל '+m(b)+'.'}</p>${red(w.work[1])}`:'<p>נסו לחשב על דף, ואז חשפו.</p>'}`}));
  S.push(D=>{const Ru=o.kilo?'kΩ':'Ω';return dead?{h:'מקור בוחן',todo:1,ask:'הצגת המתח',pic:pic({hide,over:(D.n?moving(net,tst,new Set):'')+port+tag(`1${A}`,'k2')}),t:`<p>אין מקור בלתי תלוי, ולכן מזרימים מבחוץ זרם של ${N(1,A)} לתוך ${m(a)} ומודדים את המתח.</p>${D.n?`<p class="say">המתח הוא ${N(Rth,'V')}, ולכן ${is('R_{th}',Rth,Ru)}.</p>${red(w.work[2])}`:''}`}
    :{h:'ההתנגדות השקולה',todo:1,ask:'הצגת ההתנגדות',pic:pic({hide,off:dep?new Set:z,over:port+tag(D.n?`${fmt(Rth)}${Ru}`:'R','k3')}),cap:dep?'':'בצבע: מה שנשאר ממקור מאופס.',t:`${dep?`<p>כשיש מקור תלוי, נוח לחשב מתוך שני הגדלים שכבר יש:</p>${m('R_{th}=\\frac{V_{oc}}{I_{sc}}')}`:'<p>מאפסים את המקורות: מקור מתח הופך לחוט, ומקור זרם לנתק. מצמצמים את הנגדים שנשארו, כפי שרואים אותם מההדקים.</p>'}${D.n?`<p class="say"><span class="is" dir="ltr">${m('R_{th}')} = ${dep?`${N(fmt(Voc)+' / '+fmt(Isc))} = `:''}${N(Rth,Ru)}</span>${dep?'.':`. בדיקה: ${N(fmt(Voc)+' / '+fmt(Isc))} נותן אותו ערך.`}</p>${dep?'<p class="mute">דרך נוספת, שתמיד נכונה: מאפסים רק את המקורות הבלתי תלויים, משאירים את המקור התלוי ומחברים מקור בוחן בין ההדקים.</p>':red(w.work[2])}`:''}`}});
  S.push(D=>{const Ru=o.kilo?'kΩ':'Ω',W=o.kilo?'mW':'W',step=(()=>{for(let n=8;n<200;n++){const s=abs(Rth)/n,q=L.val/s;if(abs(q-Math.round(q))<1e-6)return s}return abs(Rth)/10})(),r=D.r??L.val,sol=net.solve({val:{[L.i]:r}}),V=sol.V(L),I=sol.I(L),p=V*I,nor=!!D.nor,sym=/^[A-Za-z]/.test(L.t)?L.t.split('=')[0]:'R_L',e=`${dead?`R 0,2.6 0,0 ${fmt(Rth)}${Ru}~L =${Rth} @r; W 0,2.6 3.6,2.6`:nor?`I 0,0 0,2.6 ${fmt(Isc)}${A}~L =${Isc} @i; W 0,2.6 1.6,2.6; R 1.6,2.6 1.6,0 ${fmt(Rth)}${Ru}~L =${Rth} @r; W 1.6,2.6 3.6,2.6; N 1.6,2.6; N 1.6,0`:`V 0,2.6 0,0 ${fmt(Voc)}V~L =${Voc} @v; R 0,2.6 3.6,2.6 ${fmt(Rth)}${Ru} =${Rth} @r`}; R 3.6,2.6 3.6,0 ${sym} =${r} @L; W 0,0 3.6,0`,n2=new Net(e),s2=n2.solve(),lab={[L.i]:(/^[A-Za-z]/.test(L.t)?L.t.split('=')[0]+'=':'')+fmt(r)+Ru};
    const live={o:`${fmt(r)} ${Ru}`,r:`<span>המתח על העומס ${N(V,'V')}</span><span>הזרם בעומס ${N(I,A)}</span><span>ההספק ${N(p,W)}</span>`,e:circ(e,{tag:1,pad:14,under:halo(n2.by.L,'hl two'),over:moving(n2,s2)})};
    return {h:'מזיזים את העומס',pic:circ(src,{tag:1,pad:14,lab,hide:new Set(lone),under:halo(L,'hl two'),over:moving(net,sol)}),live,
      t:`<p>בשרטוט הראשי המעגל המקורי, וכאן השקול. ${dead?'אין מקור בלתי תלוי, ולכן השקול הוא נגד בלבד והזרם אפס.':'בכל ערך של עומס שניהם נותנים לו אותו מתח ואותו זרם.'}</p>${dead?'':`<div class="seg"><button data-c="t" aria-pressed="${!nor}">תבנין</button><button data-c="n" aria-pressed="${nor}">נורטון</button></div>`}<div data-live="e">${live.e}</div><label class="ctl"><span>העומס</span><input type="range" data-v="r" min="${step}" max="${step*Math.ceil(max(abs(Rth)*6,L.val*1.5)/step)}" step="${step}" value="${r}"><output data-live="o">${live.o}</output></label><p class="read" data-live="r">${live.r}</p>${dead?'':`<canvas id="iv" role="img" aria-label="הזרם בעומס לפי המתח עליו: קו ישר מהקצר אל הנתק"></canvas><p class="mute">כל עומס הוא נקודה על אותו קו ישר, מהקצר (${N(Isc,A)}) אל הנתק (${N(Voc,'V')}). ההספק מרבי באמצע הקו, כשהעומס שווה ל־${m('R_{th}')}.</p>`}`,
      tap:k=>{if(k.c)D.nor=k.c==='n'},slide:(_,x)=>{D.r=x},after:root=>{const c=root.querySelector('#iv');if(!c)return;const q=new Plot(c,{x:[0,abs(Voc)*1.12],y:[0,abs(Isc)*1.18],h:180,xt:[[abs(Voc)/2,fmt(abs(Voc)/2)+'V'],[abs(Voc),fmt(abs(Voc))+'V']],yt:[[abs(Isc)/2,fmt(abs(Isc)/2)+A],[abs(Isc),fmt(abs(Isc))+A]]});q.begin().line(x=>abs(Isc)*(1-x/abs(Voc)),'--time',{to:abs(Voc)}).dot(abs(V),abs(I),'--freq',7)}}});
  return S;
}
/* ---------- chains of equivalent circuits ---------- */
function frameSteps(w,src){
  return w.frames.map((f,i)=>D=>{const net=new Net(f.c),pick=s=>(s||'').split(' ').filter(Boolean).map(x=>net.by[x]),H=pick(f.h),F=D.f??=[],done=!H.length||F.length===H.length,q=w.src!=null&&!F.length;D.n=F.length;
    return {h:done?f.t:w.load?'מה ממירים עכשיו?':'מה מאחדים עכשיו?',todo:H.length,ask:'גלו לי',pic:circ(f.c,{tag:1,pad:16,under:(F.length?'':pick(f.n).map(e=>halo(e,'hl new')).join(''))+F.map(x=>halo(net.by[x])).join('')+(w.load?halo(net.by[w.load],'hl two'):''),over:done?'':net.els.map(e=>hitE(e,'')).join('')}),cap:i&&!F.length?'בירוק: מה שנוצר בצעד הקודם.':'',
      t:done?`<p>${rich(f.s)}</p>`:`<p>${f.ask||`${w.load?'העומס, בכתום, נשאר תמיד בחוץ. ':''}הקישו על ${H.length>2?`${H.length} הרכיבים`:'שני הרכיבים'} שאפשר ${w.load?'להמיר או לאחד':'לאחד'} בצעד הזה.`}</p>${F.length?`<p class="read"><span>סומנו ${N(`${F.length} / ${H.length}`)}</span></p>`:''}${D.msg||''}`,
      give:()=>{for(const e of H)if(!F.includes(e.name))F.push(e.name);D.msg=''},tap:k=>{if(k.e==null)return;const e=net.els.find(x=>x.i==k.e);if(H.includes(e)){if(!F.includes(e.name))F.push(e.name);D.msg=''}else if(f.alt&&f.alt[0].split(' ').includes(e.name))D.msg=good(f.alt[1]);else D.msg=bad(e.name&&e.name===w.load?'זה העומס. משאירים אותו כמו שהוא עד הסוף.':f.ask?'הרכיב הזה לא שייך למשולש העליון.':'לא את הרכיב הזה בצעד הזה. חפשו זוג שמחובר ישירות בטור או במקביל, בלי ענף נוסף ביניהם.')}}});
}
