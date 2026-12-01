// ================= 프레임 시간 측정 (F3 또는 localStorage 'trench.perf'='1') =================
// 구간별 평균 시간(ms): 전체 프레임 · render() · 입자(VFX) · 후처리. 사용자 기기에서 병목을 찾는 용도다.
const PERF={on:false,acc:{},n:0,fps:0,t0:performance.now(),frames:0,el:null,txt:''};
try{PERF.on=localStorage.getItem('trench.perf')==='1';}catch(e){}
function perfWrap(name,get,set){const f=get();set(function(){const t=performance.now();try{return f.apply(this,arguments);}finally{PERF.acc[name]=(PERF.acc[name]||0)+performance.now()-t;}});}
perfWrap('render',()=>render,f=>{render=f;});
perfWrap('vfx.step',()=>vxStep,f=>{vxStep=f;});
perfWrap('vfx.draw',()=>vxDraw,f=>{vxDraw=f;});
perfWrap('post',()=>postRun,f=>{postRun=f;});
{const _fr=frame;frame=function(now){
  const t=performance.now();const r=_fr.apply(this,arguments);
  PERF.acc.frame=(PERF.acc.frame||0)+performance.now()-t;PERF.n++;PERF.frames++;
  if(now-PERF.t0>=1000){
    PERF.fps=PERF.frames*1000/(now-PERF.t0);const n=PERF.n||1,o=[];
    for(const k of ['frame','render','vfx.step','vfx.draw','post'])o.push(k+' '+((PERF.acc[k]||0)/n).toFixed(2));
    PERF.txt=`${PERF.fps.toFixed(0)} fps · ${o.join(' · ')} ms · 장면 ${(typeof GL!=='undefined'&&GL.scene)?'ON':'OFF'}(F4) · 입자 ${VFX.P.length} · 스프라이트 ${(typeof GL!=='undefined'&&GL.stat.spr)||0}`;
    PERF.acc={};PERF.n=0;PERF.frames=0;PERF.t0=now;
    if(PERF.on)perfShow();
  }
  return r;
};}
function perfShow(){
  let e=PERF.el;if(!e){e=PERF.el=document.createElement('div');e.style.cssText='position:fixed;left:8px;top:64px;z-index:200;font:11px/1.4 monospace;color:#d9ad4e;background:rgba(0,0,0,.65);padding:3px 7px;border-radius:4px;pointer-events:none';document.body.appendChild(e);}
  e.hidden=!PERF.on;e.textContent=PERF.txt;
}
window.addEventListener('keydown',ev=>{if(ev.key==='F3'){ev.preventDefault();PERF.on=!PERF.on;try{localStorage.setItem('trench.perf',PERF.on?'1':'0');}catch(e){}perfShow();}});

window.addEventListener('keydown',ev=>{if(ev.key==='F4'){ev.preventDefault();GL.scene=!GL.scene;try{localStorage.setItem('trench.scene',GL.scene?'1':'0');}catch(e){}}});
