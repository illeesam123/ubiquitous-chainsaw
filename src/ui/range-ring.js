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
// 원들의 합집합 윤곽: 각 원 둘레를 촘촘히 찍고 다른 원 안에 든 점은 버린다 → 남은 연속 구간이 바깥 윤곽.
// 구간 끝은 이분법으로 이웃 원과의 교점까지 정확히 늘려서, 이어 그린 선 사이에 틈이 생기지 않게 한다.
function rrBuild(C){
  const N=RRING.N,segs=[];
  const inside=(i,px,py)=>{
    const a=C[i];
    for(let j=0;j<C.length;j++){
      if(j===i)continue;const b=C[j],dx=px-b.x,dy=py-b.y,rr=b.r-.0005;
      if(dx*dx+dy*dy<rr*rr)return true;
      if(b.r===a.r&&b.x===a.x&&b.y===a.y&&j<i)return true;
    }
    return false;
  };
  for(let i=0;i<C.length;i++){
    const a=C[i],P=k=>{const th=k/N*6.2832;return [a.x+Math.cos(th)*a.r,a.y+Math.sin(th)*a.r];};
    const ins=[];for(let k=0;k<N;k++){const q=P(k);ins.push(inside(i,q[0],q[1]));}
    if(ins.every(v=>v))continue;
    if(ins.every(v=>!v)){const c=[];for(let k=0;k<=N;k++)c.push(P(k%N));segs.push(c);continue;}
    const edge=(k0,k1)=>{   // k0 는 바깥, k1 은 안쪽(또는 반대) 샘플 → 경계 각을 이분법으로
      let lo=k0/N*6.2832,hi=k1/N*6.2832,out0=!ins[k0%N];
      if(k1-k0>N/2)hi-=6.2832;else if(k0-k1>N/2)hi+=6.2832;
      for(let it=0;it<9;it++){const m=(lo+hi)/2,px=a.x+Math.cos(m)*a.r,py=a.y+Math.sin(m)*a.r;if(inside(i,px,py)===!out0)lo=m;else hi=m;}
      const m=out0?lo:hi;return [a.x+Math.cos(m)*a.r,a.y+Math.sin(m)*a.r];
    };
    const s0=ins.findIndex(v=>v);   // 안쪽 샘플 하나에서 시작해 한 바퀴
    let run=null;
    for(let t=1;t<=N;t++){
      const k=(s0+t)%N,kp=(s0+t-1)%N;
      if(!ins[k]){
        if(!run){run=[];segs.push(run);run.push(edge(k,kp));}   // 안→바깥 전환점
        run.push(P(k));
      }else if(run){run.push(edge(kp,k));run=null;}   // 바깥→안 전환점
    }
  }
  return segs;
}
function rrUpdate(){
  const now=G.time||0;if(now-RRING.at<.15&&RRING.mode===RRING.lastMode)return;
  RRING.at=now;RRING.lastMode=RRING.mode;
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
