import {Plot} from './plot.js';
import {tex} from './math.js';
import * as M from './sys.js';
const {abs,exp,log10,hypot,atan2,PI,cos,sin}=Math;
const fx=(v,d=2)=>(abs(v)<.5*10**-d?0:v).toFixed(d).replace('-','−');
const L=s=>`<span class="m" dir="ltr">${tex(s)}</span>`,N=s=>`<b dir="ltr">${s}</b>`;
const pick=a=>a[Math.floor(Math.random()*a.length)];
export const LABS=[
 {id:'rlc',name:'פאזורים ותהודה',desc:'מעגל RLC טורי: סובבו את התדר וראו איך הסליל והקבל מבטלים זה את זה.',topics:['phasor','resonance','acpower'],ico:'<path stroke="var(--time)" d="M12 56h76"/><path stroke="var(--freq)" d="M12 54c26 0 28-44 38-44s12 44 38 44"/>'},
 {id:'time',name:'תנאי התחלה, כניסה וריסון',desc:'סדר ראשון ושני: ZIR, ZSR והסכום, וגבול הריסון הקריטי.',topics:['first','second','impulse'],ico:'<path stroke="var(--mute)" d="M6 32h84"/><path stroke="var(--time)" d="M6 56C16 56 20 10 32 10s12 36 24 36 10-18 18-18 8 4 16 4"/>'},
 {id:'conv',name:'קונבולוציה בגרירה',desc:'משקפים, גוררים וקוראים את השטח. גבולות האינטגרל נראים לעין.',topics:['conv','impulse'],ico:'<path stroke="var(--time)" d="M6 50V20h34v30"/><path stroke="var(--freq)" d="M28 50 62 16v34"/>'},
 {id:'bode',name:'בניית דיאגרמת בודה',desc:'מזיזים קטבים ואפסים, ובאתגר מזהים את המערכת מתוך הגרף.',topics:['bode','synth','freq'],ico:'<path stroke="var(--time)" d="M6 14h24l24 24h14l20 20"/><path stroke="var(--freq)" stroke-dasharray="4 4" d="M6 16c30 0 36 24 62 24 8 0 14 10 20 16"/>'},
 {id:'poles',name:'קטבים ויציבות',desc:'גוררים קוטב במישור ורואים מיד מה קורה לתגובת ההלם.',topics:['transfer','stability','impulse'],ico:'<path stroke="var(--mute)" d="M48 6v52M10 32h76"/><path stroke="var(--freq)" d="m22 14 10 10m0-10L22 24M22 40l10 10m0-10L22 50"/>'},
 {id:'state',name:'מסלולים במרחב המצב',desc:'בוחרים מטריצה ונקודת התחלה, ורואים לאן המצב הולך ולמה.',topics:['expm','sssolve','diag'],ico:'<path stroke="var(--mute)" d="M10 54 86 10"/><path stroke="var(--time)" d="M14 12c30-6 50 6 46 22s-24 14-24 4 12-6 12-6"/><circle cx="48" cy="32" r="3" fill="var(--freq)" stroke="none"/>'}
];
const ctl=(id,label,min,max,step,v)=>`<label class="ctl"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"><output id="${id}o"></output></label>`;
const seg=(id,items)=>`<div class="seg" id="${id}" role="group">${items.map(([k,n],i)=>`<button data-k="${k}" aria-pressed="${!i}">${n}</button>`).join('')}</div>`;
const onSeg=(root,id,f)=>root.querySelector('#'+id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x===b);f(b.dataset.k)});
const $$=root=>id=>root.querySelector('#'+id);
/** A question to think about before touching the controls. */
const ask=(q,a)=>`<div class="card"><h3>נחשו לפני שמגלים</h3><p>${q}</p><button class="btn" id="rv">הצגת התשובה</button><p class="say" id="ra" hidden>${a}</p></div>`;
const wire=root=>{const b=root.querySelector('#rv'),a=root.querySelector('#ra');b.onclick=()=>{a.hidden=!a.hidden;b.textContent=a.hidden?'הצגת התשובה':'הסתרה'}};
const lg=(c,n,d='')=>`<span class="lg ${d}" style="--c:var(${c})">${n}</span>`;

function rlc(root){
  root.innerHTML=`<div class="lab"><div><h3>גודל הזרם לפי התדר</h3><canvas id="c" role="img" aria-label="גודל הזרם כפונקציה של התדר"></canvas><p class="mute">מקור במשרעת 1 וולט. אפשר לגרור על הגרף.</p>
  <h3>הפאזורים</h3><canvas id="f" role="img" aria-label="דיאגרמת פאזורים של המתחים"></canvas><p class="row">${lg('--act',L('V_R'))}${lg('--time',L('V_L'))}${lg('--freq',L('V_C'))}${lg('--ink','המקור')}</p></div>
  <div>${ctl('w',L('\\omega'),.2,3.5,.01,.6)}${ctl('R','R',.1,2,.05,.4)}${ctl('l','L',.3,3,.05,1)}${ctl('C','C',.3,3,.05,1)}
  <button class="btn" id="go">מעבר לתהודה</button><p id="r" class="read" aria-live="polite"></p>
  ${ask(`מגדילים את ${L('R')} פי 2. מה קורה לתדר התהודה, ומה לרוחב הפס?`,`תדר התהודה לא זז, כי ${L('\\omega_0=\\frac1{\\sqrt{LC}}')}. רוחב הפס ${L('\\Delta\\omega=\\frac RL')} גדל פי 2, ו־${L('Q')} קטן פי 2.`)}</div></div>`;
  const $=$$(root),P=new Plot($('c'),{x:[0,3.5],y:[0,3],h:210,xt:[0,1,2,3]}),F=new Plot($('f'),{x:[-2,2],y:[-2,2],h:250});
  const draw=()=>{const [w,R,l,C]=['w','R','l','C'].map(k=>+$(k).value),z=M.rlc(R,l,C,w);for(const k of ['w','R','l','C'])$(k+'o').textContent=fx(+$(k).value);
    const top=1.15/R,q=top>6?4:top>3?2:top>1.5?1:.5;P.y=[0,top];P.yt=[q];P.begin().line(x=>x<.02?0:M.rlc(R,l,C,x).abs,'--time').vline(z.w0,'--freq').dot(w,z.abs,'--act',7);
    const m=1.15*Math.max(1,hypot(...z.VR),hypot(...z.VL),hypot(...z.VC));F.c.clientWidth;const s=(F.c.clientWidth||320)/228;F.x=[-m*s,m*s];F.y=[-m,m];F.begin();
    const arrow=(a,b,c)=>{const g=F.g,[x,y,X,Y]=[F.X(a[0]),F.Y(a[1]),F.X(b[0]),F.Y(b[1])],n=hypot(X-x,Y-y);if(n<2)return;g.strokeStyle=g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue(c);g.lineWidth=3;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();const t=atan2(Y-y,X-x);g.beginPath();g.moveTo(X,Y);for(const k of [2.7,-2.7])g.lineTo(X+10*cos(t+k),Y+10*sin(t+k));g.fill()};
    const o=[0,0];arrow(o,z.VR,'--act');arrow(o,z.VL,'--time');arrow(o,z.VC,'--freq');arrow(o,[1,0],'--ink');
    const st=abs(z.X)<.03?'בתהודה: הזרם באותה פאזה עם המקור':z.X>0?'מעל התהודה: המעגל מתנהג כמו סליל, הזרם מפגר':'מתחת לתהודה: המעגל מתנהג כמו קבל, הזרם מקדים';
    $('r').innerHTML=`<span>${st}</span><span>${L('\\omega_0')} = ${N(fx(z.w0))}</span><span>${L('Q')} = ${N(fx(z.Q))}</span><span>${L('\\Delta\\omega')} = ${N(fx(z.bw))}</span><span>${L('|V_C|')} = ${N(fx(hypot(...z.VC)))}</span>`};
  for(const k of ['w','R','l','C'])$(k).oninput=draw;
  $('go').onclick=()=>{$('w').value=1/Math.sqrt(+$('l').value*+$('C').value);draw()};
  P.drag(x=>{$('w').value=x;draw()});wire(root);draw();redraw=draw;
}
function time(root){
  root.innerHTML=`${seg('mode',[['2','סדר שני'],['1','סדר ראשון']])}<div class="lab" style="margin-top:14px"><div><p id="eq"></p><canvas id="c" role="img" aria-label="תגובת כניסה אפס, תגובת מצב אפס והסכום"></canvas><p class="row">${lg('--freq','ZIR','d')}${lg('--mute','ZSR','d')}${lg('--time','הסכום')}</p></div>
  <div>${ctl('a',L('\\alpha'),0,6,.05,1)}${ctl('w',L('\\omega_0'),.5,6,.05,3)}${ctl('T',L('\\tau'),.2,4,.05,1)}${ctl('p',L('y(0)'),-2,2,.1,-1)}${ctl('v',L("y'(0)"),-6,6,.1,0)}${ctl('E','כניסה '+L('E'),-2,2,.1,1)}
  <div class="row" id="pre"><button class="chip" data-r="crit">ריסון קריטי</button><button class="chip" data-r="zir">רק ZIR</button><button class="chip" data-r="zsr">רק ZSR</button></div><p id="r" class="read" aria-live="polite"></p>
  ${ask(`מכפילים את הכניסה ${L('E')} פי 2, ותנאי ההתחלה נשארים. האם התגובה כולה מוכפלת?`,'לא. רק ה־ZSR מוכפל. ה־ZIR תלוי בתנאי ההתחלה בלבד, ולכן נשאר כמו שהיה.')}</div></div>`;
  const $=$$(root),P=new Plot($('c'),{x:[0,8],y:[-2.5,2.5],h:260,xt:[0,2,4,6,8],yt:[-2,-1,1,2]});let m='2';
  const draw=()=>{const V=Object.fromEntries(['a','w','T','p','v','E'].map(k=>[k,+$(k).value]));for(const k in V){$(k+'o').textContent=fx(V[k]);$(k).closest('.ctl').hidden=m==='1'?'awv'.includes(k):k==='T'}
    root.querySelector('[data-r=crit]').hidden=m==='1';$('eq').innerHTML=L(m==='2'?"y''+2\\alpha y'+\\omega_0^2y=\\omega_0^2E\\,u(t)":"\\tau y'+y=E\\,u(t)");
    const zi=m==='2'?M.free2(V.a,V.w,V.p,V.v):t=>V.p*exp(-t/V.T),zs=m==='2'?M.step2(V.a,V.w,V.E):t=>V.E*(1-exp(-t/V.T)),y=t=>zi(t)+zs(t);
    let hi=1.2;for(let t=0;t<8;t+=.04)hi=Math.max(hi,abs(y(t)),abs(zi(t)),abs(zs(t)));P.y=[-hi*1.1,hi*1.1];P.yt=hi>4?[-4,4]:hi>2?[-2,2]:[-1,1];
    P.begin().line(zi,'--freq',{dash:[7,5],w:2}).line(zs,'--mute',{dash:[3,4],w:2}).line(y,'--time',{w:3}).dot(0,V.p,'--time');
    if(m==='1'){P.vline(V.T,'--act');$('r').innerHTML=`<span>אחרי ${L('\\tau')} עברו 63% מהדרך.</span><span>${L('y(\\tau)')} = ${N(fx(y(V.T)))}</span><span>${L('y(\\infty)')} = ${N(fx(V.E))}</span>`}
    else{const d=M.damping(V.a,V.w);$('r').innerHTML=`<span>${V.a===0?'בלי ריסון: תנודה שלא דועכת':{crit:'ריסון קריטי: שורש כפול',over:'ריסון יתר: שני שורשים ממשיים',under:'תת־ריסון: תנודה דועכת'}[d]}</span>${d==='under'?`<span>${L('\\omega_d')} = ${N(fx(Math.sqrt(V.w**2-V.a**2)))}</span>`:d==='over'?`<span>השורשים: ${N(fx(-V.a+Math.sqrt(V.a**2-V.w**2))+', '+fx(-V.a-Math.sqrt(V.a**2-V.w**2)))}</span>`:`<span>השורש: ${N(fx(-V.a))}</span>`}`}};
  for(const k of ['a','w','T','p','v','E'])$(k).oninput=draw;onSeg(root,'mode',k=>{m=k;draw()});
  $('pre').onclick=e=>{const k=e.target.closest('button')?.dataset.r;if(k==='crit')$('a').value=$('w').value;if(k==='zir'){$('E').value=0;if(+$('p').value===0)$('p').value=1}if(k==='zsr'){$('p').value=0;$('v').value=0;if(+$('E').value===0)$('E').value=1}if(k)draw()};
  wire(root);draw();redraw=draw;
}
function conv(root){
  const opt=(id,d)=>`<select id="${id}">${Object.entries(M.SHAPES).map(([k,s])=>`<option value="${k}" ${k===d?'selected':''}>${s.n}</option>`).join('')}</select>`;
  root.innerHTML=`<div class="lab"><div><canvas id="c" role="img" aria-label="הכניסה, תגובת ההלם המשוקפת והשטח המשותף"></canvas><p class="row">${lg('--time',L('x(\\tau)'))}${lg('--freq',L('h(t-\\tau)'))}${lg('--act','המכפלה')}</p><canvas id="y" role="img" aria-label="תוצאת הקונבולוציה"></canvas><p class="mute">${L('y(t)')}: השטח של המכפלה בכל ${L('t')}. גוררים בכל אחד מהגרפים.</p></div>
  <div><label for="x">הכניסה ${L('x')}</label>${opt('x','box')}<label for="h">תגובת ההלם ${L('h')}</label>${opt('h','wide')}${ctl('t','t',-1,5,.01,.5)}<p id="r" class="read" aria-live="polite"></p>
  ${ask('בלי לחשב: מה הרוחב של התוצאה, כשהרוחבים הם 1 ו־2? ומה הצורה?','הרוחב הוא 1+2=3, סכום הרוחבים. הצורה היא טרפז: עלייה, קטע קבוע וירידה.')}</div></div>`;
  const $=$$(root),P=new Plot($('c'),{x:[-3,5],y:[-.1,1.25],h:210,xt:[-2,-1,0,1,2,3,4]}),Q=new Plot($('y'),{x:[-1,5],y:[-.1,1.25],h:170,xt:[0,1,2,3,4],yt:[1]});
  const draw=()=>{const x=M.SHAPES[$('x').value],h=M.SHAPES[$('h').value],t=+$('t').value,y=M.convAt(x,h,t),lo=Math.max(x.s[0],t-h.s[1]),hi=Math.min(x.s[1],t-h.s[0]);$('to').textContent=fx(t);
    P.begin();if(hi>lo)P.area(u=>x.f(u)*h.f(t-u),'--act',lo,hi);P.line(x.f,'--time',{jump:.3}).line(u=>h.f(t-u),'--freq',{jump:.3}).vline(t,'--freq');
    let top=1;for(let u=-1;u<=5;u+=.05)top=Math.max(top,M.convAt(x,h,u));Q.y=[-.1,1.15*top];Q.yt=top>1.5?[1,2]:[1];
    Q.begin().line(u=>u<=t?M.convAt(x,h,u):NaN,'--time').line(u=>u>t?M.convAt(x,h,u):NaN,'--mute',{dash:[3,5],w:1.6}).dot(t,y,'--act',6);
    $('r').innerHTML=hi>lo?`<span>גבולות האינטגרל: ${N(`${fx(lo)} עד ${fx(hi)}`.replace(' עד ',' … '))}</span><span>${L('y(t)')} = ${N(fx(y,3))}</span>`:'<span>אין חפיפה, ולכן התוצאה אפס.</span>'};
  for(const k of ['x','h'])$(k).onchange=draw;$('t').oninput=draw;for(const p of [P,Q])p.drag(v=>{$('t').value=v;draw()});wire(root);draw();redraw=draw;
}
const SUP={'-1':'⁻¹',0:'1',1:'10',2:'10²',3:'10³',4:'10⁴',5:'10⁵'};
function bode(root){
  root.innerHTML=`${seg('mode',[['see','חקירה'],['ch','אתגר: זהו את המערכת']])}<div class="lab" style="margin-top:14px"><div><p id="eq"></p><h3>הגבר ב־dB</h3><canvas id="c" role="img" aria-label="דיאגרמת בודה של ההגבר"></canvas><div id="ph"><h3>פאזה במעלות</h3><canvas id="f" role="img" aria-label="דיאגרמת בודה של הפאזה"></canvas></div><p class="row" id="lg"></p></div>
  <div>${ctl('k','K (dB)',-20,40,1,20)}${ctl('o','גורמים בראשית',-1,1,1,0)}${ctl('z','אפס',-1,4,.1,3)}${ctl('p','קוטב 1',-1,4,.1,1)}${ctl('q','קוטב 2',-1,4,.1,2)}<div class="row" id="rh"><button class="chip" id="zr" aria-pressed="false">אפס ימני</button></div>
  <div id="ck2" class="row"><button class="btn main" id="ck">בדיקה</button><button class="btn" id="nx">מערכת אחרת</button><button class="btn text" id="sl">הצגת הפתרון</button></div><div id="an" aria-live="polite"></div><p id="r" class="read"></p>
  <div id="ask">${ask('מעבירים את האפס מצד שמאל לצד ימין של המישור, באותו תדר ברך. מה משתנה?',`גרף ההגבר לא משתנה בכלל, כי ${L('|1-j\\omega/a|=|1+j\\omega/a|')}. רק הפאזה משתנה: במקום לעלות ב־90° היא יורדת ב־90°.`)}</div></div></div>`;
  const xt=[-1,0,1,2,3,4].map(v=>[v,v===-1?'0.1':SUP[v]]),$=$$(root),P=new Plot($('c'),{x:[-1,4],y:[-80,60],h:230,xt,yt:[-60,-40,-20,20,40]}),F=new Plot($('f'),{x:[-1,4],y:[-200,110],h:170,xt,yt:[-180,-90,90]});
  let mode='see',goal=null,rhp=false,told=false;const K=['k','o','z','p','q'];
  const get=()=>{const v=Object.fromEntries(K.map(k=>[k,+$(k).value]));return {k:10**(v.k/20),at0:v.o,z:[10**v.z*(rhp?-1:1)],p:[10**v.p,10**v.q],v}};
  const draw=()=>{const g=get(),t=w=>fx(w,w<1?2:w<10?1:0);$('ko').textContent=g.v.k;$('oo').textContent=g.at0<0?'קוטב':g.at0>0?'אפס':'אין';$('zo').textContent=t(10**g.v.z);$('po').textContent=t(10**g.v.p);$('qo').textContent=t(10**g.v.q);
    const G=goal&&mode==='ch';let lo=-80,hi=60;for(let x=-1;x<=4;x+=.1)for(const s of G?[g,goal]:[g]){const v=M.asym(s,10**x)[0];lo=Math.min(lo,v-5);hi=Math.max(hi,v+8)}
    P.y=[lo,hi];P.yt=[];for(let v=Math.ceil(lo/40)*40;v<hi-6;v+=hi-lo>160?40:20)if(v)P.yt.push(v);P.begin();if(G)P.line(x=>M.asym(goal,10**x)[0],'--freq',{w:3.2});else P.line(x=>M.bode(g,10**x)[0],'--time');P.line(x=>M.asym(g,10**x)[0],G?'--time':'--freq',{dash:[7,4],w:2});
    let a=-200,b=110;for(let x=-1;x<=4;x+=.1)for(const f of [M.bode,M.asym]){const v=f(g,10**x)[1];a=Math.min(a,v-20);b=Math.max(b,v+20)}F.y=[a,b];F.yt=[-360,-270,-180,-90,90,180].filter(v=>v>a&&v<b-15);
    F.begin().line(x=>M.bode(g,10**x)[1],'--time').line(x=>M.asym(g,10**x)[1],'--freq',{dash:[7,4],w:2});
    $('ph').hidden=$('ask').hidden=$('rh').hidden=G;$('ck2').hidden=!G;$('lg').innerHTML=G?lg('--freq','המטרה')+lg('--time','המערכת שלכם','d'):lg('--time','הגרף האמיתי')+lg('--freq','האסימפטוטות','d');
    $('eq').innerHTML=G?'הזיזו את המחוונים עד שהקו המקווקו יושב על הגרף הכתום.':L(`G(s)=K${g.at0>0?'s':g.at0<0?'\\frac1s':''}\\frac{1${rhp?'-':'+'}\\frac s{${t(10**g.v.z)}}}{\\left(1+\\frac s{${t(10**g.v.p)}}\\right)\\left(1+\\frac s{${t(10**g.v.q)}}\\right)}`).replace(/−/g,'-');
    $('r').innerHTML=G?'':`<span>השיפוע בסוף: ${N(fx(20*(g.at0-1),0))} dB לדקדה</span>`};
  const neu=()=>{told=false;const c=[-.5,0,.5,1,1.5,2,2.5,3];let z,p,q;do{[z,p,q]=[pick(c),pick(c),pick(c)]}while(p>q||abs(z-p)<.9||abs(z-q)<.9||abs(p-q)<.9);goal={v:{k:pick([-10,0,10,20,30]),o:pick([-1,0,1]),z,p,q}};Object.assign(goal,{k:10**(goal.v.k/20),at0:goal.v.o,z:[10**z],p:[10**p,10**q]});$('an').innerHTML='';for(const k of K)$(k).value={k:0,o:0,z:3,p:1,q:2}[k];draw()};
  for(const k of K)$(k).oninput=()=>{$('an').innerHTML='';draw()};$('zr').onclick=()=>{rhp=!rhp;$('zr').setAttribute('aria-pressed',rhp);draw()};
  onSeg(root,'mode',k=>{mode=k;rhp=false;$('zr').setAttribute('aria-pressed',false);if(k==='ch')neu();else{$('an').innerHTML='';draw()}});
  $('nx').onclick=neu;$('sl').onclick=()=>{told=true;for(const k of K)$(k).value=goal.v[k];draw();$('an').innerHTML='<p class="say">כך נראית המערכת. קוראים אותה משמאל לימין: שיפוע התחלתי, גובה, ואז שינוי השיפוע בכל ברך.</p>'};
  $('ck').onclick=()=>{const g=get();let e=0,at=0;for(let x=-1;x<=4;x+=.1){const d=abs(M.asym(g,10**x)[0]-M.asym(goal,10**x)[0]);if(d>e){e=d;at=x}}
    const tip=g.at0!==goal.at0?'השיפוע ההתחלתי, לפני כל הברכים, לא מתאים.':abs(M.asym(g,.1)[0]-M.asym(goal,.1)[0])>1.5?'השיפוע ההתחלתי נכון, אבל הגובה לא. שנו את K.':`ההפרש הגדול ביותר הוא ${N(fx(e,0))} dB, סביב התדר ${N(fx(10**at,at<1?1:0))}. בדקו את תדרי הברך.`;
    $('an').innerHTML=`<p class="say ${e>1.5?'bad':told?'':'ok'}">${e>1.5?tip:told?'זו המערכת מהפתרון שהוצג, ולכן זה לא נחשב זיהוי. לחצו „מערכת אחרת” ונסו לזהות לבד.':'נכון. זיהיתם את המערכת מתוך הגרף.'}</p>`};
  wire(root);draw();redraw=draw;
}
function poles(root){
  root.innerHTML=`<div class="lab"><div><h3>מישור ${L('s')}</h3><canvas id="c" role="img" aria-label="מיקום זוג הקטבים במישור"></canvas><p class="mute">גוררים את הקוטב. הצמוד שלו זז יחד איתו.</p><h3>תגובת ההלם</h3><canvas id="h" role="img" aria-label="תגובת ההלם"></canvas></div>
  <div>${ctl('a',L('\\mathrm{Re}(p)'),-3,1,.05,-.5)}${ctl('b',L('\\mathrm{Im}(p)'),0,6,.1,3)}<p id="eq"></p><p id="r" class="read" aria-live="polite"></p>
  ${ask('מזיזים את הקוטב למעלה, בלי לשנות את החלק הממשי. מה קורה לקצב הדעיכה?','כלום. קצב הדעיכה נקבע רק מהחלק הממשי. החלק המדומה קובע את תדר התנודה.')}</div></div>`;
  const $=$$(root),P=new Plot($('c'),{x:[-3.4,1.4],y:[-6.6,6.6],h:270,xt:[-3,-2,-1,0,1],yt:[-4,4]}),Q=new Plot($('h'),{x:[0,8],y:[-1.2,1.2],h:190,xt:[0,2,4,6,8]});
  const draw=()=>{const a=+$('a').value,b=+$('b').value,n=b<.05?0:b,h=M.free2(-a,hypot(a,n),0,1);$('ao').textContent=fx(a);$('bo').textContent=fx(b,1);
    P.begin();const g=P.g;g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--soft-ok');g.globalCompositeOperation='destination-over';g.fillRect(0,0,P.X(0),P.h-20);g.globalCompositeOperation='source-over';P.vline(0,'--mute',[]).line(()=>0,'--mute',{w:1.2});
    for(const s of n?[1,-1]:[1]){const x=P.X(a),y=P.Y(s*n);g.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue(a<0?'--time':'--freq');g.lineWidth=4;g.beginPath();g.moveTo(x-8,y-8);g.lineTo(x+8,y+8);g.moveTo(x+8,y-8);g.lineTo(x-8,y+8);g.stroke()}
    let m=.05;for(let t=0;t<8;t+=.03)m=Math.max(m,abs(h(t)));Q.y=[-m*1.15,m*1.15];Q.begin().line(h,'--time');if(n)Q.line(t=>exp(a*t)/n,'--freq',{dash:[6,5],w:1.6}).line(t=>-exp(a*t)/n,'--freq',{dash:[6,5],w:1.6});
    $('eq').innerHTML=L(`H(s)=\\frac1{${n?`(s${a<=0?'+':'-'}${fx(abs(a))})^2+${fx(n*n)}`:`(s${a<=0?'+':'-'}${fx(abs(a))})^2`}}`);
    $('r').innerHTML=a<0?`<span>${N('יציבה')}: התגובה דועכת בקצב ${L(`e^{${fx(a).replace('−','-')}t}`)}</span><span>${n?'המעטפת הכתומה היא קצב הדעיכה.':'קוטב כפול ממשי: ריסון קריטי.'}</span>`:a===0?`<span>${N('לא יציבה BIBO')}: הקטבים על הציר. ${n?'התנודה לא דועכת.':'התגובה גדלה כמו רמפה.'}</span>`:`<span>${N('לא יציבה')}: התגובה גדלה בלי גבול.</span>`};
  for(const k of ['a','b'])$(k).oninput=draw;P.drag((x,y)=>{$('a').value=abs(x)<.08?0:x;$('b').value=abs(y);draw()},()=>[1,-1].map(s=>[+$('a').value,s*$('b').value]));wire(root);draw();redraw=draw;
}
const MATS=[['L13-18',[[0,1],[-5,-6]],'שני ערכים עצמיים שליליים'],['L13-48',[[0,6],[-1,-5]],'שליליים, כיוונים קרובים'],['',[[-.4,2],[-2,-.4]],'זוג מרוכב, דועך'],['',[[0,1],[-4,0]],'זוג מדומה'],['',[[-1,1],[0,-1]],'ערך עצמי כפול, בלוק ז׳ורדן'],['',[[1,1],[1,-1]],'אוכף: אחד חיובי ואחד שלילי']];
function state(root){
  root.innerHTML=`<div class="lab"><div><canvas id="c" role="img" aria-label="מסלול המצב במישור"></canvas><p class="row">${lg('--time','המסלול')}${lg('--freq','כיוונים עצמיים','d')}</p><p class="mute">גוררים את נקודת ההתחלה ${L('x(0)')}.</p><canvas id="h" role="img" aria-label="משתני המצב לפי הזמן"></canvas><p class="row">${lg('--time',L('x_1(t)'))}${lg('--act',L('x_2(t)'),'d')}</p></div>
  <div><label for="A">המטריצה</label><select id="A">${MATS.map(([s,,n],i)=>`<option value="${i}">${n}${s?` (${s.replace('L13-','הרצאה 13, שקופית ')})`:''}</option>`).join('')}</select><p id="eq"></p>${ctl('t','t',0,6,.02,1)}<button class="btn" id="ev">התחלה על כיוון עצמי</button><p id="r" class="read" aria-live="polite"></p>
  ${ask('מתחילים בדיוק על וקטור עצמי. איך נראה המסלול?',`קו ישר. ${L('x(t)=e^{\\lambda t}x(0)')}, ולכן רק האורך משתנה והכיוון נשמר.`)}</div></div>`;
  const $=$$(root),P=new Plot($('c'),{x:[-3,3],y:[-3,3],h:300,xt:[-2,0,2],yt:[-2,2]}),Q=new Plot($('h'),{x:[0,6],y:[-3,3],h:160,xt:[0,2,4,6]});let x0=[1.6,1.6],k=0,R=3;
  const m=a=>`\\begin{pmatrix}${a.map(r=>r.map(v=>String(v)).join('&')).join('\\\\')}\\end{pmatrix}`;
  const draw=()=>{const A=MATS[+$('A').value][1],e=M.eig2(A),T=+$('t').value,at=t=>{const E=M.expm2(A,t);return [E[0][0]*x0[0]+E[0][1]*x0[1],E[1][0]*x0[0]+E[1][1]*x0[1]]};$('to').textContent=fx(T);
    const on=e.l?.findIndex((l,i)=>l<0&&e.v[i]&&abs(x0[0]*e.v[i][1]-x0[1]*e.v[i][0])<1e-3*hypot(...x0)*hypot(...e.v[i]))>=0;const s=(P.c.clientWidth||320)/272;
    // A path that stays bounded is shown whole. The scale rests while the point is dragged.
    if(!P.on){R=3;if(!(e.l?.[0]>0))for(let t=0;t<=6;t+=.05){const [a,b]=at(t);R=Math.max(R,abs(b)*1.08,abs(a)*1.08/s)}P.y=[-R,R];const k=R>4.5?4:2;P.xt=[-k,0,k];P.yt=[-k,k]}
    P.x=[-R*s,R*s];P.begin().vline(0,'--mute',[]);const g=P.g;
    for(const v of e.v){const q=20/hypot(...v);g.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--freq');g.setLineDash([7,5]);g.lineWidth=2;g.beginPath();g.moveTo(P.X(-v[0]*q),P.Y(-v[1]*q));g.lineTo(P.X(v[0]*q),P.Y(v[1]*q));g.stroke();g.setLineDash([])}
    g.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--time');g.lineWidth=3;g.beginPath();for(let i=0;i<=400;i++){const [a,b]=at(T*i/400);if(hypot(a,b)>40)break;i?g.lineTo(P.X(a),P.Y(b)):g.moveTo(P.X(a),P.Y(b))}g.stroke();
    const n=at(T);P.dot(...x0,'--act',7);if(hypot(...n)<40)P.dot(...n,'--time',6,true);
    let h=1;for(let t=0;t<=6;t+=.05)h=Math.max(h,...at(t).map(abs));h=Math.min(h,8);Q.y=[-h*1.1,h*1.1];Q.begin().line(t=>at(t)[0],'--time').line(t=>at(t)[1],'--act',{dash:[7,4]}).vline(T,'--mute');
    $('eq').innerHTML=L(`A=${m(A)}`);$('ev').hidden=!e.v.length;
    $('r').innerHTML=`<span>ערכים עצמיים: ${N(e.l?e.l.map(v=>fx(v)).join(', '):`${fx(e.re)} ± j${fx(e.im)}`)}</span><span>${e.l?(e.l[0]>0?on?'התחלתם בדיוק על הכיוון היציב, ולכן המצב חוזר לראשית. כל סטייה קטנה תברח.':'יש ערך עצמי חיובי: המצב בורח לאורך הכיוון שלו.':'הכול שלילי: כל מסלול חוזר לראשית.'):e.re<0?'סיבוב עם דעיכה: ספירלה לראשית.':'סיבוב בלי דעיכה: מסלול סגור.'}</span><span>${L('x(t)')} = ${N(n.map(v=>fx(v)).join(', '))}</span>`};
  $('A').onchange=draw;$('t').oninput=draw;$('ev').onclick=()=>{const v=M.eig2(MATS[+$('A').value][1]).v;const w=v[k++%v.length],q=2.2/hypot(...w);x0=w.map(a=>a*q);draw()};
  P.drag((x,y)=>{x0=[x,y].map(v=>Math.max(-3,Math.min(3,v)));draw()},()=>[x0]);$('c').addEventListener('pointerup',()=>draw());$('c').addEventListener('pointercancel',()=>draw());wire(root);draw();redraw=draw;
}
let redraw=null;
export function openLab(id,root){redraw=null;({rlc,time,conv,bode,poles,state})[id](root)}
export const closeLab=()=>{redraw=null};
export const refreshLab=()=>redraw?.();
