// Reads a typed answer, shows how it was understood, and compares it with the known answer. No eval.
const C=(re,im=0)=>({re,im}),add=(a,b)=>C(a.re+b.re,a.im+b.im),neg=a=>C(-a.re,-a.im),mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re),
 abs=a=>Math.hypot(a.re,a.im),div=(a,b)=>{const d=b.re*b.re+b.im*b.im;return C((a.re*b.re+a.im*b.im)/d,(a.im*b.re-a.re*b.im)/d)},
 exp=a=>C(Math.exp(a.re)*Math.cos(a.im),Math.exp(a.re)*Math.sin(a.im)),ln=a=>C(Math.log(abs(a)),Math.atan2(a.im,a.re)),half=a=>C(a.re/2,a.im/2),I=C(0,1);
function pow(a,b){
  if(Math.abs(b.im)<1e-12&&Math.abs(b.re-Math.round(b.re))<1e-9&&Math.abs(b.re)<=64){let n=Math.abs(Math.round(b.re)),r=C(1);while(n--)r=mul(r,a);return b.re<0?div(C(1),r):r}
  return abs(a)===0?C(0):exp(mul(b,ln(a)));
}
const cosh=a=>half(add(exp(a),exp(neg(a)))),sinh=a=>half(add(exp(a),neg(exp(neg(a)))));
const cos=a=>cosh(mul(I,a)),sin=a=>neg(mul(I,sinh(mul(I,a))));
const FN={sinh,cosh,sin,cos,tan:a=>div(sin(a),cos(a)),cot:a=>div(cos(a),sin(a)),tanh:a=>div(sinh(a),cosh(a)),coth:a=>div(cosh(a),sinh(a)),arctan:a=>C(Math.atan(a.re)),exp,ln,log:a=>div(ln(a),C(Math.LN10)),sqrt:a=>a.im===0&&a.re>=0?C(Math.sqrt(a.re)):exp(half(ln(a))),abs:a=>C(abs(a)),sign:a=>C(Math.sign(a.re)),sgn:a=>C(Math.sign(a.re))};
const NAMES=[...Object.keys(FN),'pi'].sort((a,b)=>b.length-a.length);
export class Bad extends Error{}
const FR={'½':'(1/2)','⅓':'(1/3)','⅔':'(2/3)','¼':'(1/4)','¾':'(3/4)','⅛':'(1/8)','⅕':'(1/5)','⅖':'(2/5)','⅗':'(3/5)','⅘':'(4/5)','⅙':'(1/6)'},FRS=Object.keys(FR).join('');
const SUP={'⁻':'-','⁺':'+','⁰':0,'¹':1,'²':2,'³':3,'⁴':4,'⁵':5,'⁶':6,'⁷':7,'⁸':8,'⁹':9};
/** One spelling for superscripts, fraction characters and mixed numbers: 2½, 11 ⅔ and 11 2/3 are sums. */
const norm=s=>s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/[−–—‐‑]/g,'-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g,m=>'^('+[...m].map(c=>SUP[c]).join('')+')').replace(new RegExp(`(\\d+)\\s*([${FRS}])`,'g'),(_,n,c)=>`(${n}+${FR[c]})`).replace(new RegExp(`[${FRS}]`,'g'),c=>FR[c])
  .replace(/(?<![\d.,^/])(\d+)\s+(\d+)\s*\/\s*(\d+)(?![\d.,])/g,(x,n,a,b)=>+a<+b?`(${n}+(${a}/${b}))`:x);
function lex(s,vars){
  s=norm(s).replace(/[·×∙⋅•]/g,'*').replace(/[÷:⁄∕]/g,'/').replace(/π/g,'pi').replace(/√/g,'sqrt').replace(/[ωΩ]/g,'w').replace(/°/g,/sin|cos|tan|exp|e\s*\^/i.test(s)?'°':'').replace(/\*?\s*[uU]\(t\)/g,'(1)').replace(/α/g,'a').replace(/\*\*/g,'^').replace(/[[{]/g,'(').replace(/[\]}]/g,')');
  const out=[],push=x=>out.push({...x,sp:i>0&&/\s/.test(s[i-1])});let i=0;
  while(i<s.length){
    const r=s.slice(i);let m;
    if(/^\s/.test(r)){i++;continue}
    if(m=r.match(/^(\d+([.,]\d+)?|[.]\d+)/)){push({k:'n',v:m[0].replace(',','.')});i+=m[0].length;continue}
    if(/^[-+*/^()|∠°]/.test(r)){push({k:r[0]});i++;continue}
    const w=NAMES.find(n=>r.toLowerCase().startsWith(n));
    if(w){push(w==='pi'?{k:'c',v:'pi'}:{k:'f',v:w});i+=w.length;continue}
    const c=r[0].toLowerCase(),v=[r[0],c,r[0].toUpperCase()].find(x=>vars.includes(x));
    if(v)push({k:'v',v});else if(c==='e'||c==='i'||c==='j')push({k:'c',v:c==='e'?'e':'j'});
    else throw new Bad(/[a-z]/.test(c)?`האות ${c==='w'?'ω':r[0]} לא מוכרת בשאלה הזו.${vars.length?` המשתנה כאן הוא ${vars.map(v=>v==='w'?'ω':v).join(', ')}.`:' התשובה היא מספר.'}`:`התו ${r[0]} לא מובן לי.`);
    i++;
  }
  return out;
}
/** tight: 1/2π is 1/(2π), while 1/2 e^x stays a half of e^x. wide: 1 reads e^-2x as e^(-2x), 2 reads e^-t/3 as e^(-t/3). check() tries every reading, and the preview shows the one that is used. */
export function parse(src,vars=[],tight=true,wide=false,open=true){
  const t=lex(src,vars);let p=0,bars=0;const at=k=>t[p]?.k===k,starts=()=>t[p]&&('ncvf('.includes(t[p].k)||t[p].k==='|'&&!bars);
  const need=(k,m)=>{if(!at(k))throw new Bad(m);p++};
  const sum=()=>{let a=prod();while(at('+')||at('-')){const o=t[p++].k;a={o,a,b:prod()}}return a};
  const sticks=()=>{const x=t[p];return x&&(x.k==='n'||x.k==='v'||x.k==='c'&&x.v!=='e'||x.k==='f'&&x.v==='sqrt'||open&&x.k==='('&&!x.sp)};
  const below=()=>{let a=unary();if(tight)while(sticks())a={o:'.',a,b:power()};return a};
  const prod=()=>{let a=unary();for(;;){if(at('*')||at('/')){const o=t[p++].k;a={o,a,b:o==='/'?below():unary()}}else if(starts())a={o:'.',a,b:power()};else return a}};
  const unary=()=>{if(at('-')){p++;return{o:'neg',a:unary()}}if(at('+')){p++;return unary()}return power()};
  // A variable that already appeared since q starts a new factor: e^3tt^2 is e^(3t)·t^2.
  const again=q=>t[p].k==='v'&&t.slice(q,p).some(x=>x.k==='v'&&x.v===t[p].v);
  const expo=()=>{if(at('-')){p++;return{o:'neg',a:expo()}}if(at('+'))p++;const q=p;let a=power();if(wide)for(;;){if(t[p]&&!again(q)&&!(t[p].sp&&a.o!=='n')&&(t[p].k==='n'||t[p].k==='v'||t[p].k==='c'&&t[p].v!=='e'))a={o:'.',a,b:power()};else if(wide===2&&(at('*')||at('/'))&&t[p+1]?.k!=='f'&&t[p+1]?.v!=='e'){const o=t[p++].k;a={o,a,b:power()}}else return a}return a};
  const power=()=>{let a=atom();if(at('°')){p++;a={o:'°',a}}if(at('∠')){p++;return{o:'∠',a,b:expo()}}if(at('^')){p++;const w=wide;if(!(a.o==='c'&&a.v==='e')||at('('))wide=0;const b=expo();wide=w;return{o:'^',a,b}}return a};
  // sin 2x takes the whole product, sqrt 2 takes one factor.
  const arg=f=>{if(at('(')||at('|')&&!bars)return atom();if(at('-')){p++;return{o:'neg',a:arg(f)}}if(f==='sqrt'){const a=atom();if(at('^')){p++;return{o:'^',a,b:expo()}}return a}const q=p;let a=power();if(f!=='sqrt')while(t[p]&&!again(q)&&'ncv'.includes(t[p].k)&&t[p].v!=='e')a={o:'.',a,b:power()};return a};
  const atom=()=>{const x=t[p++];if(!x)throw new Bad('הביטוי נקטע באמצע.');
    if(x.k==='n')return{o:'n',v:x.v};if(x.k==='c'||x.k==='v')return{o:x.k,v:x.v};
    if(x.k==='('){const b=bars;bars=0;const a=sum();bars=b;need(')','חסר סוגר סוגר.');return{o:'()',a}}
    if(x.k==='|'){bars++;const a=sum();need('|','חסר קו שני לערך המוחלט.');bars--;return{o:'f',f:'abs',a}}
    if(x.k==='f'){let e=null;if(at('^')&&x.v!=='sqrt'){p++;e=at('(')?atom():{o:'n',v:t[p]?.k==='n'?t[p++].v:(()=>{throw new Bad('אחרי ^ צריך מספר.')})()}}const a=arg(x.v),f={o:'f',f:x.v,a:a.o==='()'?a.a:a};return e?{o:'^',a:f,b:e}:f}
    throw new Bad(x.k===')'?'יש סוגר מיותר.':`הסימן ${x.k} במקום לא צפוי.`)};
  if(!t.length)throw new Bad('עוד לא נכתבה תשובה.');
  const a=sum();if(p<t.length)throw new Bad(t[p].k===')'?'יש סוגר מיותר.':'הביטוי לא מובן לי עד הסוף.');return a;
}
export function evaluate(n,env={}){
  const g=x=>evaluate(x,env);
  switch(n.o){case 'n':return C(+n.v);case 'c':return n.v==='pi'?C(Math.PI):n.v==='e'?C(Math.E):I;case 'v':return C(env[n.v]);
    case '()':return g(n.a);case '°':return mul(C(Math.PI/180),g(n.a));case '∠':return mul(g(n.a),exp(mul(C(0,Math.PI/180),g(n.b))));case 'neg':return neg(g(n.a));case '+':return add(g(n.a),g(n.b));case '-':return add(g(n.a),neg(g(n.b)));
    case '*':case '.':return mul(g(n.a),g(n.b));case '/':return div(g(n.a),g(n.b));
    case '^':return n.a.o==='c'&&n.a.v==='e'?exp(g(n.b)):pow(g(n.a),g(n.b));case 'f':return FN[n.f](g(n.a))}
}
const GREEK={w:'\\omega'},bare=n=>n.o==='()'?n.a:n;
export function toTex(n){
  switch(n.o){case 'n':return n.v;case 'c':return n.v==='pi'?'\\pi':n.v;case 'v':return GREEK[n.v]||n.v;case '()':return `\\left(${toTex(n.a)}\\right)`;case '°':return toTex(n.a)+'^{\\circ}';case 'neg':return '-'+toTex(n.a);
    case '+':case '-':return toTex(n.a)+n.o+toTex(n.b);case '*':return toTex(n.a)+'\\cdot '+toTex(n.b);case '.':return toTex(n.a)+(n.b.o==='n'?'\\cdot ':'\\,')+toTex(n.b);
    case '/':return `\\frac{${toTex(bare(n.a))}}{${toTex(bare(n.b))}}`;case '∠':return `${toTex(n.a)}\\angle ${toTex(bare(n.b))}^{\\circ}`;case '^':return `{${toTex(n.a)}}^{${toTex(bare(n.b))}}`;
    case 'f':return n.f==='sqrt'?`\\sqrt{${toTex(n.a)}}`:n.f==='abs'?`\\left|${toTex(n.a)}\\right|`:n.f==='exp'?`e^{${toTex(n.a)}}`:`\\${{sign:'operatorname{sign}',sgn:'operatorname{sign}'}[n.f]||n.f}\\left(${toTex(n.a)}\\right)`}
}
// Course answers are rounded to three digits, so half a percent is close enough for an expression and one percent for a number.
let T=5e-3;
const envs=f=>f.v?f.p.map(r=>Object.fromEntries(f.v.map((k,i)=>[k,r[i]]))):[{}];
const vals=(n,f)=>envs(f).map(e=>evaluate(n,e)),fine=u=>u.every(z=>isFinite(z.re)&&isFinite(z.im));
const same=(u,c,t=T)=>u.every((z,i)=>abs(add(z,neg(c[i])))<=t*Math.max(abs(c[i]),c.every(y=>abs(y)<1e-9)?1e-3:1e-6));
const P=Math.PI,RATIO=[[-1,'הגודל נכון, אבל הסימן הפוך. בדקו את כיוון הזרם ואת סימון המתח בשרטוט.'],[2,'יצא גדול פי $2$. בדקו את הגורם $\\frac12$, למשל בהספק של פאזורי שיא או באנרגיה.'],[.5,'יצא קטן פי $2$. בדקו אם נכנס גורם $\\frac12$ מיותר.'],[Math.SQRT2,'יצא גדול פי $\\sqrt2$. בדקו אם נדרש ערך יעיל (RMS) ולא שיא.'],[Math.SQRT1_2,'יצא קטן פי $\\sqrt2$. בדקו אם נדרש ערך שיא ולא ערך יעיל (RMS).'],[2*P,'יצא גדול פי $2\\pi$. בדקו את ההבדל בין $\\omega$ לבין $f$.'],[1/(2*P),'יצא קטן פי $2\\pi$. בדקו את ההבדל בין $\\omega$ לבין $f$.'],[1e3,'יצא גדול פי $1000$. בדקו את היחידות: מילי או קילו.'],[1e-3,'יצא קטן פי $1000$. בדקו את היחידות: מילי או קילו.'],[1e6,'יצא גדול פי מיליון. בדקו את היחידות: מיקרו.'],[1e-6,'יצא קטן פי מיליון. בדקו את היחידות: מיקרו.'],[P/180,'נראה שהזווית ברדיאנים. כאן מבקשים מעלות.']];
/** Angles in degrees: any full turn is the same angle, and half a degree is rounding. */
const turn=(a,b)=>{const d=((a.re-b.re)%360+540)%360-180;return Math.abs(a.im)<1e-9&&Math.abs(d)<=.6};
/* A number may come with its name, its unit, thousands separators or a power of ten: V = 319 mA, 2,163.5, 3e-3. */
const PRE={m:1e-3,'מילי':1e-3,'µ':1e-6,'μ':1e-6,u:1e-6,'מיקרו':1e-6,n:1e-9,p:1e-12,k:1e3,K:1e3,'קילו':1e3,M:1e6},
 UNIT={v:'V',vrms:'V',arms:'A',volt:'V',volts:'V',amp:'A',amps:'A',watt:'W',watts:'W',ohms:'Ω','שניות':'s','שניה':'s','שנייה':'s','שנ׳':'s',second:'s',seconds:'s',"שנ'":'s',hertz:'Hz',ampere:'A',amper:'A','v rms':'V','v_rms':'V','וואר':'VAR',degree:'°',degrees:'°','דציבל':'dB','וולט':'V',a:'A','אמפר':'A',w:'W','וואט':'W','ואט':'W',va:'VA',var:'VAR','ω':'Ω',ohm:'Ω','אוהם':'Ω',hz:'Hz','הרץ':'Hz',h:'H',f:'F',s:'s',sec:'s','rad/s':'rad/s','rad/sec':'rad/s',db:'dB','°':'°',deg:'°','מעלות':'°'},
 names=o=>Object.keys(o).sort((a,b)=>b.length-a.length).join('|'),NUM=RegExp(`^(.*[\\d)}\\]πij°.])\\s*(${names(PRE)})?\\s*(${names(UNIT)})$`,'i'),EXPR=/^(.*(?:[^\s*/^+-]\s+|[)}\]]))([mkµμ]?)([VAW])$/,BOX=RegExp(`\\s*\\[\\s*((?:${names(PRE)})?(?:${names(UNIT)}))\\s*\\]$`,'i'),
// Thousands: 2,163 and 2,163,760.5. A leading zero, or a group that is not three digits, is a decimal comma.
THOU=/(?<![\d.,])[1-9]\d{0,2}(,\d{3})+(\.\d+)?(?![\d,])/g;
/** {l: the ways to read the text, k: the factor of the unit, u: the unit}. */
function clean(src,f){
  if(!f.v?.length)src=src.replace(/\(\s*([^()\d]+?)\s*\)\s*$/,(x,y)=>UNIT[y.toLowerCase()]?' '+y:x);
  let s=norm(src.replace(/log_?(10|₁₀)(?=\s*[(|]|\s+[\d.])/gi,'log').replace(/(\d)\s*x\s*(?=10\s*[\^⁰¹²³⁴⁵⁶⁷⁸⁹⁻])/gi,'$1*').replace(/[º˚∘]/g,'°').replace(/\s*[,;]?\s*[([]?\s*(עבור|לכל|כאשר|for|when)?\s*(?:t\s*(?:>=|=>|[>≥])\s*[\d.]+|[\d.]+\s*(?:<=|[<≤])\s*t(?:\s*(?:<=|[<≤])\s*[\d.]+)?)\s*[)\]]?\s*\.?\s*$/i,'').replace(/^.*(?:(?<![<>])=(?![<>])|[≈~])/s,'')).trim().replace(/[.,;]$/,'').trim().replace(BOX,' $1'),k=1,u='';const num=!f.v?.length;let m=s.match(num?NUM:EXPR);
  if(num&&m&&UNIT[m[3].toLowerCase()]==='°'&&/∠|sin|cos|tan|e\s*\^/i.test(m[1]))m=null;
  if(m&&(num||!f.v.includes(m[3].toLowerCase()))){
    const id=UNIT[m[3].toLowerCase()],w=(f.l||'').match(/\\mathrm\s*\{?([^}$]+)|\\Omega/g)?.at(-1).replace(/\\mathrm|[\s{]/g,'').replace('\\Omega','Ω')||(f.deg?'°':/בשניות/.test(f.l||'')?'s':'');
    if(!w&&num&&'dB°'.includes(id))throw new Bad(`התשובה כאן היא לא ב${id==='°'?'מעלות':'־dB'}.`);
    if(w&&w!==id)throw new Bad(`כאן מבקשים את התשובה ב־${w==='°'?'מעלות':w}, ונכתב ${id==='°'?'מעלות':id}.`);
    s=m[1];k=PRE[m[2]]??PRE[m[2]?.toLowerCase()]??1;u=(m[2]||'')+id;
  }
  // In an expression 2e-3t may also mean 2e^(-3t), so only a plus sign or none makes it a power of ten there.
  if(num)s=s.replace(/(\d) (?=\d{3}(?!\d))/g,'$1').replace(/(\d)e([-+]?\d+)(?![\d.]*[a-z])/gi,'$1*10^($2)');else s=s.replace(/\/\s*(\d+(?:\.\d+)?)e(\+?\d+)(?![\d.])/gi,'/($1*10^($2))').replace(/(\d)e(\+?\d+)(?![\d.])/gi,'$1*10^($2)');
  const t=s.replace(THOU,x=>x.replaceAll(',',''));
  return {l:t,point:t===s||/,\d{3},/.test(s)?null:s,vague:!num&&/\de[-+]?\d/i.test(src),k,u};
}
const unitTex=u=>!u?'':u==='°'?'^{\\circ}':u.endsWith('Ω')?`\\,\\mathrm{${u.slice(0,-1).replace(/[µμ]/,'\\mu ')}}\\Omega`:`\\,\\mathrm{${u.replace(/[µμ]/,'\\mu ')}}`;
/** 3/2t and q/p t are read as a fraction times t. */
const loose=(l,V)=>RegExp(`${V.includes('s')?'\\d':'[\\da-z)]'}\\s*/\\s*\\d+(\\.\\d+)?\\s*[(${V.join('')}]|[a-z]\\s*/\\s*[a-z]\\s*[(${V.join('')}]`,'i').test(l);
/** How the text is understood, for the preview. */
export const show=(src,f)=>{const {l,u}=clean(src,f),V=f.v||[];return toTex(parse(l,V,!loose(l,V),1))+unitTex(u)};
/** Returns {ok,tex,hint,soft}. soft: a remark on the way it is written, not a mistake. Throws Bad when the text is not an expression. */
export function check(src,f){
  T=f.v?.length?5e-3:1e-2;
  const V=f.v||[],c=vals(parse(f.e,V,false),f),reads=[],{l,point,vague,k:K,u:U}=clean(src,f),val=n=>vals(n,f).map(z=>mul(C(K),z)),out=n=>toTex(n)+unitTex(U);
  const right=u=>fine(u)&&(same(u,c)||f.deg&&turn(u[0],c[0])||f.pm&&same(u,c.map(neg)));
  for(const [tight,wide,open] of (loose(l,V)?[[false,1],[true,1],[true,1,false],[false,0],[true,0],[true,0,false]]:[[true,1],[false,1],[true,1,false],[true,0],[false,0],[true,0,false]])){
    const n=parse(l,V,tight,wide,open),u=val(n);
    // 1/2(s+1) that is right only as 1/(2(s+1)) is not what the preview showed.
    if(right(u))return tight&&reads.length&&loose(l,V)?{ok:false,soft:true,tex:out(reads[0].n),hint:'כתבו את כל המכנה בסוגריים, למשל $1/(2(s+1))$. בלי סוגריים השבר מכפיל את מה שאחריו.'}:{ok:true,tex:out(n)};
    reads.push({n,u});
  }
  const {n,u}=reads[0],say=(h,m=n,soft)=>({ok:false,tex:out(m),hint:h,soft});
  if(point&&right(val(parse(point,V))))return say('הפסיק נקרא כאן כמפריד אלפים. אם התכוונתם לשבר עשרוני, כתבו נקודה, למשל $1.234$.',n,true);
  if(/\^\s*[-+]?[^()]*[*/]/.test(l))for(const [a,b] of [[true,true],[true,false],[false,true]]){const m=parse(l,V,a,2,b),w=val(m);if(fine(w)&&same(w,c))return say('כתבו את כל המעריך בסוגריים, למשל $e^{(-t/2)}$. בלי סוגריים החילוק והכפל לא נכנסים למעריך.',n,true)}
  const round=l.replace(/(log)\s*(\d*\.?\d+\s*\/\s*\d*\.?\d+)/gi,'$1($2)').replace(/(√|sqrt)\s*(1\s*\/\s*\d*\.?\d+)/gi,'$1($2)').replace(/(sin|cos|tan)\s*(\d*\.?\d*\s*\*?\s*[a-z]\s*\/\s*\d+|\d*\.?\d+\s*\*\s*[a-z])/gi,'$1($2)');
  if(round!==l){const m=parse(round,V),w=val(m);if(fine(w)&&same(w,c))return say('כתבו את מה שבתוך הפונקציה בסוגריים, למשל '+(/log|√|sqrt/i.test(l)?'$\\log(8/21)$ או $\\sqrt{(1/2)}$':'$\\cos(2t)$')+'.',n,true)}
  if(!fine(u))return say('הביטוי לא מוגדר באחת הנקודות שבדקתי. בדקו חלוקה באפס.');
  for(const [e,h] of f.h||[]){const w=vals(parse(e,V,false),f),m=reads.find(x=>fine(x.u)&&same(x.u,w));if(m)return say(h,m.n)}
  if(vague)return say('לא ברור אם ה־$e$ כאן הוא חזקה של 10 או הבסיס $e$. כתבו $10^{3}$ או $e^{(-3t)}$.',n,true);
  if(reads.some(x=>fine(x.u)&&same(x.u,c,4e-2)))return say('קרוב מאוד, אבל לא מדויק. כתבו ביטוי מדויק או יותר ספרות.',n,true);
  if(c.some(z=>abs(z)<1e-9))return say(null);
  for(const [k,h] of RATIO)if(same(u,c.map(z=>mul(C(k),z))))return say(h);
  if(c.some(z=>Math.abs(z.im)>1e-6)&&same(u,c.map(z=>C(z.re,-z.im))))return say('הסימן של $j$ הפוך. בדקו: סליל הוא $+j\\omega L$ וקבל הוא $\\frac1{j\\omega C}=-\\frac j{\\omega C}$.');
  if(same(u,c.map(z=>mul(z,z))))return say('נראה שזה הריבוע של התשובה. נשאר להוציא שורש.');
  if(same(mulAll(u),c))return say('נראה שהוצאתם שורש אחד מיותר.');
  if(f.v?.length===1){const o={...f,p:f.p.map(q=>q.map(y=>-y))};const m=vals(n,o);if(fine(m)&&same(m,c))return say('זו התשובה אחרי החלפת $'+(GREEK[f.v[0]]||f.v[0])+'$ בנגדי שלו. בדקו את סימן ההזזה או השיקוף.')}
  if(f.v&&!c.every(z=>abs(add(z,neg(c[0])))<1e-6)){const d=add(u[0],neg(c[0]));if(u.every((z,i)=>abs(add(add(z,neg(c[i])),neg(d)))<1e-6))return say('ההבדל הוא קבוע. בדקו את האיבר הקבוע.');const q=div(u[0],c[0]);if(same(u,c.map(z=>mul(q,z))))return say('התלות במשתנה נכונה, אבל הגורם הקבוע שגוי.')}
  return say(null);
}
const mulAll=u=>u.map(z=>mul(z,z));
