// Draws a circuit from a short text. One element per ";": TYPE x1,y1 x2,y2 label [=value] [@name]. The y axis points up.
// W wire, R C L, Z box, V source (+ at the first point), B battery, I current source (first to second point), E and G controlled sources,
// S open switch, X closed switch, A current arrow, P voltage marks (+ at the first point), N dot, O open terminal, T text, K ground.
import {esc} from './math.js';
const U=62,F=19;
/** a_1 and a_{12} become subscripts. A "/" fraction stays on one line. */
export const label=s=>esc(s).replace(/_\{([^}]*)\}|_(out|in|sc|[A-Za-z0-9])/g,(_,a,b)=>`<tspan dy="5" font-size="14">${a||b}</tspan><tspan dy="-5">\u200b</tspan>`);
export function parts(src){
  return src.split(';').map(s=>s.trim()).filter(Boolean).map(s=>{
    const m=s.match(/^([A-Z])\s+(-?[\d.]+),(-?[\d.]+)(?:\s+(-?[\d.]+),(-?[\d.]+))?\s*(.*)$/);if(!m)throw Error('circuit: '+s);
    const t=m[6].replace(/\s*@\w+/,'').replace(/\s+=\S+/,''),side=t.match(/~([LBRT])$/)?.[1];
    return {k:m[1],a:[+m[2],+m[3]],b:m[4]?[+m[4],+m[5]]:null,t:t.replace(/~[LBRT]$/,'').trim(),side,name:m[6].match(/@(\w+)/)?.[1],val:m[6].match(/(?:^|\s)=(\S+)/)?.[1]}});
}
const zig='M-22 0L-18 -8L-11 8L-4 -8L4 8L11 -8L18 8L22 0',coil='M-24 0'+'a6 7 0 0 1 12 0'.repeat(4);
/** A point of the text in drawing units. */
export const xy=p=>[p[0]*U,-p[1]*U];
/** o: tag puts each element in a group with its index; lab changes labels; off draws zeroed sources (voltage as a wire, current as a gap); hide drops elements; under and over are drawings in the same units; pad widens the frame, and see keeps circles [x,y,radius] inside it. */
export function circ(src,o={}){
  if(!src)return '';
  const P=parts(src),out=[],box=[1e9,1e9,-1e9,-1e9],see=(x,y,r=0)=>{box[0]=Math.min(box[0],x-r);box[1]=Math.min(box[1],y-r);box[2]=Math.max(box[2],x+r);box[3]=Math.max(box[3],y+r)};
  const text=(x,y,s,anchor='middle',c='')=>{if(!s)return;const w=s.replace(/[_{}]/g,'').length*F*.56,l=anchor==='middle'?x-w/2:anchor==='end'?x-w:x;see(l,y-F);see(l+w,y+6);out.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}"${c?` class="${c}"`:''}>${label(s)}</text>`)};
  for(const [i,p] of P.entries()){
    if(o.hide?.has(i))continue;const {a,b,side}=p,t=o.lab?.[i]??p.t,k=o.off?.has(i)?(p.k==='I'?'0':'1'):p.k;if(o.tag)out.push(`</g><g data-i="${i}">`);
    const [x,y]=[a[0]*U,-a[1]*U];see(x,y,4);
    if(k==='N'||k==='O'){out.push(`<circle class="${k==='N'?'nd':'op'}" cx="${x}" cy="${y}" r="${k==='N'?4:5}"/>`);const d={L:[-12,6,'end'],R:[12,6,'start'],B:[0,24,'middle']}[side]||[0,-12,'middle'];text(x+d[0],y+d[1],t,d[2]);continue}
    if(k==='T'){text(x,y+6,t);continue}
    if(k==='K'){out.push(`<path d="M${x} ${y}v12M${x-14} ${y+12}h28M${x-9} ${y+18}h18M${x-4} ${y+24}h8"/>`);see(x,y+26,2);continue}
    const [X,Y]=[b[0]*U,-b[1]*U],L=Math.hypot(X-x,Y-y),ux=(X-x)/L,uy=(Y-y)/L,mx=(x+X)/2,my=(y+Y)/2,ang=Math.atan2(Y-y,X-x)*180/Math.PI;see(X,Y,4);
    const lead=h=>out.push(`<path d="M${x} ${y}L${(mx-ux*h).toFixed(1)} ${(my-uy*h).toFixed(1)}M${(mx+ux*h).toFixed(1)} ${(my+uy*h).toFixed(1)}L${X} ${Y}"/>`);
    const put=d=>out.push(`<g transform="translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${ang.toFixed(1)})">${d}</g>`);
    // Labels sit above a horizontal element and to the right of a vertical one, unless a side is given.
    const vert=Math.abs(uy)>.9,diag=!vert&&Math.abs(uy)>.1,far=k==='V'||k==='I'||k==='E'||k==='G'?26:k==='B'||k==='C'?22:16;
    const tag=(s,d=far)=>{if(vert)side==='L'?text(mx-d,my+7,s,'end'):text(mx+d,my+7,s,'start');else if(diag){const left=(side||(ux*uy<0?'L':'R'))==='L',g=(left?-1:1)*Math.sign(uy)*(d+2);text(mx+uy*g,my-ux*g+7,s,left?'end':'start')}else text(mx,side==='B'?my+d+12:my-d+(s.includes('_')?-3:2),s)};
    const sign=(s,q,r=0)=>`<text class="sg" x="${(mx+ux*q-uy*r).toFixed(1)}" y="${(my+uy*q+ux*r+6).toFixed(1)}" text-anchor="middle">${s}</text>`;
    if(k==='1'){out.push(`<path class="zr" d="M${x} ${y}L${X} ${Y}"/>`);tag('0V',14);continue}
    if(k==='0'){lead(17);put('<circle class="op" cx="-15" r="5"/><circle class="op" cx="15" r="5"/>');tag('0A',16);continue}
    if(k==='W')out.push(`<path d="M${x} ${y}L${X} ${Y}"/>`);
    else if(k==='R'){lead(22);put(`<path d="${zig}"/>`);tag(t)}
    else if(k==='L'){lead(24);put(`<path d="${coil}"/>`);tag(t)}
    else if(k==='C'){lead(5);put('<path d="M-5 -14V14M5 -14V14"/>');tag(t)}
    else if(k==='Z'){lead(22);put('<rect x="-22" y="-10" width="44" height="20" rx="2"/>');tag(t)}
    else if(k==='B'){lead(5);put('<path d="M-5 -16V16M5 -8V8"/>');out.push(sign('+',-17,vert?-13:13),sign('−',17,vert?-13:13));tag(t)}
    else if(k==='V'||k==='E'){lead(19);put(k==='V'?'<circle r="19"/>':'<path class="fl" d="M-19 0L0 -17L19 0L0 17Z"/>');out.push(sign('+',-9),sign('−',9));tag(t)}
    else if(k==='I'||k==='G'){lead(19);put((k==='I'?'<circle r="19"/>':'<path class="fl" d="M-19 0L0 -17L19 0L0 17Z"/>')+'<path d="M-10 0H8M2 -6L9 0L2 6"/>');tag(t)}
    else if(k==='S'){lead(15);put('<circle class="op" cx="-15" r="4"/><circle class="op" cx="15" r="4"/><path d="M-12 -2L12 -15"/>');tag(t,20)}
    else if(k==='X'){lead(15);put('<circle class="op" cx="-15" r="4"/><circle class="op" cx="15" r="4"/><path d="M-11 0H11"/>');tag(t,16)}
    else if(k==='A'){put('<path class="ar" d="M-11 0H9M3 -6L10 0L3 6"/>');tag(t,12)}
    else if(k==='P'){out.push(sign('+',-L/2+8),sign('−',L/2-8));vert?text(mx,my+7,t):text(mx,my+7,t)}
  }
  for(const q of o.see||[]){const [x,y]=xy(q);see(x,y,q[2]*U)}
  const p=o.pad??10,w=box[2]-box[0]+2*p,h=box[3]-box[1]+2*p;
  return `<figure class="circ"><svg viewBox="${(box[0]-p).toFixed(0)} ${(box[1]-p).toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}" style="max-width:${Math.round(w*1.05)}px;min-width:${Math.round(w*.47)}px" role="img" aria-label="שרטוט המעגל" direction="ltr">${o.under||''}${o.tag?`<g>${out.join('')}</g>`:out.join('')}${o.over||''}</svg></figure>`;
}
