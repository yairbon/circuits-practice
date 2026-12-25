// Reads a drawn circuit as a network: nodes, branches and meshes, the equations of each method, and the solution. Resistive circuits only.
import {parts} from './circ.js';
const EPS=1e-9,key=p=>p[0].toFixed(3)+','+p[1].toFixed(3);
export const num=s=>{const m=String(s).match(/^(-?[\d.]+)(?:\/([\d.]+))?$/);return m?+m[1]/(m[2]?+m[2]:1):NaN};
/** A number for a formula: quarters and halves as fractions, everything else with up to four digits. */
export const nt=v=>{const a=Math.abs(v),f={.25:'\\tfrac14',.5:'\\tfrac12',.75:'\\tfrac34'}[a];return (v<0?'-':'')+(f||String(+a.toPrecision(a>=1000?5:4)))};
/** Solves A x = z. Returns null when there is no single solution. */
export function gauss(A,z){
  const n=A.length,M=A.map((r,i)=>[...r,z[i]]),big=Math.max(1e-30,...A.flat().map(Math.abs));
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;if(Math.abs(M[p][c])<big*1e-11)return null;[M[c],M[p]]=[M[p],M[c]];
    for(let r=0;r<n;r++)if(r!==c&&M[r][c]){const f=M[r][c]/M[c][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}
  return M.map((r,i)=>r[n]/r[i]);
}
const onSeg=(p,a,b)=>{const c=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),d=(p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]);return Math.abs(c)<1e-6&&d>-1e-6&&d<(b[0]-a[0])**2+(b[1]-a[1])**2+1e-6};
export class Net{
  constructor(src){
    this.src=src;const P=this.parts=parts(src);
    this.els=P.map((p,i)=>({...p,i})).filter(p=>'RVBIEG'.includes(p.k)).map(p=>{
      const e={i:p.i,k:p.k==='B'?'V':p.k,a:p.a,b:p.b,name:p.name,t:p.t};
      if('EG'.includes(p.k)){const m=p.val.match(/^(.+)\*([iv]):(\w+)$/),l=p.t.match(/^([\d.]*)(.*)$/);e.g=num(m[1]);e.of=m[2];e.ref=m[3];e.lab=l[1]?+l[1]:1;e.sym=l[2]}else e.val=num(p.val);return e});
    this.by=Object.fromEntries(this.els.filter(e=>e.name).map(e=>[e.name,e]));
    const pts=new Map(),add=p=>pts.set(key(p),p);for(const p of P)if('RVBIEGWXO'.includes(p.k)){add(p.a);if(p.b)add(p.b)}
    // wires, cut where anything touches them
    this.wires=[];for(const p of P)if('WX'.includes(p.k)){const on=[...pts.values()].filter(q=>onSeg(q,p.a,p.b)).sort((x,y)=>Math.hypot(x[0]-p.a[0],x[1]-p.a[1])-Math.hypot(y[0]-p.a[0],y[1]-p.a[1]));for(let i=1;i<on.length;i++)this.wires.push([on[i-1],on[i]])}
    const up=new Map([...pts.keys()].map(k=>[k,k])),f=k=>{while(up.get(k)!==k)k=up.get(k);return k};for(const [a,b] of this.wires)up.set(f(key(a)),f(key(b)));
    this.pts=pts;this.find=f;
    const g=P.find(p=>p.k==='K');this.ground=g?this.at(g.a):null;
    for(const e of this.els){e.na=f(key(e.a));e.nb=f(key(e.b))}
    this.nodes=[...new Set(this.els.flatMap(e=>[e.na,e.nb]))];
    this.ground??=this.nodes.map(n=>[n,Math.min(...this.points(n).map(p=>p[1])),this.degree(n)]).sort((a,b)=>a[1]-b[1]||b[2]-a[2])[0][0];
  }
  /** The electrical node at a drawn point, also in the middle of a wire. */
  at(p){const k=key(p);if(this.pts.has(k))return this.find(k);const w=this.wires.find(([a,b])=>onSeg(p,a,b));return w?this.find(key(w[0])):null}
  points(n){return [...this.pts].filter(([k])=>this.find(k)===n).map(([,p])=>p)}
  degree(n){return this.els.reduce((s,e)=>s+(e.na===n)+(e.nb===n),0)}
  /** Node voltages and element currents (first point to second). o.val: values by element index, o.off: zeroed sources, o.as: elements replaced for the moment, such as a load by an open circuit. */
  solve(o={}){
    const E=o.as?this.els.map(e=>o.as[e.i]?{...e,...o.as[e.i]}:e):this.els,N=this.nodes,n=N.length,m=E.length,ix=new Map(N.map((k,i)=>[k,i])),A=[],z=[],row=()=>{const r=Array(n+m).fill(0);A.push(r);z.push(0);return r};
    for(const k of N){if(k===this.ground){row()[ix.get(k)]=1;continue}const r=row();E.forEach((e,j)=>{if(e.na===k)r[n+j]+=1;if(e.nb===k)r[n+j]-=1})}
    E.forEach((e,j)=>{const r=row(),a=ix.get(e.na),b=ix.get(e.nb),v=o.off?.has(e.i)?0:o.val?.[e.i]??e.val;
      if(e.k==='R'){r[a]+=1;r[b]-=1;r[n+j]-=v}else if(e.k==='V'){r[a]+=1;r[b]-=1;z[z.length-1]=v}else if(e.k==='I'){r[n+j]=1;z[z.length-1]=v}
      else{const q=E.findIndex(x=>x.name===e.ref);if(e.k==='E'){r[a]+=1;r[b]-=1}else r[n+j]+=1;if(e.of==='i')r[n+q]-=e.g;else{r[ix.get(E[q].na)]-=e.g;r[ix.get(E[q].nb)]+=e.g}}});
    const x=gauss(A,z);if(!x)return null;
    const v=new Map(N.map((k,i)=>[k,x[i]])),i={};E.forEach((e,j)=>i[e.i]=x[n+j]);
    return {v,i,V:e=>v.get(e.na)-v.get(e.nb),I:e=>i[e.i]};
  }
  /** Chains of elements between the nodes that matter. */
  branches(keep){
    const K=new Set(keep),seen=new Set(),out=[];
    for(const s of K)for(const e0 of this.els){if(seen.has(e0.i)||e0.na!==s&&e0.nb!==s)continue;
      const L=[];let e=e0,at=s;for(;;){seen.add(e.i);const d=e.na===at?1:-1;L.push({e,d});at=d>0?e.nb:e.na;if(K.has(at))break;const x=this.els.find(y=>!seen.has(y.i)&&(y.na===at||y.nb===at));if(!x)break;e=x}
      out.push({a:s,b:at,L,R:L.reduce((q,{e})=>q+(e.k==='R'?e.val:0),0),src:L.find(({e})=>'IG'.includes(e.k)),emf:L.filter(({e})=>'VE'.includes(e.k))})}
    return out;
  }
  /** The windows of the drawing, each one walked clockwise. */
  meshes(){
    let ed=[...this.els.map(e=>({a:key(e.a),b:key(e.b),e})),...this.wires.map(([a,b])=>({a:key(a),b:key(b)}))];
    for(;;){const c={};for(const x of ed){c[x.a]=(c[x.a]||0)+1;c[x.b]=(c[x.b]||0)+1}const y=ed.filter(x=>c[x.a]>1&&c[x.b]>1);if(y.length===ed.length)break;ed=y}
    const H=ed.flatMap(x=>{const p={u:x.a,v:x.b,e:x.e,d:1},q={u:x.b,v:x.a,e:x.e,d:-1};p.tw=q;q.tw=p;return [p,q]}),P=k=>this.pts.get(k),ang=h=>Math.atan2(P(h.v)[1]-P(h.u)[1],P(h.v)[0]-P(h.u)[0]);
    for(const h of H){const back=ang(h.tw);let best=null,bd=9;for(const g of H)if(g.u===h.v&&g!==h.tw){const d=((ang(g)-back)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)||2*Math.PI;if(d<bd){bd=d;best=g}}h.next=best||h.tw}
    const F=[];for(const h of H)if(!h.f){const f={h:[]};let g=h;while(!g.f){g.f=f;f.h.push(g);g=g.next}f.poly=f.h.map(x=>P(x.u));f.area=f.poly.reduce((s,p,i)=>{const q=f.poly[(i+1)%f.poly.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;F.push(f)}
    return F.filter(f=>f.area<-EPS);
  }
  /** Current in every drawn line, wires included, so that it can be shown moving. */
  flow(sol){
    const E=this.els.map(e=>({a:e.a,b:e.b,i:sol.i[e.i],e})),out=[...E];
    for(const n of this.nodes){const W=this.wires.filter(([a])=>this.find(key(a))===n);if(!W.length)continue;
      const K=[...new Set(W.flat().map(key))],ix=new Map(K.map((k,i)=>[k,i])),A=K.map(()=>K.map(()=>0)),z=K.map(()=>0);
      for(const [a,b] of W){const i=ix.get(key(a)),j=ix.get(key(b)),g=1/Math.hypot(a[0]-b[0],a[1]-b[1]);A[i][i]+=g;A[j][j]+=g;A[i][j]-=g;A[j][i]-=g}
      for(const e of E){const i=ix.get(key(e.a)),j=ix.get(key(e.b));if(i!=null)z[i]-=e.i;if(j!=null)z[j]+=e.i}
      A[0]=K.map((_,i)=>+!i);z[0]=0;const v=gauss(A,z);if(v)for(const [a,b] of W)out.push({a,b,i:(v[ix.get(key(a))]-v[ix.get(key(b))])/Math.hypot(a[0]-b[0],a[1]-b[1])})}
    return out;
  }
}
/* A linear expression is {name:coefficient, 1:constant}. */
const plus=(l,m,s=1)=>{for(const k in m)l[k]=(l[k]||0)+s*m[k];return l};
/** Which control quantities the dependent sources use: symbol, element, and the sign between the drawn arrow and the element. */
const controls=N=>{const o={};for(const e of N.els)if('EG'.includes(e.k))o[e.sym]={sym:e.sym,of:e.of,el:N.by[e.ref],s:e.g/e.lab};return Object.values(o)};
const amp=e=>e.k==='I'||e.k==='V'?{tex:nt(Math.abs(e.val)),neg:e.val<0,x:{1:e.val}}:{tex:(e.lab===1?'':nt(e.lab))+e.sym,x:{[e.sym]:e.lab}};
const sum=l=>{const k=l.findIndex(t=>t[0]>0);return (k>0?[l[k],...l.slice(0,k),...l.slice(k+1)]:l).map(([s,t],i)=>(s<0?'-':i?'+':'')+t).join('')};
/** Voltage over resistance. Dividing by one is not written. */
const over=(t,R)=>R===1?(/.[+-]/.test(t)?`(${t})`:t):`\\frac{${t}}{${nt(R).replace(/\\tfrac(\d)(\d)/,'$1/$2')}}`;
const units=l=>({unknown:[...new Set(l.flatMap(q=>Object.keys(q.x)).filter(k=>k!=='1'))]});
function finish(eqs,extra){
  const names=units(eqs).unknown,x=names.length===eqs.length?gauss(eqs.map(q=>names.map(n=>q.x[n]||0)),eqs.map(q=>-(q.x[1]||0))):null;
  return {...extra,eqs,names,sol:x&&Object.fromEntries(names.map((n,i)=>[n,x[i]]))};
}
/** Node voltages. names: [[symbol,x,y],...]. ref: the reference node. Every equation is "sum of terms = 0". */
export function nodal(N,names,ref=N.ground){
  const nm=new Map(names.map(([s,x,y])=>[N.at([x,y]),s])),keep=N.nodes.filter(n=>N.degree(n)>2||nm.has(n));
  if(ref!==N.ground)nm.set(N.ground,'v_0');nm.delete(ref);
  const B=N.branches(keep),V=n=>n===ref?{}:{[nm.get(n)]:1},grp=new Map(keep.map(k=>[k,k])),f=k=>{while(grp.get(k)!==k)k=grp.get(k);return k};
  const ideal=B.filter(b=>!b.src&&b.R<EPS&&b.a!==b.b),rel=[];
  for(const b of ideal){const x=f(b.a),y=f(b.b);if(x===y)continue;grp.set(x,y);rel.push(b)}
  const drop=b=>{const x={},t=[];for(const {e,d} of b.emf){const m=amp(e);plus(x,m.x,d);t.push([m.neg?-d:d,m.tex])}return{x,t}};
  const volt=(a,b)=>[...(a===ref?[]:[[1,nm.get(a)]]),...(b===ref?[]:[[-1,nm.get(b)]])];
  const eqs=[];
  for(const b of rel){const {x,t}=drop(b),pos=b.a===ref?false:b.b===ref||t[0][0]>0||t.length>1,[p,q]=pos?[b.a,b.b]:[b.b,b.a];eqs.push({kind:p===ref||q===ref?'known':'super',els:b.L.map(l=>l.e.i),nodes:[b.a,b.b],lhs:sum(volt(p,q)),rhs:sum(pos?t:t.map(([s,u])=>[-s,u])),x:plus(plus(plus({},V(b.a)),V(b.b),-1),x,-1)})}
  const G=[...new Set(keep.map(f))].filter(g=>g!==f(ref)).map(g=>keep.filter(k=>f(k)===g));
  G.sort((a,b)=>names.findIndex(n=>n[0]===nm.get(a[0]))-names.findIndex(n=>n[0]===nm.get(b[0])));
  for(const g of G){const T=[],x={};
    for(const n of [...g].sort((a,b)=>String(nm.get(a)).localeCompare(nm.get(b))))for(const b of B)for(const s of b.a===n?[1]:b.b===n?[-1]:[]){const o=s>0?b.b:b.a;if(ideal.includes(b)||g.includes(o))continue;const els=b.L.map(l=>l.e.i),first=(s>0?b.L[0]:b.L.at(-1)).e.i;
      if(b.src){const m=amp(b.src.e),d=b.src.d*s;plus(x,m.x,d);T.push({s:m.neg?-d:d,tex:m.tex,els,first,node:n,kind:d>0?'out':'in',dep:b.src.e.k==='G',R:b.R})}
      else{const D=drop(b),t=[...volt(n,o),...D.t.map(([q,u])=>[-s*q,u])];plus(x,plus(plus(plus({},V(n)),V(o),-1),D.x,-s),1/b.R);T.push({s:1,tex:over(sum(t),b.R),els,first,node:n,kind:'r',to:o===ref?null:nm.get(o),emf:b.emf.length,R:b.R})}}
    T.sort((a,b)=>(a.kind!=='r')-(b.kind!=='r'));eqs.push({kind:'kcl',nodes:g,T,x})}
  for(const c of controls(N)){const b=B.find(b=>b.L.some(l=>l.e===c.el)),d=b.L.find(l=>l.e===c.el).d*c.s,D=drop(b),[p,q,s]=d>0?[b.a,b.b,1]:[b.b,b.a,-1],i=plus(plus(plus({},V(p)),V(q),-1),D.x,-s),t=sum([...volt(p,q),...D.t.map(([w,u])=>[-s*w,u])]);
    eqs.push({kind:'ctl',els:[c.el.i],lhs:c.sym,rhs:c.of==='v'&&b.L.length===1?t:over(t,b.R),x:plus({[c.sym]:-1},i,c.of==='v'?c.el.val/b.R:1/b.R)})}
  return finish(eqs,{ref,keep,nm,branches:B,groups:G});
}
const inside=(p,L)=>{let c=false;for(let i=0,j=L.length-1;i<L.length;j=i++)if((L[i][1]>p[1])!==(L[j][1]>p[1])&&p[0]<(L[j][0]-L[i][0])*(p[1]-L[i][1])/(L[j][1]-L[i][1])+L[i][0])c=!c;return c};
/** Mesh currents, all clockwise. names: [[symbol,x,y],...] with a point inside each window. */
export function mesh(N,names){
  const F=N.meshes();for(const [s,x,y] of names){const f=F.find(q=>inside([x,y],q.poly));if(f){f.name=s;f.mid=[x,y]}}
  F.sort((a,b)=>names.findIndex(n=>n[0]===a.name)-names.findIndex(n=>n[0]===b.name));
  // which window sees each element forwards, and which backwards
  const side=new Map(N.els.map(e=>[e.i,[null,null]]));for(const f of F)for(const h of f.h)if(h.e)side.get(h.e.i)[h.d>0?0:1]=f;
  const cur=e=>{const [p,q]=side.get(e.i);return plus(p?{[p.name]:1}:{},q?{[q.name]:1}:{},-1)},ctex=(p,q)=>sum([...(p?[[1,p.name]]:[]),...(q?[[-1,q.name]]:[])]);
  const OUT={name:''},grp=new Map([...F,OUT].map(f=>[f,f])),g=f=>{while(grp.get(f)!==f)f=grp.get(f);return f},eqs=[];
  for(const e of N.els)if('IG'.includes(e.k)){const [p,q]=side.get(e.i).map(f=>f||OUT);if(g(p)===g(q))continue;grp.set(g(p),g(q));const m=amp(e),fl=p===OUT||m.neg,[a,b]=fl?[q,p]:[p,q],t=(fl?-1:1)*(m.neg?-1:1);
    eqs.push({kind:p===OUT||q===OUT?'known':'super',els:[e.i],F:[p,q].filter(f=>f!==OUT),lhs:ctex(a===OUT?null:a,b===OUT?null:b),rhs:(t<0?'-':'')+m.tex,x:plus(cur(e),m.x,-1)})}
  const G=[...new Set(F.map(g))].filter(x=>x!==g(OUT)).map(x=>F.filter(f=>g(f)===x));
  G.sort((a,b)=>F.indexOf(a[0])-F.indexOf(b[0]));
  for(const L of G){const S=new Set(L),st=L.flatMap(f=>f.h).find(h=>!S.has(h.tw.f)),walk=[];let h=st;do{walk.push(h);h=h.next;while(S.has(h.tw.f)&&h!==st)h=h.tw.next}while(h!==st);
    const T=[],x={};for(const h of walk)if(h.e){const e=h.e,o=side.get(e.i)[h.d>0?1:0];
      if(e.k==='R'){plus(x,plus({[h.f.name]:1},o?{[o.name]:1}:{},-1),e.val);T.push({s:1,tex:o?`${e.val===1?'':nt(e.val)}(${h.f.name}-${o.name})`:(e.val===1?'':nt(e.val))+h.f.name,els:[e.i],first:e.i,h,kind:'r',f:h.f.name,to:o?.name,R:e.val})}
      else{const m=amp(e),d=h.d;plus(x,m.x,d);T.push({s:m.neg?-d:d,tex:m.tex,els:[e.i],first:e.i,h,kind:d>0?'out':'in',dep:e.k==='E'})}}
    eqs.push({kind:'kvl',F:L,T,x,walk})}
  for(const c of controls(N)){const [p,q]=c.s>0?side.get(c.el.i):[...side.get(c.el.i)].reverse(),i=ctex(p,q),k=c.of==='v'?c.el.val:1;eqs.push({kind:'ctl',els:[c.el.i],lhs:c.sym,rhs:k===1?i:`${nt(k)}(${i})`,x:plus({[c.sym]:-1},cur(c.el),Math.sign(c.s)*k)})}
  return finish(eqs,{F,groups:G,side,cur,ctex});
}
