// How he learns his name. He knows no words. He keeps a memory of short sounds he has heard,
// notices when the same one keeps coming back on different days, and slowly starts to answer to it.
// Only number sketches of sounds are kept, on this phone. No recording is saved or sent.
(function(root){
const N=1024,HOP=512,BANDS=24,DIM=12;
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let l=2;l<=n;l<<=1){const a=-2*Math.PI/l,cr=Math.cos(a),ci=Math.sin(a);for(let i=0;i<n;i+=l){let wr=1,wi=0;for(let k=0;k<l/2;k++){const p=i+k,q=p+l/2,xr=re[q]*wr-im[q]*wi,xi=re[q]*wi+im[q]*wr;re[q]=re[p]-xr;im[q]=im[p]-xi;re[p]+=xr;im[p]+=xi;const t=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=t}}}}
const mel=f=>2595*Math.log10(1+f/700),hz=m=>700*(10**(m/2595)-1);

// Turns microphone samples into short sounds. onSound(frames) gets one list of 12 numbers per ~10 ms.
class Ear{
  constructor(rate,onSound){this.rate=rate;this.on=onSound;this.buf=new Float32Array(N);this.fill=0;this.floor=null;this.seen=0;this.cur=null;this.quiet=0;this.pre=[];this.level=0;
    this.win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
    const lo=mel(120),hi=mel(Math.min(6000,rate*.45)),e=[];for(let i=0;i<BANDS+2;i++)e.push(hz(lo+(hi-lo)*i/(BANDS+1))*N/rate);this.edges=e;this.step=HOP/rate}
  push(x){let i=0;while(i<x.length){const k=Math.min(N-this.fill,x.length-i);this.buf.set(x.subarray(i,i+k),this.fill);this.fill+=k;i+=k;
    if(this.fill===N){this.frame();this.buf.copyWithin(0,HOP);this.fill=N-HOP}}}
  voiced(){ // a voice hums at a steady pitch; taps, bumps and rustling do not
    const k=Math.max(1,Math.round(this.rate/8000)),n=Math.floor(N/k),x=new Float32Array(n);let m=0;for(let i=0;i<n;i++){let s=0;for(let j=0;j<k;j++)s+=this.buf[i*k+j];x[i]=s;m+=s/n}
    for(let i=0;i<n;i++)x[i]-=m;const r8=this.rate/k,lo=Math.floor(r8/420),hi=Math.min(Math.floor(r8/85),n-40);
    for(let l=lo;l<=hi;l++){let a=0,b=0,c=0;for(let i=0;i<n-l;i++){a+=x[i]*x[i+l];b+=x[i]*x[i];c+=x[i+l]*x[i+l]}if(a>.6*Math.sqrt(b*c)+1e-9&&l>lo+1)return true}
    return false}
  frame(){const re=new Float32Array(N),im=new Float32Array(N);let p=0,last=0;for(let i=0;i<N;i++){const s=this.buf[i];p+=s*s;re[i]=(s-.95*last)*this.win[i];last=s}
    const db=10*Math.log10(p/N+1e-10);this.level=db;
    if(this.seen++<12){this.floor=this.floor===null?db:Math.max(-75,Math.min(this.floor+.5,db));return}
    this.floor=Math.max(-75,this.floor+(db<this.floor?(db-this.floor)*.12:Math.min(this.cur?.015:.12,(db-this.floor)*.05)));
    const loud=db>this.floor+(this.cur?6:10)&&db>-58;
    if(!loud&&!this.cur){this.pre.length=0;return}
    fft(re,im);const E=[];for(let b=0;b<BANDS;b++){const[a,c,d]=[this.edges[b],this.edges[b+1],this.edges[b+2]];let s=0;
      for(let k=Math.ceil(a);k<=d;k++){const w=k<c?(k-a)/(c-a||1):(d-k)/(d-c||1);if(w>0)s+=w*(re[k]*re[k]+im[k]*im[k])}E.push(Math.log(s+1e-7))}
    const v=[];for(let d=1;d<=DIM;d++){let s=0;for(let b=0;b<BANDS;b++)s+=E[b]*Math.cos(Math.PI*d*(b+.5)/BANDS);v.push(s*(1+4*Math.sin(Math.PI*d/16)))}
    if(!this.cur){this.cur=[];this.quiet=0;this.voice=0}
    if(loud&&this.voiced())this.voice++;
    this.cur.push(v);this.quiet=loud?0:this.quiet+1;
    if(this.quiet*this.step>.2||this.cur.length*this.step>1.8){const f=this.cur.slice(0,this.cur.length-this.quiet),t=f.length*this.step;this.cur=null;
      if(t>=.13&&t<=1.25&&this.voice>=4&&this.voice>f.length*.2)this.on(sketch(f))}}
}
// squeeze any sound to at most 28 steps and take out loudness and microphone colour
function sketch(f){const n=Math.min(28,Math.max(10,Math.round(f.length/2.2))),o=[];
  for(let i=0;i<n;i++){const a=i*f.length/n,b=Math.max(a+1,(i+1)*f.length/n),v=Array(DIM).fill(0);let c=0;for(let k=Math.floor(a);k<b&&k<f.length;k++){c++;f[k].forEach((q,d)=>v[d]+=q)}o.push(v.map(q=>q/c))}
  for(let d=0;d<DIM;d++){let m=0,s=0;for(const v of o)m+=v[d];m/=n;for(const v of o)s+=(v[d]-m)**2;s=Math.sqrt(s/n)+1e-3;for(const v of o)v[d]=(v[d]-m)/s}
  return o}
// how different two sounds are, allowing one to be said slower than the other
function differ(a,b){const n=a.length,m=b.length;if(Math.max(n,m)/Math.min(n,m)>1.75)return 9;
  let prev=new Float32Array(m+1).fill(1e9);prev[0]=0;const w=Math.max(4,Math.round(m*.3));
  for(let i=1;i<=n;i++){const cur=new Float32Array(m+1).fill(1e9),c=i*m/n;for(let j=Math.max(1,Math.floor(c-w));j<=Math.min(m,Math.ceil(c+w));j++){
      let s=0;for(let d=0;d<DIM;d++){const q=a[i-1][d]-b[j-1][d];s+=q*q}s=Math.sqrt(s/DIM);
      cur[j]=Math.min(prev[j-1]+2*s,prev[j]+s,cur[j-1]+s)}prev=cur}
  return prev[m]/(n+m)}

const SAME=.6,A_DAY=6; // how alike two sounds must be; how many times a day can still teach him something
class Memory{
  constructor(saved){this.s=(saved&&saved.s)||[]} // each: {ex:[sketches], days:{day:count}, last}
  static known(q){let k=0;for(const d in q.days)k+=Math.min(1,q.days[d]/A_DAY);return k}
  // returns {known: 0..., name: is this the sound he has heard most}
  hear(x,day){let best=null,bd=9;for(const q of this.s){const d=q.ex.map(e=>differ(e,x)).sort((a,b)=>a-b),v=d.length>2?(d[0]+d[1])/2:d[0];if(v<bd){bd=v;best=q}}
    if(best&&bd<SAME){best.days[day]=(best.days[day]||0)+1;best.last=day;
      if(best.ex.length<6)best.ex.push(x);else if(bd>SAME*.75)best.ex[1+Math.floor(Math.random()*5)]=x}
    else{best={ex:[x],days:{[day]:1},last:day};this.s.push(best);
      if(this.s.length>24){const others=this.s.slice(0,-1).sort((a,b)=>Memory.known(a)-Memory.known(b)||a.last-b.last);this.s.splice(this.s.indexOf(others[0]),1)}}
    const known=Memory.known(best),rest=Math.max(0,...this.s.filter(q=>q!==best).map(Memory.known));
    return{known,name:known>rest*1.3&&known>.3,diff:bd}}
  save(){return{s:this.s.map(q=>({...q,ex:q.ex.map(e=>e.map(v=>v.map(n=>Math.round(n*100)/100)))}))}}
}
root.Ears={Ear,Memory,differ,sketch};
})(typeof window==='undefined'?globalThis:window);
