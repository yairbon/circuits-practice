// Static figures of the question pack, drawn as SVG from sampled points.
import {rich,esc} from './math.js';
const W=640,H=262,B=36;
export function fig(f){
  if(!f)return '';
  const X=v=>((v-f.x[0])/(f.x[1]-f.x[0])*W).toFixed(1),Y=v=>(H-B-(v-f.y[0])/(f.y[1]-f.y[0])*(H-B-8)).toFixed(1);
  const path=p=>{let d='';for(let i=0;i<p.length;i+=2)d+=(i?'L':'M')+X(p[i])+' '+Y(p[i+1]);return d};
  // An impulse: the head of the arrow sits at its height.
  const head=([x,,,y])=>{const k=y>0?1:-1,a=+X(x),b=+Y(y);return `<path class="c-g" d="M${a-9} ${b+14*k}L${a} ${b}L${a+9} ${b+14*k}"/>`};
  return `<figure class="fig"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="גרף מלווה לפתרון" direction="ltr">${f.xt.map(([v,l])=>`<path class="gr" d="M${X(v)} 4V${H-B}"/><text x="${Math.min(Math.max(+X(v),20),W-24)}" y="${H-8}">${esc(l)}</text>`).join('')}<path class="ax" d="M0 ${Y(0)}H${W}"/>${f.c.map(l=>`<path class="c-${esc(l.s)}" d="${path(l.p)}"/>${l.a?head(l.p):''}`).join('')}${f.d.map(([x,y,t])=>`<circle class="d-${esc(t)}" cx="${X(x)}" cy="${Y(y)}" r="${t==='m'?6.5:5}"/>`).join('')}</svg><figcaption class="box">${rich(f.cap)}</figcaption></figure>`;
}
