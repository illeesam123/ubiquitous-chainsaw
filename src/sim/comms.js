// ================================================================
// 시뮬: 교신 막사 — 공수부대 호출 · 폭격 요청
// ================================================================
// 교신 막사(comms)가 있으면 헬기 보급 상점의 '교신 요청' 에서
//  - 공수부대 호출: 인원을 정하고 호출 → 맵 타일을 누르면 헬기보다 빠르게(즉시) 그 자리에 병사가 낙하산으로 내려온다.
//    낙하 중(CALLC.drop.chuteT 초)에는 무방비(행동 불가 · 받는 피해 ×1.5)이며 위에서 천천히 내려온다.
//  - 폭격 요청: 호출 → 타일을 누르면 경고 후 그 일대에 포화가 쏟아진다(아군 피해 없음).
//    근방에 적 SAM 터렛이 있으면 포탄 일부가 아주 낮은 확률로 공중에서 요격·폭발해 피해가 줄어든다.
const CALLC={
  drop:{cost:90,chuteT:6,scatter:1.6,cd:10,max:10,dmgMul:1.5},
  bomb:{cost:{money:150,bullets:60},shells:16,radius:3.2,delay:3.5,dur:6.5,shell:62,blast:1.45,trenchDmg:105,cd:45,
        samRange:20,samP:.06,samCap:.15,airMul:.35,airBlast:.7}
};
OB.comms={n:'교신 막사',size:2,hp:420,absorb:.55,block:true,demo:14,build:36,cost:{money:100,wood:34,metal:46}};
OBDESC.comms='지원을 요청하는 무전 막사. 있으면 보급 상점에서 공수부대 호출(낙하산 병력)과 폭격 요청을 쓸 수 있습니다.';
BUILDS.splice(BUILDS.indexOf('heliport')+1,0,'comms');
LODH.comms=17;LODC.comms=['#7c846e','#5f6656','#474d3c'];
function hasComms(team){for(const o of G.obSet)if(o.type==='comms'&&!o.natural&&o.team===team)return true;return false;}

// ---- 호출 대기 상태(타일 선택) ----
const CALL={mode:null,n:3,kind:null};
function callCd(T,kind){return Math.max(0,((T.callAt&&T.callAt[kind])||0)-G.time);}
function callSetCd(T,kind){T.callAt=T.callAt||{};T.callAt[kind]=G.time+CALLC[kind].cd;}
function dropSpot(x,y){
  for(let k=0;k<30;k++){
    const a=Math.random()*6.283,r=k?Math.sqrt(Math.random())*CALLC.drop.scatter:0,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r,tx=Math.floor(px),ty=Math.floor(py);
    if(inb(tx,ty)&&passable(tx,ty)&&G.tt[ty*G.w+tx]!==2&&G.trench[ty*G.w+tx]!==255)return [px,py];
  }
  return null;
}
function callDrop(team,n,tx,ty){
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
  });
  if(team===0)toast('수송기 접근 중 — 곧 낙하합니다','ok');
  return null;
}
function callBomb(team,tx,ty){
  const T=G.teams[team],d=CALLC.bomb;
  if(!hasComms(team))return '교신 막사가 필요합니다';
  if(callCd(T,'bomb')>0)return `재호출 대기 ${Math.ceil(callCd(T,'bomb'))}초`;
  if(!inb(tx,ty))return '맵 안의 타일을 고르세요';
  if(!canAfford(T,d.cost))return '달러·총알이 부족합니다';
  pay(T,d.cost);callSetCd(T,'bomb');
  (G.bombs=G.bombs||[]).push({team,x:tx+.5,y:ty+.5,t:0,n:0,next:d.delay});
  sfx('alarm',tx+.5,ty+.5);
  callFly(tx+.5,ty+.5,2.2,null,d.delay-.5);
  if(team===0)toast('폭격 요청 접수 — 곧 포화가 쏟아집니다','ok');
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
function bombShell(b){
  const d=CALLC.bomb,a=Math.random()*6.283,r=Math.sqrt(Math.random())*d.radius,tx=b.x+Math.cos(a)*r,ty=b.y+Math.sin(a)*r;
  const sams=samNear(b.team,b.x,b.y),p=Math.min(d.samCap,d.samP*sams.length),air=sams.length&&Math.random()<p;
  const oa=b.ang,sx=tx+Math.cos(oa)*24,sy=ty+Math.sin(oa)*24;
  let def={shell:d.shell,trenchDmg:d.trenchDmg,blast:d.blast,vehicle:true};
  if(air){   // 공중 요격: 하늘에서 터져 피해·범위가 줄고 지형은 패이지 않는다
    def={shell:d.shell*d.airMul,trenchDmg:0,blast:d.blast*d.airBlast,vehicle:true};
    const s=sams[(Math.random()*sams.length)|0];
    fxPush({k:'trace',x1:s.x+.5,y1:s.y+.5,x2:tx,y2:ty,t:0,d:.3});sfx('mortar',s.x+.5,s.y+.5);s.muz=.25;s.aim=Math.atan2(ty-s.y,tx-s.x);
  }
  G.shells.push({team:b.team,x:sx,y:sy,tx,ty,t:0,d:.7,def});
}
// 수송기·폭격기 그림자: 목표 상공을 가로질러 빠르게 지나간다(중앙 통과 시 cb 실행). mid=그림자가 중앙을 지나는 시각(호출 후 초)
function callFly(x,y,dur,cb,mid){
  const ang=Math.random()*6.283;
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
  const d=CALLC.bomb,gap=d.dur/d.shells;
  for(const b of G.bombs){
    if(b.ang===undefined)b.ang=Math.random()*6.283;
    b.t+=dt;
    if(b.t<d.delay)continue;
    b.next-=dt;
    while(b.next<=0&&b.n<d.shells){bombShell(b);b.n++;b.next+=gap*(.6+Math.random()*.8);}
    if(b.n>=d.shells)b.done=true;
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
  else if(!canAfford(T,CALLC.bomb.cost)){toast('달러·총알이 부족합니다');return;}
  CALL.mode=kind;closeShop();toast(kind==='drop'?`낙하시킬 타일을 누르세요 (${CALL.n}명 · 취소: 우클릭/Esc)`:'폭격할 타일을 누르세요 (취소: 우클릭/Esc)');
}
cv.addEventListener('pointerdown',e=>{
  if(!CALL.mode||!G)return;
  e.stopImmediatePropagation();e.preventDefault();
  if(e.button!==0){callCancel('호출 취소');return;}
  const r=cv.getBoundingClientRect(),[tx,ty]=tileAt(e.clientX-r.left,e.clientY-r.top),k=CALL.mode;
  const err=k==='drop'?callDrop(0,CALL.n,tx,ty):callBomb(0,tx,ty);
  if(err)toast(err);else CALL.mode=null;
},true);
window.addEventListener('keydown',e=>{if(CALL.mode&&e.key==='Escape'){e.stopImmediatePropagation();callCancel('호출 취소');}},true);
function callRing(cxw,cyw,r,fill,stroke,lw){
  cx.beginPath();for(let i=0;i<=40;i++){const a=i/40*6.2832,p=toS(cxw+Math.cos(a)*r,cyw+Math.sin(a)*r);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]);}
  if(fill){cx.fillStyle=fill;cx.fill();}cx.strokeStyle=stroke;cx.lineWidth=lw*cam.z;cx.stroke();
}
function drawCallOverlay(){
  if(!G)return;
  for(const f of (G.fly||[]))drawPlaneShadow(f);
  const pulse=.5+.5*Math.sin(performance.now()/160);
  for(const b of (G.bombs||[])){
    const warn=b.t<CALLC.bomb.delay;
    callRing(b.x,b.y,CALLC.bomb.radius,`rgba(220,60,40,${warn?.06+.1*pulse:.1})`,`rgba(255,${warn?120:80},60,${.6+.3*pulse})`,2);
    callRing(b.x,b.y,CALLC.bomb.radius*.5,null,'rgba(255,140,80,.35)',1.2);
  }
  if(CALL.mode&&mouse){
    const [tx,ty]=tileAt(mouse.x,mouse.y),r=CALL.mode==='bomb'?CALLC.bomb.radius:CALLC.drop.scatter,col=CALL.mode==='bomb'?'255,110,70':'120,220,255';
    callRing(tx+.5,ty+.5,r,`rgba(${col},.12)`,`rgba(${col},.9)`,2);
    const p=toS(tx+.5,ty+.5);cx.fillStyle=`rgb(${col})`;cx.font=`${Math.round(11*cam.z)}px sans-serif`;cx.textAlign='center';
    cx.fillText(CALL.mode==='bomb'?'폭격 지점':`공수 ${CALL.n}명`,p[0],p[1]-14*cam.z);cx.textAlign='start';
  }
}
{const _dwo=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dwo.apply(this,arguments);try{drawCallOverlay();}catch(e){}return r;};}
{const _uh=updateHUD;updateHUD=function(){_uh.apply(this,arguments);if(G&&CALL.mode&&G.phase==='play'){const b=$('banner');b.hidden=false;b.textContent=CALL.mode==='bomb'?'폭격 요청 — 맵에서 타일을 누르세요 (우클릭/Esc: 취소)':`공수부대 ${CALL.n}명 호출 — 맵에서 타일을 누르세요 (우클릭/Esc: 취소)`;}};}

// ---- 보급 상점 '교신 요청' 구역 ----
function commsUi(){
  const body=document.querySelector('#shopDrawer .shopBody');if(!body||$('shComm'))return;
  const sec=document.createElement('section');sec.id='shComm';
  sec.innerHTML='<h3>교신 요청</h3><div class="shRow" style="align-items:center;gap:8px"><span>공수 인원</span><button class="btn" id="cmMinus" type="button">−</button><b id="cmN">3</b><button class="btn" id="cmPlus" type="button">＋</button></div>'+
    '<div class="shBtns"><button class="btn" id="shDrop" type="button">공수부대 호출<small></small></button><button class="btn" id="shBomb" type="button">폭격 요청<small></small></button></div><div id="cmInfo" style="font-size:12px;opacity:.75;margin-top:6px"></div>';
  const secs=[...body.children].filter(c=>c.tagName==='SECTION');body.insertBefore(sec,secs[1]||null);
  $('cmMinus').onclick=()=>{CALL.n=Math.max(1,CALL.n-1);renderShop(true);};
  $('cmPlus').onclick=()=>{CALL.n=Math.min(CALLC.drop.max,CALL.n+1);renderShop(true);};
  $('shDrop').onclick=()=>callStart('drop');
  $('shBomb').onclick=()=>callStart('bomb');
}
commsUi();
{const _rs=renderShop;renderShop=function(force){
  _rs.apply(this,arguments);
  if(!G||!shopOpen()||!$('shComm'))return;
  const T=G.teams[0],ok=hasComms(0),dcd=callCd(T,'drop'),bcd=callCd(T,'bomb');
  $('cmN').textContent=CALL.n;
  $('shDrop').querySelector('small').textContent=ok?`달러 ${CALLC.drop.cost*CALL.n}${dcd>0?` · 대기 ${Math.ceil(dcd)}초`:''}`:'교신 막사 필요';
  $('shBomb').querySelector('small').textContent=ok?`${costText(CALLC.bomb.cost)}${bcd>0?` · 대기 ${Math.ceil(bcd)}초`:''}`:'교신 막사 필요';
  $('shDrop').disabled=!ok||dcd>0;$('shBomb').disabled=!ok||bcd>0;
  $('cmInfo').textContent=ok?`낙하 ${CALLC.drop.chuteT}초 동안 무방비 · 폭격은 ${CALLC.bomb.delay}초 뒤 ${CALLC.bomb.shells}발. 적 SAM 근처면 일부 요격`:'건설 메뉴에서 교신 막사를 지으면 쓸 수 있습니다';
};}
