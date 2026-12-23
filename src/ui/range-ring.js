// ================================================================
// UI: 사거리 테두리
// 합쳐진 모듈(원래 파일): 105_range-ring.js
// ================================================================

/* ---- 105_range-ring.js ---- */
// ================= 사거리 테두리 (V 키) =================
// 아군 병사·전차·포탑·벙커 등의 사거리를 원(등각 투영 타원)으로 보여 주되, 서로 겹치는 원은 바깥 윤곽만 남겨 하나의 도형으로 이어 그린다.
// 모드: 끔 → 전체 → 선택만 (V). 날씨 시야 배율을 반영한 '실제' 사거리다.
const RRING={mode:0,at:-1,segs:[],key:'',N:64};
try{RRING.mode=+localStorage.getItem('trench.ring')||0;}catch(e){}
function rrCircles(selOnly){
  const C=[],sight=weatherSight();
  const add=(x,y,r,sel)=>{if(r>.5&&(!selOnly||sel))C.push({x,y,r});};
  for(const u of G.units){
    if(u.dead||u.team!==0||u.mech||u.state==='crew'||u.paxOf||u.vehicleId||u.under)continue;
    add(u.x,u.y,gunOf(u).range*sight,u.sel);
  }
  for(const v of G.vehicles){
    if(v.dead||v.team!==0)continue;const d=VEH[v.type];if(!d||!d.range||d.air)continue;
    add(v.x,v.y,d.range*sight,v.sel);
  }
  for(const o of G.obSet){
    if(o.natural||o.team!==0)continue;
    let r=0;
    if(o.type==='mortar'){if(stLv(o)>=2)continue;r=turretRange(o)*sight;}
    else if(o.type==='tower'||o.type==='mg'||o.type==='bunker'){r=OB[o.type].gun.range*sight;}
    else continue;
    add(o.x+o.size/2,o.y+o.size/2,r,o.sel||(G.selOb===o));
  }
  return C;
}
// 사거리는 타일 단위로 올림한다: 실제 사거리를 올림한 정수 반경 안에 중심이 드는 타일을 모두 '사거리 안'으로 보고,
// 그 타일들의 합집합 바깥 테두리(타일 모서리)를 선으로 잇는다. 겹치는 원은 자연히 하나의 도형이 된다.
let RR_MASK=null;
function rrBuild(C){
  const w=G.w,h=G.h;
  if(!RR_MASK||RR_MASK.length!==w*h)RR_MASK=new Uint8Array(w*h);
  const M=RR_MASK,list=[];
  for(const c of C){
    const R=Math.ceil(c.r-1e-6),R2=R*R,x0=Math.max(0,Math.floor(c.x-R)),x1=Math.min(w-1,Math.ceil(c.x+R)),y0=Math.max(0,Math.floor(c.y-R)),y1=Math.min(h-1,Math.ceil(c.y+R));
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
      const dx=tx+.5-c.x,dy=ty+.5-c.y;if(dx*dx+dy*dy>R2)continue;
      const i=ty*w+tx;if(!M[i]){M[i]=1;list.push(i);}
    }
  }
  const segs=[],on=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&M[y*w+x]===1;
  for(const i of list){
    const tx=i%w,ty=(i/w)|0;
    if(!on(tx,ty-1))segs.push([[tx,ty],[tx+1,ty]]);
    if(!on(tx,ty+1))segs.push([[tx,ty+1],[tx+1,ty+1]]);
    if(!on(tx-1,ty))segs.push([[tx,ty],[tx,ty+1]]);
    if(!on(tx+1,ty))segs.push([[tx+1,ty],[tx+1,ty+1]]);
  }
  for(const i of list)M[i]=0;
  return segs;
}
function rrUpdate(){
  // 일시정지 중에도(G.time 이 멈춤) 선택·모드 변화가 곧바로 반영되도록 실제 시계를 쓴다.
  const now=performance.now(),sel=G.units.reduce((n,u)=>n+(u.sel?1:0),0)+(G.selOb?1:0);
  if(now-RRING.at<150&&RRING.mode===RRING.lastMode&&sel===RRING.lastSel)return;
  RRING.at=now;RRING.lastMode=RRING.mode;RRING.lastSel=sel;
  RRING.segs=rrBuild(rrCircles(RRING.mode===2));
}
function drawRangeRing(){
  if(!RRING.mode||!G||G.phase==='setup'||(typeof LOAD!=='undefined'&&LOAD.on)||REC)return;
  rrUpdate();if(!RRING.segs.length)return;
  const path=()=>{cx.beginPath();for(const s of RRING.segs){let first=true;for(const [x,y] of s){const [sx,sy]=toS(x,y);if(first){cx.moveTo(sx,sy);first=false;}else cx.lineTo(sx,sy);}}};
  cx.save();cx.lineJoin='round';cx.lineCap='round';
  path();cx.strokeStyle='rgba(90,200,255,.16)';cx.lineWidth=7;cx.stroke();
  path();cx.strokeStyle='rgba(170,235,255,.9)';cx.lineWidth=1.8;cx.stroke();
  cx.restore();
}
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dw.apply(this,arguments);try{drawRangeRing();}catch(e){if(!RRING.err){RRING.err=1;console.error('사거리 테두리 오류',e);}}return r;};}
function rrToggle(){
  RRING.mode=(RRING.mode+1)%3;RRING.at=-1;
  try{localStorage.setItem('trench.ring',RRING.mode);}catch(e){}
  toast(['사거리 테두리: 끔','사거리 테두리: 전체 아군','사거리 테두리: 선택한 대상만'][RRING.mode]);
}
window.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()!=='v'||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.target&&e.target.closest&&e.target.closest('input,select,textarea,[contenteditable="true"]'))return;
  if(!G||G.phase==='setup')return;rrToggle();
});
