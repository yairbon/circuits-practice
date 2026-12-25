// Small canvas plotter with pointer dragging. Axis labels stay LTR.
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export class Plot{
  constructor(c,{x,y,h=200,xt,yt,xl='x'}){Object.assign(this,{c,x,y,h,xt,yt,xl});this.g=c.getContext('2d')}
  begin(){
    const w=this.c.clientWidth||320,d=Math.min(devicePixelRatio||1,3);this.w=w;
    this.c.width=w*d;this.c.height=this.h*d;this.c.style.height=this.h+'px';
    const g=this.g;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,this.h);g.font='13px Assistant,sans-serif';g.direction='ltr';
    g.strokeStyle=css('--line');g.fillStyle=css('--mute');g.lineWidth=1;g.textAlign='center';
    for(const t of this.xt||[]){const [v,l]=Array.isArray(t)?t:[t,String(t)],X=this.X(v);g.beginPath();g.moveTo(X,0);g.lineTo(X,this.h-20);g.stroke();g.fillText(l,Math.min(Math.max(X,10),w-12),this.h-5)}
    g.textAlign='left';
    for(const t of this.yt||[]){const [v,l]=Array.isArray(t)?t:[t,String(t)],Y=this.Y(v);g.beginPath();g.moveTo(0,Y);g.lineTo(w,Y);g.stroke();g.fillText(l,3,Y-4)}
    g.strokeStyle=css('--mute');g.lineWidth=1.3;g.beginPath();g.moveTo(0,this.Y(0));g.lineTo(w,this.Y(0));g.stroke();
    return this;
  }
  X(v){return (v-this.x[0])/(this.x[1]-this.x[0])*this.w}
  Y(v){return (this.h-22)-(v-this.y[0])/(this.y[1]-this.y[0])*(this.h-28)}
  xOf(e){const r=this.c.getBoundingClientRect();return this.x[0]+(e.clientX-r.left)/r.width*(this.x[1]-this.x[0])}
  yOf(e){const r=this.c.getBoundingClientRect();return this.y[0]+((this.h-22)-(e.clientY-r.top))/(this.h-28)*(this.y[1]-this.y[0])}
  line(f,col,{w=2.4,dash=[],from=this.x[0],to=this.x[1],jump=Infinity}={}){
    const g=this.g,n=Math.max(200,Math.ceil(this.w*1.5));g.strokeStyle=css(col);g.lineWidth=w;g.setLineDash(dash);g.lineJoin='round';g.beginPath();let p=null;
    for(let i=0;i<=n;i++){const x=from+(to-from)*i/n,y=f(x);if(!Number.isFinite(y)){p=null;continue}
      const X=this.X(x),Y=this.Y(y);(p===null||Math.abs(y-p)>jump)?g.moveTo(X,Y):g.lineTo(X,Y);p=y}
    g.stroke();g.setLineDash([]);return this;
  }
  area(f,col,from=this.x[0],to=this.x[1]){
    const g=this.g,n=400;g.fillStyle=css(col);g.globalAlpha=.28;g.beginPath();g.moveTo(this.X(from),this.Y(0));
    for(let i=0;i<=n;i++){const x=from+(to-from)*i/n;g.lineTo(this.X(x),this.Y(f(x)))}g.lineTo(this.X(to),this.Y(0));g.fill();g.globalAlpha=1;return this;
  }
  stem(x,y,col,{w=3,r=4,hollow=false}={}){const g=this.g;g.strokeStyle=g.fillStyle=css(col);g.lineWidth=w;g.beginPath();g.moveTo(this.X(x),this.Y(0));g.lineTo(this.X(x),this.Y(y));g.stroke();this.dot(x,y,col,r,hollow);return this}
  dot(x,y,col,r=5,hollow=false){const g=this.g;g.beginPath();g.arc(this.X(x),this.Y(y),r,0,7);g.fillStyle=css(hollow?'--card':col);g.strokeStyle=css(col);g.lineWidth=2;g.fill();g.stroke();return this}
  vline(x,col,dash=[4,4]){const g=this.g;g.strokeStyle=css(col);g.lineWidth=1.6;g.setLineDash(dash);g.beginPath();g.moveTo(this.X(x),0);g.lineTo(this.X(x),this.h-20);g.stroke();g.setLineDash([]);return this}
  /** A finger moves the value only once it drags sideways or lifts, so scrolling past changes nothing. Near a handle [x,y] it may drag in any direction. */
  drag(move,handles){
    const c=this.c,go=e=>{this.wait=false;move(this.xOf(e),this.yOf(e))};
    if(handles)c.addEventListener('touchstart',e=>{const r=c.getBoundingClientRect(),t=e.touches[0];if(e.touches.length===1&&handles().some(([x,y])=>Math.hypot(this.X(x)-t.clientX+r.left,this.Y(y)-t.clientY+r.top)<36))e.preventDefault()},{passive:false});
    c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);this.on=true;if(e.pointerType==='touch')this.wait=true;else go(e)});
    c.addEventListener('pointermove',e=>{if(this.on)go(e)});
    c.addEventListener('pointerup',e=>{if(this.on&&this.wait)go(e);this.on=false});c.addEventListener('pointercancel',()=>{this.on=false});return this;
  }
}
