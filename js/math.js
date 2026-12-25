// Text with $inline$, $$display$$ and **bold**. Every formula sits in its own dir="ltr" box.
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function tex(s,display=false){
  try{return window.katex.renderToString(s,{displayMode:display,throwOnError:true,strict:'ignore',output:'htmlAndMathml'})}
  catch{return `<code>${esc(s)}</code>`}
}
export function rich(s){
  return String(s??'').split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/).map((p,i)=>{
    if(i%2) return p.startsWith('$$')?`<span class="md" dir="ltr" tabindex="0" data-t="${esc(p.slice(2,-2))}">${tex(p.slice(2,-2),true)}</span>`:`<span class="m" dir="ltr">${tex(p.slice(1,-1).replace(/,\s*(?=\\(?:[ ;]|quad))/g,',\\allowbreak'))}</span>`;
    return (i?esc(p).replace(/^[.,:;!?)\]]/,'\u2060$&'):esc(p)).replace(/(\S) +(?=\*\*(?:[א-ו]|\d)\.)/g,'$1\n').replace(/^ (?=\*\*(?:[א-ו]|\d)\.)/,i?'\n':'').replace(/\n/g,'<br>');
  }).join('').replace(/\*\*([\s\S]+?)\*\*/g,'<b>$1</b>');
}
/** Solution text for a narrow screen: one sentence per line, and a formula that is a calculation of its own gets its own line. */
const seen=s=>s.replace(/\\(frac|sqrt|left|right|overline|text|mathrm|operatorname|mathbb|hat|tilde|bar|quad|,|!)(?![a-zA-Z])/g,'').replace(/\\[a-zA-Z]+/g,'x').replace(/[{}_^\s\\&]/g,'').length;
export function para(s){
  const L=[];let cur='',lift='';const end=()=>{if(cur.trim())L.push(cur.trim());cur=''};
  String(s??'').split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/).forEach((p,i)=>{
    if(i%2){
      if(p.startsWith('$$')){cur+=p;end();return}
      const m=p.slice(1,-1);
      if((cur.match(/\*\*/g)||[]).length%2===0&&((m.match(/=/g)||[]).length>1&&seen(m)>14||seen(m)>34)){lift=m;return}
      cur+=p;return}
    if(lift){const [,c]=p.match(/^([.,:;]?)/);cur+=`$$${lift}${c}$$`;end();lift='';p=p.slice(c.length)}
    p.split(/(?<=(?:^|[^.])\.)\s+(?=\S|$)|\n/).forEach((t,j)=>{if(j)end();cur+=t})
  });
  if(lift)cur+=`$$${lift}$$`;end();
  return L.map(x=>`<p class="ln">${rich(x)}</p>`).join('');
}
const toks=s=>s.match(/\\[a-zA-Z]+|\\[\s\S]|[\s\S]/g)||[];
const OPEN=['{','\\left','\\begin'],CLOSE=['}','\\right','\\end'],ARROW=['\\Longrightarrow','\\Rightarrow','\\implies'],REL=['=','\\le','\\ge','\\sim','\\xrightarrow'];
/** Rewrites a formula that is too wide as short lines: a new line before each further "=", at level 2 also between terms of a long sum, and at level 3 also inside one pair of large brackets. */
export function lines(t,level=1){
  const m=t.match(/^\s*\\begin\{aligned\}([\s\S]*)\\end\{aligned\}([\s\S]*)$/),body=m&&!m[1].includes('\\begin{aligned}')?m[1]+m[2]:t;
  const size=s=>s.replace(/\\[a-zA-Z]+|[{}_^\s]/g,'x').length,out=[];let cur='',d=0,par=0,rel=0,cont=false,last='',big=false,par1=0;
  const push=(next)=>{if(cur.trim())out.push([cont,cur]);cur='';cont=next;last=''};
  for(const k of toks(body)){
    if(level>2&&d===1&&big&&(k==='+'||k==='-')&&!par1&&last&&!/^(\\left|[[(=+-])$/.test(last)&&size(cur)>18){cur+='\\right.';push(true);cur='\\left.'}
    if(d===1&&big)par1+=k==='('||k==='['?1:k===')'||k===']'?-1:0;
    if(k==='\\left'&&!d){big=true;par1=-1}
    if(OPEN.includes(k))d++;else if(CLOSE.includes(k)){d--;if(!d)big=false}
    else if(!d){
      if(k==='('||k==='[')par++;else if(k===')'||k===']')par=Math.max(0,par-1);
      if(k==='\\\\'){push(false);rel=0;par=0;continue}
      if((k==='\\quad'||k==='\\ ')&&(last===','||last===';')&&!par){push(false);rel=0;continue}
      if(k==='&'){if(!cur.trim())cont=true;continue}
      if(k==='\\qquad'||ARROW.includes(k)){push(false);rel=0;if(k==='\\qquad')continue}
      else if(REL.includes(k)){if(cur.replace(/\\quad|\s/g,'')&&(rel||cont||level>1&&size(cur)>12))push(true);rel++}
      else if(level>1&&!par&&(k==='+'||k==='-')&&last&&!REL.includes(last)&&size(cur)>(level>2?7:14))push(true);
    }
    cur+=k;if(k.trim()&&k!=='\\quad')last=k;
  }
  push(false);
  return `\\begin{aligned}${out.map(([c,s])=>'&'+(c?'\\quad ':'')+s.replace(/^(\\ |\s|\\quad(?![a-zA-Z]))+|(\\ |\s|\\quad(?![a-zA-Z]))+$/g,'')).join('\\\\[4pt]')}\\end{aligned}`;
}
/** A list such as R_1=15, R_2=12 breaks after a comma, never between a name and its value. */
function items(h,W){
  const l=[[]];for(const b of [...h.children]){l.at(-1).push(b);if(/,[\s\u200b]*$/.test(b.textContent))l.push([])}
  if(l.length<2)return;
  for(const g of l)if(g.length>1){const s=document.createElement('span');s.className='held';g[0].before(s);s.append(...g);if(s.getBoundingClientRect().width>W)s.replaceWith(...g)}
}
/** A line may break between terms, but not inside open parentheses, unless the parentheses alone are wider than the line. */
function hold(m,W){
  const h=m.querySelector('.katex-html');if(!h||h.dataset.held)return;h.dataset.held=1;items(h,W);let d=0,run=null,last=null;
  for(const b of [...h.children]){
    if(d>0&&!run){run=document.createElement('span');run.className='held';last.before(run);run.append(last)}
    if(run)run.append(b);
    for(const c of b.textContent)d+=c==='('||c==='['?1:c===')'||c===']'?-1:0;
    if(d<=0){d=0;run=null}last=b}
  for(const r of h.querySelectorAll('.held'))if(r.getBoundingClientRect().width>W)r.replaceWith(...r.childNodes);
}
/** Marks formulas wider than their container so they scroll instead of stretching the page. */
export function fitMath(root){
  // Reading and writing alternate in whole passes: one layout per pass, not one per formula.
  const width=m=>m.getBoundingClientRect().width;let l=[...root.querySelectorAll('.m')];
  for(const m of l){m.classList.remove('long');if(m.style.fontSize)m.style.fontSize=''}
  l=l.map(m=>({m,W:m.closest('.box,.opt>span:last-child,summary>span:last-child,td,p,h1,h2,h3,h4,div')?.clientWidth})).filter(x=>x.W);
  // Short formulas stay on one line; a long one may break between terms, and scrolls only if one term is too wide.
  for(const x of l)x.m.classList.add('nb');
  for(const x of l)x.w=width(x.m);
  for(const x of l)if(x.w>x.W*.6){x.m.classList.remove('nb');if(x.w>x.W||x.m.textContent.includes(','))hold(x.m,x.W)}
  for(const x of l)x.w=width(x.m);
  l=l.filter(x=>x.w>x.W);
  for(const x of l)x.m.style.fontSize=`${Math.max(76,Math.floor(97*x.W/x.w))}%`;
  for(const x of l)x.w=width(x.m);
  for(const x of l)if(x.w>x.W)x.m.classList.add('long');
  // Formulas inside a closed part have no width yet; they are fitted when it opens.
  for(const m of [...root.querySelectorAll('.md')].filter(m=>m.clientWidth)){
    const w=m.dataset.t?m.clientWidth:0,wide=()=>m.scrollWidth>m.clientWidth+2;
    if(m.dataset.w&&+m.dataset.w!==w){m.innerHTML=tex(m.dataset.t,true);m.style.fontSize='';delete m.dataset.w}
    if(w&&!m.dataset.w&&wide())for(const l of [1,2,3]){const h=tex(lines(m.dataset.t,l),true);if(h.startsWith('<code'))break;m.innerHTML=h;m.dataset.w=w;if(!wide())break}
    // what is still slightly too wide shrinks a little; only the widest formulas are left to scroll
    if(w&&m.dataset.w&&!m.style.fontSize&&wide())m.style.fontSize=`${Math.max(76,Math.floor(97*w/m.scrollWidth))}%`;
    const f=()=>{m.classList.toggle('long',m.scrollWidth>m.clientWidth+2);m.classList.toggle('end',m.scrollLeft+m.clientWidth>=m.scrollWidth-4)};
    f();m.onscroll=f;
  }
}
