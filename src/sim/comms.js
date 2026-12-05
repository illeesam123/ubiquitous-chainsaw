// ================================================================
// 시뮬: 교신 막사 — 공수부대 호출 · 폭격 요청
// ================================================================
// 교신 막사(comms)가 있으면 헬기 보급 상점의 '교신 요청' 에서
//  - 공수부대 호출: 인원을 정하고 호출 → 맵 타일을 누르면 헬기보다 빠르게(즉시) 그 자리에 병사가 낙하산으로 내려온다.
//    낙하 중(CALLC.drop.chuteT 초)에는 무방비(행동 불가 · 받는 피해 ×1.5)이며 위에서 천천히 내려온다.
//  - 폭격 요청: 호출 → (휠로 비행 방향 조절) 타일을 누르면 경고 후 그 지점을 중심으로 한 직선 위에 10발이 순서대로 떨어진다(한 발당 병사 체력 정도, 아군 피해 없음).
//    근방에 적 SAM 터렛이 있으면 포탄 일부가 아주 낮은 확률로 공중에서 요격·폭발해 피해가 줄어든다.
const CALLC={
  drop:{cost:90,chuteT:6,scatter:1.6,cd:10,max:10,dmgMul:1.5},
  bomb:{cost:{money:1000,bullets:900},shells:10,gap:1.8,delay:3.5,flight:.6,shell:150,blast:1.45,trenchDmg:105,
        samRange:20,samP:.06,samCap:.15,airMul:.35,airBlast:.7},
  // 네이팜: 자체 피해 없이, 비행기가 지나간 선을 따라 화염 지대(지속 피해는 화염 지대 규칙)를 남긴다
  napalm:{cost:{money:600,bullets:200},shells:10,gap:1.7,delay:3.5,blast:1.7,fireT:28,cd:45}
};
OB.comms={n:'교신 막사',size:2,hp:420,absorb:.55,block:true,demo:14,build:36,cost:{money:100,wood:34,metal:46}};
OBDESC.comms='지원을 요청하는 무전 막사. 있으면 보급 상점에서 공수부대 호출(낙하산 병력)과 폭격 요청을 쓸 수 있습니다.';
BUILDS.splice(BUILDS.indexOf('heliport')+1,0,'comms');
LODH.comms=17;LODC.comms=['#7c846e','#5f6656','#474d3c'];
function hasComms(team){for(const o of G.obSet)if(o.type==='comms'&&!o.natural&&o.team===team)return true;return false;}

// ---- 호출 대기 상태(타일 선택) ----
const CALL={mode:null,n:3,kind:null,ang:Math.PI/4};   // ang: 비행기가 오는(진행) 방향, 휠로 15°씩 돌린다
function callCd(T,kind){return Math.max(0,((T.callAt&&T.callAt[kind])||0)-G.time);}
function callSetCd(T,kind){T.callAt=T.callAt||{};T.callAt[kind]=G.time+CALLC[kind].cd;}
function dropSpot(x,y){
  for(let k=0;k<30;k++){
    const a=Math.random()*6.283,r=k?Math.sqrt(Math.random())*CALLC.drop.scatter:0,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r,tx=Math.floor(px),ty=Math.floor(py);
    if(inb(tx,ty)&&passable(tx,ty)&&G.tt[ty*G.w+tx]!==2&&G.trench[ty*G.w+tx]!==255)return [px,py];
  }
  return null;
}
function callDrop(team,n,tx,ty,ang){
  const T=G.teams[team];
  if(!hasComms(team))return '교신 막사가 필요합니다';
  if(callCd(T,'drop')>0)return `재호출 대기 ${Math.ceil(callCd(T,'drop'))}초`;
  n=Math.max(1,Math.min(CALLC.drop.max,n|0));
  if(popOf(team)+pendingRecruits(T)+n>SHOP.popCap)return `병력 상한(${SHOP.popCap}명)을 넘을 수 없습니다`;
  const cost={money:CALLC.drop.cost*n};
  if(!canAfford(T,cost))return '달러가 부족합니다';
  if(!inb(tx,ty)||!dropSpot(tx+.5,ty+.5)||!passable(tx,ty)||G.tt[ty*G.w+tx]===2)return '여기에는 낙하할 수 없습니다 (물·장애물)';
  pay(T,cost);callSetCd(T,'drop');
  const px=tx+.5,py=ty+.5;
  callFly(px,py,1.8,()=>{
    for(let i=0;i<n;i++){
      const s=dropSpot(px,py)||[px,py],u=mkUnit(team,s[0],s[1]);
      u.chute=u.chuteT0=CALLC.drop.chuteT*(.92+Math.random()*.16);u.chuteSw=Math.random()*6.28;
    }
    if(team===0)toast(`공수부대 ${n}명 낙하 중 — ${CALLC.drop.chuteT}초 동안 무방비입니다`,'ok');
  },undefined,ang);
  if(team===0)toast('수송기 접근 중 — 곧 낙하합니다','ok');
  return null;
}
function bombOffsets(kind){const d=CALLC[kind||'bomb'],o=[];for(let i=0;i<d.shells;i++)o.push((i-(d.shells-1)/2)*d.gap);return o;}
function callBomb(team,tx,ty,ang,kind){
  kind=kind||'bomb';
  const T=G.teams[team],d=CALLC[kind];
  if(!hasComms(team))return '교신 막사가 필요합니다';
  if(callCd(T,kind)>0)return `재호출 대기 ${Math.ceil(callCd(T,kind))}초`;
  if(!inb(tx,ty))return '맵 안의 타일을 고르세요';
  if(!canAfford(T,d.cost))return '달러·총알이 부족합니다';
  pay(T,d.cost);callSetCd(T,kind);
  ang=ang||0;
  const dur=2.2,spd=34/dur,sched=bombOffsets(kind).map(o=>d.delay+o/spd-(kind==='bomb'?d.flight:0));   // 그림자가 그 자리를 지나는 순간 탄이 떨어지도록
  (G.bombs=G.bombs||[]).push({team,kind,x:tx+.5,y:ty+.5,ang,t:0,sched,fired:0,side:Math.random()<.5?1:-1});
  sfx('alarm',tx+.5,ty+.5);
  callFly(tx+.5,ty+.5,dur,null,d.delay,ang);
  if(team===0)toast(kind==='napalm'?'네이팜 폭격 접수 — 곧 불길이 지나갑니다':'폭격 요청 접수 — 곧 직선으로 포격이 시작됩니다','ok');
  return null;
}
// 근방의 (호출 팀에 적대적인) SAM 터렛
function samNear(team,x,y){
  const out=[];
  for(const o of G.obSet){
    if(o.type!=='mortar'||stLv(o)<2)continue;
    if(!o.natural&&isAllyT(o.team,team))continue;
    if(Math.hypot(o.x+.5-x,o.y+.5-y)<=CALLC.bomb.samRange)out.push(o);
  }
  return out;
}
function napalmDrop(b,tx,ty){
  const d=CALLC.napalm,B=CALLC.bomb,sams=samNear(b.team,b.x,b.y),air=sams.length&&Math.random()<Math.min(B.samCap,B.samP*sams.length);
  let r=d.blast,t=d.fireT;
  if(air){   // 공중 요격: 불길이 흩어져 작고 짧게 탄다
    r*=.6;t*=.4;const s=sams[(Math.random()*sams.length)|0];
    fxPush({k:'trace',x1:s.x+.5,y1:s.y+.5,x2:tx,y2:ty,t:0,d:.3});sfx('mortar',s.x+.5,s.y+.5);s.muz=.25;s.aim=Math.atan2(ty-s.y,tx-s.x);
  }
  (G.zones=G.zones||[]).push({kind:'fire',team:b.team,x:tx,y:ty,r,t,tick:.3,seed:Math.random()*9});
  fxPush({k:'boom',x:tx,y:ty,t:0,d:.5});if(Math.random()<.4)sfx('boom',tx,ty);
}
function bombShell(b,off){
  const d=CALLC.bomb,tx=b.x+Math.cos(b.ang)*off,ty=b.y+Math.sin(b.ang)*off;
  if(b.kind==='napalm')return napalmDrop(b,tx,ty);
  const sams=samNear(b.team,b.x,b.y),p=Math.min(d.samCap,d.samP*sams.length),air=sams.length&&Math.random()<p;
  const px=-Math.sin(b.ang)*b.side,py=Math.cos(b.ang)*b.side,sx=tx+px*24,sy=ty+py*24;
  let def={shell:d.shell,trenchDmg:d.trenchDmg,blast:d.blast,vehicle:true};
  if(air){   // 공중 요격: 하늘에서 터져 피해·범위가 줄고 지형은 패이지 않는다
    def={shell:d.shell*d.airMul,trenchDmg:0,blast:d.blast*d.airBlast,vehicle:true};
    const s=sams[(Math.random()*sams.length)|0];
    fxPush({k:'trace',x1:s.x+.5,y1:s.y+.5,x2:tx,y2:ty,t:0,d:.3});sfx('mortar',s.x+.5,s.y+.5);s.muz=.25;s.aim=Math.atan2(ty-s.y,tx-s.x);
  }
  G.shells.push({team:b.team,x:sx,y:sy,tx,ty,t:0,d:d.flight,def});
}
// 수송기·폭격기 그림자: 목표 상공을 가로질러 빠르게 지나간다(중앙 통과 시 cb 실행). mid=그림자가 중앙을 지나는 시각(호출 후 초)
function callFly(x,y,dur,cb,mid,ang){
  if(ang===undefined)ang=Math.random()*6.283;
  (G.fly=G.fly||[]).push({x,y,ang,t:-(mid!==undefined?Math.max(0,mid-dur/2):0),dur,cb,fired:!cb,len:34});
  sfx('heli',x,y);
}
function stepFly(dt){
  if(!G.fly||!G.fly.length)return;
  for(const f of G.fly){f.t+=dt;if(!f.fired&&f.t>=f.dur/2){f.fired=true;f.cb();}if(f.t>=f.dur)f.done=true;}
  G.fly=G.fly.filter(f=>!f.done);
}
function drawPlaneShadow(f){
  if(f.t<0)return;
  const q=f.t/f.dur,d=(q-.5)*f.len,dx=Math.cos(f.ang),dy=Math.sin(f.ang),px=-dy,py=dx,cxw=f.x+dx*d,cyw=f.y+dy*d;
  // 기체 윤곽(앞=+f, 옆=s), 타일 단위 — 날개폭 약 5.4칸
  const P=[[3.2,0],[1.9,.34],[.9,.4],[.5,2.7],[-.1,2.7],[-.2,.5],[-1.6,.4],[-2.5,1.35],[-2.9,1.35],[-2.8,.2],[-3.1,0],[-2.8,-.2],[-2.9,-1.35],[-2.5,-1.35],[-1.6,-.4],[-.2,-.5],[-.1,-2.7],[.5,-2.7],[.9,-.4],[1.9,-.34]];
  cx.fillStyle=`rgba(0,0,0,${.3*Math.min(1,q*8,(1-q)*8)})`;cx.beginPath();
  P.forEach(([a,b],i)=>{const w=toS(cxw+dx*a+px*b,cyw+dy*a+py*b);i?cx.lineTo(w[0],w[1]):cx.moveTo(w[0],w[1]);});
  cx.closePath();cx.fill();
}
function stepCalls(dt){
  stepFly(dt);
  if(!G.bombs||!G.bombs.length)return;
  for(const b of G.bombs){
    const offs=bombOffsets(b.kind);b.t+=dt;
    while(b.fired<offs.length&&b.t>=b.sched[b.fired]){bombShell(b,offs[b.fired]);b.fired++;}
    if(b.fired>=offs.length)b.done=true;
  }
  G.bombs=G.bombs.filter(b=>!b.done);
}
{const _ss=stepShells;stepShells=function(dt){_ss(dt);stepCalls(dt);};}

// ---- 낙하산: 내려오는 동안 무방비 ----
{const _su=stepUnit;stepUnit=function(u,dt){
  if(u.chute>0){
    u.chute-=dt;u.cd=Math.max(u.cd||0,.3);
    if(u.chute<=0){u.chute=0;for(let i=0;i<3;i++)fxPush({k:'dust',x:u.x+(Math.random()-.5)*.6,y:u.y+(Math.random()-.5)*.6,t:0,d:.6,kind:'vehicle'});}
    return;
  }
  return _su(u,dt);
};}
{const _h=hurt;hurt=function(u,dmg,s){if(u&&u.chute>0)dmg*=CALLC.drop.dmgMul;return _h(u,dmg,s);};}

// ---- 그리기 ----
function drawCommsOb(o,L){
  const z=cam.z,xa=o.x+.12,xb=o.x+o.size-.12,ya=o.y+.12,yb=o.y+o.size-.12,cxw=(xa+xb)/2,cyw=(ya+yb)/2;
  shadowAt(cxw+.2,cyw+.15,58,22);
  wbox(xa-.05,ya-.05,xb+.05,yb+.05,0,2,'#5f6656','#505647','#40463a');
  wbox(xa,ya,xb,yb,2,14,'#6d7562',L('#8c957d'),L('#6a725c'),'#3d4434');
  wbox(xa-.04,ya-.04,xb+.04,yb+.04,14,17,'#5f6656',L('#7c846e'),L('#5a6150'),'#383e2f');
  // 문 + 신호 표시등
  const dx0=cxw-.34,dx1=cxw+.34;
  poly([pt(dx0,yb+.002,2),pt(dx1,yb+.002,2),pt(dx1,yb+.002,11),pt(dx0,yb+.002,11)],'#262b21','#12150e',1);
  for(let k=0;k<3;k++){const a=dx0+.06+k*.2;poly([pt(a,yb+.003,12.5),pt(a+.1,yb+.003,12.5),pt(a+.1,yb+.003,13.8),pt(a,yb+.003,13.8)],k===1?'#e5493a':k?'#6ad06a':'#e0b92e');}
  // 오른쪽 창
  poly([pt(xb+.002,ya+.3,6),pt(xb+.002,ya+.75,6),pt(xb+.002,ya+.75,11),pt(xb+.002,ya+.3,11)],'#1c2a2e','#10181a',1);
  // 위성 접시(지붕 한쪽) — SvgRec 호환을 위해 변환 없이 다각형으로 그린다
  const bp=pt(xa+.38,yb-.4,17),tp=[bp[0],bp[1]-9*z];
  wline(bp,tp,'#2b2d26',1.6);
  const ell=(x,y,rx,ry,rot)=>{const o=[];for(let i=0;i<14;i++){const a=i/14*6.2832,ex=Math.cos(a)*rx,ey=Math.sin(a)*ry;o.push([x+ex*Math.cos(rot)-ey*Math.sin(rot),y+ex*Math.sin(rot)+ey*Math.cos(rot)]);}return o;};
  poly(ell(tp[0],tp[1]-3*z,11*z,6.5*z,-.45),'#cdd3c8','#4a4f45',1);
  poly(ell(tp[0],tp[1]-3*z,7*z,3.8*z,-.45),'#8f968a');
  wline([tp[0],tp[1]-3*z],[tp[0]+3*z,tp[1]-12*z],'#2b2d26',1);
  // 안테나 마스트 + 적색등
  const m0=pt(xb-.28,ya+.28,17),m1=pt(xb-.28,ya+.28,56);
  wline(m0,m1,'#2a2d25',1.7);
  wline(pt(xb-.28,ya+.28,47),[m1[0]+0,m1[1]+8*z],'#2a2d25',1);
  wline([m1[0]-7*z,m1[1]+9*z],[m1[0]+7*z,m1[1]+9*z],'#2a2d25',1.3);wline([m1[0]-5*z,m1[1]+16*z],[m1[0]+5*z,m1[1]+16*z],'#2a2d25',1.1);
  poly(ell(m1[0],m1[1],2.3*z,2.3*z,0),(!REC&&Math.floor(performance.now()/500)%2)?'#8a2a22':'#ff5a4a');
  // 팀 깃발
  if(!o.natural){const p=pt(xa+.2,ya+.2,17);cx.strokeStyle='#2b2a22';cx.lineWidth=1.4*z;cx.beginPath();cx.moveTo(p[0],p[1]);cx.lineTo(p[0],p[1]-14*z);cx.stroke();cx.fillStyle=TEAM_COL[o.team];cx.fillRect(p[0],p[1]-14*z,8*z,5*z);}
}
function chuteCanopy(u,z,sx,sy){
  const zb=sprBkt(z),ox=50*zb,oy=70*zb,tc=TEAM_COL[u.team];
  const c=glBake(['chute',u.team,zb].join('|'),zb,100*zb,80*zb,ox,oy,10,10,()=>{
    ELK=0;const [px,py]=toS(10,10),k=zb,top=py-44*k;
    cx.strokeStyle='rgba(40,40,32,.75)';cx.lineWidth=.9*k;
    for(const dx of [-19,-9,0,9,19]){cx.beginPath();cx.moveTo(px+dx*k,top+6*k);cx.lineTo(px,py-17*k);cx.stroke();}
    const cols=['#e8e2c8',tc,'#e8e2c8',tc,'#e8e2c8'];
    for(let i=0;i<5;i++){const a0=Math.PI+i*Math.PI/5,a1=a0+Math.PI/5;cx.fillStyle=cols[i];cx.beginPath();cx.moveTo(px,top+6*k);cx.ellipse(px,top+6*k,21*k,15*k,0,a0,a1);cx.closePath();cx.fill();}
    cx.strokeStyle='rgba(30,30,24,.7)';cx.lineWidth=1*k;cx.beginPath();cx.ellipse(px,top+6*k,21*k,15*k,0,Math.PI,6.2832);cx.stroke();
    cx.beginPath();cx.moveTo(px-21*k,top+6*k);cx.quadraticCurveTo(px,top+12*k,px+21*k,top+6*k);cx.stroke();
  });
  glPlace(c,sx,sy,ox,oy,z,zb);
}
// 낙하 중인 병사는 하늘에 떠 있으므로 건물·장애물보다 앞에 그린다 → 정렬된 본 그리기에서는 건너뛰고, 날씨 오버레이 직전에 따로 그린다.
function drawChuter(u){
  const q=Math.min(1,u.chute/(u.chuteT0||CALLC.drop.chuteT)),z=cam.z,alt=Math.pow(q,.8)*190;   // 화면 위로 alt px
  const d=alt/32,sw=Math.sin(performance.now()/420+u.chuteSw)*.18*q,ox=u.x,oy=u.y;
  const [gx,gy]=toS(ox,oy);cx.fillStyle=`rgba(0,0,0,${.28-.14*q})`;cx.beginPath();cx.ellipse(gx,gy,(7+6*q)*z,(3.5+3*q)*z,0,0,6.3);cx.fill();   // 착지 지점 그림자
  u.x=ox-d+sw;u.y=oy-d-sw;
  try{_duC(u);const [sx,sy]=toS(u.x,u.y);chuteCanopy(u,z,sx,sy);}finally{u.x=ox;u.y=oy;}
}
const _duC=drawUnit;
drawUnit=function(u){if(u.chute>0)return;return _duC(u);};
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){
  try{for(const u of G.units)if(u.chute>0&&!u.dead&&(u.team===0||!hiddenUnit(u)))drawChuter(u);}catch(e){}
  return _dw.apply(this,arguments);
};}

// ---- 타일 선택 · 오버레이 ----
function callCancel(msg){if(!CALL.mode)return;CALL.mode=null;if(msg)toast(msg);}
function callStart(kind){
  if(!G||G.phase!=='play')return;
  const T=G.teams[0];
  if(!hasComms(0)){toast('교신 막사를 먼저 지으세요');return;}
  if(callCd(T,kind)>0){toast(`재호출 대기 ${Math.ceil(callCd(T,kind))}초`);return;}
  if(kind==='drop'){const n=CALL.n;if(!canAfford(T,{money:CALLC.drop.cost*n})){toast('달러가 부족합니다');return;}}
  else if(!canAfford(T,CALLC[kind].cost)){toast('달러·총알이 부족합니다');return;}
  CALL.mode=kind;closeShop();toast(kind==='drop'?`낙하시킬 타일을 누르세요 (${CALL.n}명 · 취소: 우클릭/Esc)`:`${kind==='napalm'?'네이팜':'폭격'} 중심 타일을 누르세요 (휠: 방향 · 취소: 우클릭/Esc)`);
}
cv.addEventListener('pointerdown',e=>{
  if(!CALL.mode||!G)return;
  e.stopImmediatePropagation();e.preventDefault();
  if(e.button!==0){callCancel('호출 취소');return;}
  const r=cv.getBoundingClientRect(),[tx,ty]=tileAt(e.clientX-r.left,e.clientY-r.top),k=CALL.mode;
  const err=k==='drop'?callDrop(0,CALL.n,tx,ty,CALL.ang):callBomb(0,tx,ty,CALL.ang,k);
  if(err)toast(err);else CALL.mode=null;
},true);
cv.addEventListener('wheel',e=>{if(!CALL.mode)return;e.preventDefault();e.stopImmediatePropagation();CALL.ang+=(e.deltaY>0?1:-1)*Math.PI/12;},{capture:true,passive:false});
window.addEventListener('keydown',e=>{if(CALL.mode&&e.key==='Escape'){e.stopImmediatePropagation();callCancel('호출 취소');}},true);
function callRing(cxw,cyw,r,fill,stroke,lw){
  cx.beginPath();for(let i=0;i<=40;i++){const a=i/40*6.2832,p=toS(cxw+Math.cos(a)*r,cyw+Math.sin(a)*r);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]);}
  if(fill){cx.fillStyle=fill;cx.fill();}cx.strokeStyle=stroke;cx.lineWidth=lw*cam.z;cx.stroke();
}
function callLine(x,y,ang,col,pulse,kind){
  const d=CALLC[kind||'bomb'],offs=bombOffsets(kind),dx=Math.cos(ang),dy=Math.sin(ang),L=offs[offs.length-1]+2.5;
  for(const o of offs)callRing(x+dx*o,y+dy*o,d.blast,`rgba(${col},${.07+.05*pulse})`,`rgba(${col},${.5+.3*pulse})`,1.5);
  const a=toS(x-dx*L,y-dy*L),b=toS(x+dx*L,y+dy*L),h1=toS(x+dx*(L-1.2)-dy*.8,y+dy*(L-1.2)+dx*.8),h2=toS(x+dx*(L-1.2)+dy*.8,y+dy*(L-1.2)-dx*.8);
  cx.strokeStyle=`rgba(${col},.85)`;cx.lineWidth=2*cam.z;cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(b[0],b[1]);cx.moveTo(h1[0],h1[1]);cx.lineTo(b[0],b[1]);cx.lineTo(h2[0],h2[1]);cx.stroke();
}
function drawCallOverlay(){
  if(!G)return;
  for(const f of (G.fly||[]))drawPlaneShadow(f);
  const pulse=.5+.5*Math.sin(performance.now()/160);
  for(const b of (G.bombs||[]))callLine(b.x,b.y,b.ang,b.kind==='napalm'?'255,150,40':'255,90,60',pulse,b.kind);
  if(CALL.mode&&mouse){
    const [tx,ty]=tileAt(mouse.x,mouse.y),col=CALL.mode==='bomb'?'255,110,70':CALL.mode==='napalm'?'255,160,50':'120,220,255';
    if(CALL.mode!=='drop')callLine(tx+.5,ty+.5,CALL.ang,col,pulse,CALL.mode);
    else{callRing(tx+.5,ty+.5,CALLC.drop.scatter,`rgba(${col},.12)`,`rgba(${col},.9)`,2);
      const dx=Math.cos(CALL.ang),dy=Math.sin(CALL.ang),a=toS(tx+.5-dx*3,ty+.5-dy*3),b=toS(tx+.5+dx*3,ty+.5+dy*3);cx.strokeStyle=`rgba(${col},.7)`;cx.lineWidth=1.5*cam.z;cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(b[0],b[1]);cx.stroke();}
    const p=toS(tx+.5,ty+.5);cx.fillStyle=`rgb(${col})`;cx.font=`${Math.round(11*cam.z)}px sans-serif`;cx.textAlign='center';
    cx.fillText(CALL.mode==='bomb'?'폭격선 (휠: 방향)':CALL.mode==='napalm'?'네이팜선 (휠: 방향)':`공수 ${CALL.n}명 (휠: 방향)`,p[0],p[1]-14*cam.z);cx.textAlign='start';
  }
}
{const _dwo=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dwo.apply(this,arguments);try{drawCallOverlay();}catch(e){}return r;};}
{const _uh=updateHUD;updateHUD=function(){_uh.apply(this,arguments);if(G&&CALL.mode&&G.phase==='play'){const b=$('banner');b.hidden=false;b.textContent=CALL.mode!=='drop'?`${CALL.mode==='napalm'?'네이팜 폭격':'폭격 요청'} — 휠로 비행 방향을 돌리고, 중심 타일을 누르세요 (우클릭/Esc: 취소)`:`공수부대 ${CALL.n}명 호출 — 휠로 비행 방향, 타일을 눌러 낙하 (우클릭/Esc: 취소)`;}};}

// ---- 보급 상점 '교신 요청' 구역 ----
function commsUi(){
  const body=document.querySelector('#shopDrawer .shopBody');if(!body||$('shComm'))return;
  const sec=document.createElement('section');sec.id='shComm';
  sec.innerHTML='<h3>교신 요청</h3><div class="shRow" style="align-items:center;gap:8px"><span>공수 인원</span><button class="btn" id="cmMinus" type="button">−</button><b id="cmN">3</b><button class="btn" id="cmPlus" type="button">＋</button></div>'+
    '<div class="shBtns"><button class="btn" id="shDrop" type="button">공수부대 호출<small></small></button><button class="btn" id="shBomb" type="button">폭격 요청<small></small></button><button class="btn" id="shNapalm" type="button">네이팜 폭격<small></small></button></div><div id="cmInfo" style="font-size:12px;opacity:.75;margin-top:6px"></div>';
  const secs=[...body.children].filter(c=>c.tagName==='SECTION');body.insertBefore(sec,secs[1]||null);
  $('cmMinus').onclick=()=>{CALL.n=Math.max(1,CALL.n-1);renderShop(true);};
  $('cmPlus').onclick=()=>{CALL.n=Math.min(CALLC.drop.max,CALL.n+1);renderShop(true);};
  $('shDrop').onclick=()=>callStart('drop');
  $('shBomb').onclick=()=>callStart('bomb');
  $('shNapalm').onclick=()=>callStart('napalm');
}
commsUi();
{const _rs=renderShop;renderShop=function(force){
  _rs.apply(this,arguments);
  if(!G||!shopOpen()||!$('shComm'))return;
  const T=G.teams[0],ok=hasComms(0),dcd=callCd(T,'drop'),bcd=callCd(T,'bomb');
  $('cmN').textContent=CALL.n;
  $('shDrop').querySelector('small').textContent=ok?`달러 ${CALLC.drop.cost*CALL.n}${dcd>0?` · 대기 ${Math.ceil(dcd)}초`:''}`:'교신 막사 필요';
  $('shBomb').querySelector('small').textContent=ok?`${costText(CALLC.bomb.cost)}${bcd>0?` · 대기 ${Math.ceil(bcd)}초`:''}`:'교신 막사 필요';
  const ncd=callCd(T,'napalm');$('shNapalm').querySelector('small').textContent=ok?`${costText(CALLC.napalm.cost)}${ncd>0?` · 대기 ${Math.ceil(ncd)}초`:''}`:'교신 막사 필요';
  $('shDrop').disabled=!ok||dcd>0;$('shBomb').disabled=!ok||bcd>0;$('shNapalm').disabled=!ok||ncd>0;
  $('cmInfo').textContent=ok?`낙하 ${CALLC.drop.chuteT}초 동안 무방비 · 폭격은 ${CALLC.bomb.delay}초 뒤 직선 ${CALLC.bomb.shells}발(발당 ${CALLC.bomb.shell}). 적 SAM 근처면 일부 요격 · 네이팜은 직선 화염 지대`:'건설 메뉴에서 교신 막사를 지으면 쓸 수 있습니다';
};}

// ================================================================
// AI 진영: 교신 막사 건설 · 폭격/네이팜 · 공수 증원
// ================================================================
// 여유 자금이 있을 때만 쓴다(기본 구매·건설을 막지 않도록 예비비를 남긴다).
const AICALL={build:{reserve:400,minPop:12},bomb:{reserve:250,min:4},napalm:{reserve:250,min:3},drop:{reserve:450,every:50,minPop:8,maxPop:70,maxN:6,safe:8}};
function aiBuildComms(T){
  if((T.commsTry||0)>G.time)return;T.commsTry=G.time+10;
  if(!T.flag||T.res.money<OB.comms.cost.money+AICALL.build.reserve||!canAfford(T,OB.comms.cost))return;
  let best=null,bd=1e9;const fl=T.flag;
  for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){
    const x=fl.x+dx,y=fl.y+dy,d=Math.hypot(dx,dy);if(d>=bd)continue;
    if(taskCheck(T.id,'build',x,y,'comms'))continue;best=[x,y];bd=d;
  }
  if(!best)return;
  const free=G.units.filter(u=>u.team===T.id&&!u.dead&&!u.mech&&u.state==='idle'&&!u.task&&!(u.queue&&u.queue.length)).slice(0,3);
  if(!free.length)return;
  const t=getTask(T.id,'build',best[0],best[1],'comms',true);if(t)orderTasks(free,[t]);
}
// 적 병력(+거점 구조물)이 가장 많이 걸리는 (중심, 방향) 을 찾는다
function aiLineTarget(T,kind){
  const d=CALLC[kind],offs=bombOffsets(kind),L=offs[offs.length-1]+.6,w=d.blast;
  const foes=[];
  for(const u of G.units)if(!u.dead&&u.team>=0&&u.state!=='crew'&&!isAllyT(u.team,T.id))foes.push([u.x,u.y,1]);
  if(kind==='bomb')for(const o of G.obSet)if(!o.natural&&o.team>=0&&!isAllyT(o.team,T.id)&&['bunker','tower','mg','mortar','armory','heliport','comms'].includes(o.type))foes.push([o.x+o.size/2,o.y+o.size/2,.6]);
  if(foes.length<2)return null;
  const cand=foes.length>24?foes.filter(()=>Math.random()<24/foes.length):foes;
  let best=null,bs=0;
  for(const c of cand)for(let k=0;k<12;k++){
    const a=k*Math.PI/6+(Math.random()-.5)*.1,dx=Math.cos(a),dy=Math.sin(a);let sc=0;
    for(const f of foes){const rx=f[0]-c[0],ry=f[1]-c[1],al=rx*dx+ry*dy,pe=Math.abs(-rx*dy+ry*dx);if(Math.abs(al)<=L&&pe<=w)sc+=f[2];}
    if(sc>bs){bs=sc;best={x:Math.floor(c[0]),y:Math.floor(c[1]),ang:a,score:sc};}
  }
  return best;
}
// 공수: 아군 전선 가까이, 적과는 safe 칸 이상 떨어진 곳(낙하 중 무방비라서)
function aiDropSpot(T){
  const mine=G.units.filter(u=>u.team===T.id&&!u.dead&&!u.mech&&u.state!=='crew');
  const foes=G.units.filter(u=>u.team>=0&&!u.dead&&!isAllyT(u.team,T.id));
  const ef=G.teams.find(t=>t&&!t.dead&&t.id!==T.id&&!isAllyT(t.id,T.id)&&t.flag);
  const base=(T.ai&&T.ai.mode==='defend'||!ef)?T.flag:(mine.length?mine.reduce((a,u)=>(!ef||Math.hypot(u.x-ef.flag.x,u.y-ef.flag.y)<Math.hypot(a.x-ef.flag.x,a.y-ef.flag.y)?u:a),mine[0]):T.flag);
  if(!base)return null;
  const bx=base.x,by=base.y;let best=null,bs=-1e9;
  for(let k=0;k<40;k++){
    const a=Math.random()*6.283,r=3+Math.random()*7,x=Math.floor(bx+Math.cos(a)*r),y=Math.floor(by+Math.sin(a)*r);
    if(!inb(x,y)||!passable(x,y)||G.tt[y*G.w+x]===2||G.trench[y*G.w+x]===255)continue;
    let md=99;for(const f of foes)md=Math.min(md,Math.hypot(f.x-x-.5,f.y-y-.5));
    if(md<AICALL.drop.safe)continue;
    const sc=ef?-Math.hypot(x-ef.flag.x,y-ef.flag.y):0;if(sc>bs){bs=sc;best=[x,y];}
  }
  return best;
}
function aiCallNote(T,msg){const H=G.teams[0];if(H&&H.human&&T.id!==0&&!isAllyT(T.id,0))toast(msg);}
function aiPartComms(T){
  if(!T.ai||T.dead)return;
  const pop=popOf(T.id)+pendingRecruits(T);
  if(!hasComms(T.id)){if(pop>=AICALL.build.minPop)aiBuildComms(T);return;}
  if(G.time<120)return;
  const m=T.res.money;
  // 폭격 / 네이팜
  for(const kind of ['bomb','napalm']){
    const c=CALLC[kind],r=AICALL[kind];
    if(callCd(T,kind)>0||m<c.cost.money+r.reserve||T.res.bullets<c.cost.bullets)continue;
    const tg=aiLineTarget(T,kind);
    if(tg&&tg.score>=r.min&&callBomb(T.id,tg.x,tg.y,tg.ang,kind)===null){aiCallNote(T,kind==='napalm'?'적이 네이팜 폭격을 요청했습니다!':'적이 폭격을 요청했습니다!');return;}
  }
  // 공수 증원
  if(callCd(T,'drop')>0||(T.aiDropAt||0)>G.time||pop<AICALL.drop.minPop||pop>AICALL.drop.maxPop)return;
  const n=Math.min(AICALL.drop.maxN,SHOP.popCap-pop,Math.floor((m-AICALL.drop.reserve)/CALLC.drop.cost));
  if(n<3)return;
  const sp=aiDropSpot(T);if(!sp)return;
  const a=Math.random()*6.283;
  if(callDrop(T.id,n,sp[0],sp[1],a)===null){T.aiDropAt=G.time+AICALL.drop.every;aiCallNote(T,'적 공수부대가 낙하합니다!');}
}
aiPart('comms',{name:'교신 요청',desc:'여유 자금이 있으면 교신 막사를 짓고, 적이 밀집하면 폭격·네이팜을, 병력이 부족하면 공수 증원을 요청한다.',run:aiPartComms,every:3});
{const _ids2=aiPartIds;aiPartIds=function(T){const r=_ids2.apply(this,arguments);return (r.length&&!r.includes('comms'))?r.concat('comms'):r;};}
