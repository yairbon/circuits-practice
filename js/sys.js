// The mathematics behind the labs. No drawing here, so the tests can check it.
const {exp,sin,cos,sqrt,hypot,atan2,log10,abs,PI,max,min}=Math;
/** Series RLC driven by a source of amplitude 1: currents and voltages as [re,im], with the current as I=1/Z. */
export function rlc(R,L,C,w){const X=w*L-1/(w*C),m=R*R+X*X,I=[R/m,-X/m];return {X,I,abs:1/sqrt(m),VR:[I[0]*R,I[1]*R],VL:[-I[1]*w*L,I[0]*w*L],VC:[I[1]/(w*C),-I[0]/(w*C)],w0:1/sqrt(L*C),Q:sqrt(L/C)/R,bw:R/L}}
/** Homogeneous solution of y''+2a y'+w0^2 y=0 with y(0)=p, y'(0)=v. */
export function free2(a,w0,p,v){const d=a*a-w0*w0;
  if(abs(d)<1e-9*max(1,w0*w0))return t=>(p+(v+a*p)*t)*exp(-a*t);
  if(d>0){const r=sqrt(d),s1=-a+r,s2=-a-r,A=(v-s2*p)/(s1-s2),B=p-A;return t=>A*exp(s1*t)+B*exp(s2*t)}
  const w=sqrt(-d);return t=>exp(-a*t)*(p*cos(w*t)+(v+a*p)/w*sin(w*t))}
/** Step response from rest of y''+2a y'+w0^2 y=w0^2 E. */
export const step2=(a,w0,E)=>{const f=free2(a,w0,-E,0);return t=>E+f(t)};
export const damping=(a,w0)=>abs(a-w0)<.005?'crit':a>w0?'over':'under';
export const SHAPES={
 box:{f:t=>t>=0&&t<=1?1:0,s:[0,1],n:'מלבן ברוחב 1'},wide:{f:t=>t>=0&&t<=2?1:0,s:[0,2],n:'מלבן ברוחב 2'},
 ramp:{f:t=>t>=0&&t<=1?t:0,s:[0,1],n:'משולש ישר זווית'},decay:{f:t=>t>=0?exp(-t):0,s:[0,9],n:'מעריך דועך'}};
/** (x*h)(t) by Simpson over the overlap, where both pieces are smooth. */
export function convAt(x,h,t){const lo=max(x.s[0],t-h.s[1]),hi=min(x.s[1],t-h.s[0]);if(hi<=lo)return 0;const n=80,d=(hi-lo)/n,e=1e-9;let s=0;for(let i=0;i<=n;i++){const u=min(hi-e,max(lo+e,lo+i*d));s+=(i===0||i===n?1:i%2?4:2)*x.f(u)*h.f(t-u)}return s*d/3}
/** Factors: {k, at0 (power of s), z:[...], p:[...]} with corners in rad/s. A negative corner is a right-half-plane root. */
export const dB=x=>20*log10(x);
export function bode(g,w){let m=dB(abs(g.k))+20*g.at0*log10(w),f=g.at0*90+(g.k<0?180:0);for(const [l,q] of [[g.z,1],[g.p,-1]])for(const c of l){m+=q*dB(hypot(1,w/c));f+=q*atan2(w/c,1)*180/PI}return [m,f]}
export function asym(g,w){let m=dB(abs(g.k))+20*g.at0*log10(w),f=g.at0*90+(g.k<0?180:0);for(const [l,q] of [[g.z,1],[g.p,-1]])for(const c of l){const a=abs(c);if(w>a)m+=q*dB(w/a);f+=q*Math.sign(c)*90*min(1,max(0,log10(w/(a/5))/log10(25)))}return [m,f]}
/** e^{At} for a real 2x2 matrix [[a,b],[c,d]]. */
export function expm2([[a,b],[c,d]],t){const m=(a+d)/2,D=(a-d)**2/4+b*c,r=sqrt(abs(D)),z=r*t,[C,S]=abs(z)<1e-6?[1,t]:D>0?[Math.cosh(z),Math.sinh(z)/r]:[cos(z),sin(z)/r],e=exp(m*t);return [[e*(C+(a-m)*S),e*b*S],[e*c*S,e*(C+(d-m)*S)]]}
export function eig2([[a,b],[c,d]]){const m=(a+d)/2,D=(a-d)**2/4+b*c,r=sqrt(abs(D));if(D<-1e-12)return {re:m,im:r,v:[]};const v=l=>abs(b)>1e-12?[b,l-a]:abs(c)>1e-12?[l-d,c]:abs(l-a)<1e-12?[1,0]:[0,1];
  if(D<1e-12)return {re:m,im:0,l:[m,m],v:abs(b)+abs(c)<1e-12?[[1,0],[0,1]]:[v(m)]};const l=[m+r,m-r];return {re:m,im:0,l,v:abs(b)+abs(c)<1e-12&&a<d?[[0,1],[1,0]]:l.map(v)}}
