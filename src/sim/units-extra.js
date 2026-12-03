// ================================================================
// 시뮬: 보조 차량·해금·놀고 있는 병사
// 합쳐진 모듈(원래 파일): 81_vehicles2.js, 84_veh-unlock.js, 93_idle-tinker.js
// ================================================================

/* ---- 81_vehicles2.js ---- */
// ================= 오토바이 · 기관차량 =================
// 오토바이(bike): 2인승 = 운전자(제작 병사, 출입 불가) + 탑승 1명(출입 가능). 속도는 병사의 3배(6.3). 탑승자는 사거리 +2 로 발포.
// 기관차량(gunv): 5인승 = 승무원 2명(운전수 + 터렛 사수, 출입 불가) + 탑승 3명(출입 가능). 탑승자는 사거리 +1 로 발포,
//                 터렛 사수는 사거리 안의 적에게 기관포를 난사한다(움직이는 중에도 가능, 명중률 -12%).
// 탑승·하차·폭발·길찾기는 기존 차량 시스템(61_transport.js · 80_mines.js)을 그대로 쓴다.
OB.bike={n:'오토바이',size:1,build:16,cost:{money:45,metal:10,bullets:5},desc:'병사의 3배 속도. 운전자 외에 1명이 탑승해 사거리 +2 로 사격할 수 있습니다.'};
OB.gunv={n:'기관차량',size:1,build:40,cost:{money:150,metal:42,bullets:70},desc:'승무원 2명(운전수·터렛 사수)이 필요합니다. 터렛이 사거리 내 적에게 기관포를 난사하며, 3명이 탑승해 사거리 +1 로 사격할 수 있습니다.'};
VEH.bike={hp:130,speed:6.3,range:0,interval:0,damage:0,ammo:0,blast:0,trenchDmg:0,armor:0,crew:1,seats:1,paxRange:2};
VEH.gunv={hp:520,speed:3.2,range:0,interval:0,damage:0,ammo:0,blast:0,trenchDmg:0,armor:.25,crew:2,seats:3,paxRange:1,mg:{dmg:8,int:.2,range:9,cost:.5,acc:.76}};
OBDESC.bike=OB.bike.desc;OBDESC.gunv=OB.gunv.desc;
BUILDS.splice(BUILDS.indexOf('truck')+1,0,'bike','gunv');
VBOOM.bike={r:1.5,u:55,v:55,tr:30,ob:25,cr:1};
VBOOM.gunv={r:2.3,u:90,v:105,tr:70,ob:55,cr:1};
{const _fi2=facilityIcon;facilityIcon=function(type){
  const sh={
    bike:'<circle cx="34" cy="34" r="8" fill="#1f1e1a" stroke="#777" stroke-width="2"/><circle cx="64" cy="34" r="8" fill="#1f1e1a" stroke="#777" stroke-width="2"/><path d="M34 34l12-12h10l8 12M46 22l-4-6h-6" stroke="#8a8f4f" stroke-width="3" fill="none"/><rect x="44" y="20" width="12" height="6" fill="#6e7240"/>',
    gunv:'<rect x="16" y="22" width="64" height="16" rx="3" fill="#7b8047" stroke="#555a30" stroke-width="2"/><rect x="52" y="14" width="18" height="10" fill="#6e7240"/><circle cx="30" cy="40" r="6" fill="#1f1e1a"/><circle cx="66" cy="40" r="6" fill="#1f1e1a"/><rect x="26" y="14" width="3" height="10" fill="#444"/><rect x="18" y="11" width="22" height="3" fill="#2d2c27"/>'
  }[type];
  if(!sh)return _fi2(type);
  return `<svg viewBox="0 0 96 50" role="img" aria-label="${OB[type].n}"><rect x="1" y="1" width="94" height="48" rx="3" fill="#171a12"/>${sh}</svg>`;};}

// ---- 탑승자 사격 · 터렛 기관포 ----
{const _stepV2=stepVehicles;stepVehicles=function(dt){
  _stepV2(dt);
  const ws=Math.max(.3,weatherSight());
  for(const v of G.vehicles){
    if(v.dead)continue;const d=VEH[v.type];
    if(v.type!=='bike'&&v.type!=='gunv')continue;
    const mv=v.state==='move';
    for(const u of vehPax(v)){
      u.cd=(u.cd||0)-dt;if(u.cd>0)continue;
      const base=gunOf(u),g=Object.assign({},base,{range:base.range+d.paxRange/ws,acc:Math.max(.05,base.acc-(mv?.12:0))});
      if(fire(u,g,{x:v.x,y:v.y}))u.cd=base.int*(.9+Math.random()*.2);else u.cd=.35;
    }
    if(v.type==='gunv'){
      v.mgT=Math.max(0,(v.mgT||0)-dt);v.mgCd=(v.mgCd||0)-dt;
      const gu=G.uid.get((v.crew||[])[1]);
      if(gu&&!gu.dead&&v.mgCd<=0){
        gu.x=v.x;gu.y=v.y;
        const m=d.mg,g=Object.assign({},m,{acc:Math.max(.05,m.acc-(mv?.12:0))});
        if(fire(gu,g,{x:v.x,y:v.y})){v.mgAim=gu.face;v.mgT=1.1;v.muz=.08;v.mgCd=m.int*(.9+Math.random()*.2);}
        else v.mgCd=.3;
      }
    }
  }
};}

// ---- 그리기 ----
function drawBike(v,flash,team){
  const F=mkFrame(v.x,v.y,v.face),C=c=>flash?'#f6f2de':c,tc=TEAM_COL[team];
  const black='#25241f',olive='#7b8047',oliveL='#9a9f5d',uni='#5f6b3a';
  poly([F.P(-.42,-.13,0),F.P(.42,-.13,0),F.P(.42,.13,0),F.P(-.42,.13,0)],'rgba(0,0,0,.30)');
  for(const wx of [.34,-.34]){
    cyl(F,[wx,-.045,6.4],[wx,.045,6.4],6.4,'y',C(black),C('#2e2d29'),14);
    if(visN(F.N(0,1,0)))disc(F,'y',wx,.05,6.4,3.2,C('#8d918a'),10);else disc(F,'y',wx,-.05,6.4,3.2,C('#8d918a'),10);
  }
  extrude(F,[[-.24,-.07],[.22,-.07],[.22,.07],[-.24,.07]],6,11,C('#3a3c35'),{top:C('#4a4c44')});
  extrude(F,[[-.02,-.075],[.2,-.075],[.2,.075],[-.02,.075]],11,17,C(olive),{top:C(oliveL)});
  extrude(F,[[-.32,-.065],[-.02,-.065],[-.02,.065],[-.32,.065]],11,14,C(black),{top:C('#33322d')});
  wline(F.P(.34,0,6),F.P(.2,0,18),'#2b2a26',2.2);
  wline(F.P(.2,-.15,19),F.P(.2,.15,19),'#2b2a26',1.8);
  disc(F,'x',.36,0,13,2.6,C('#fff3b5'),8);
  // 운전자
  extrude(F,[[-.2,-.075],[-.04,-.075],[-.04,.075],[-.2,.075]],14,26,C(uni),{top:C('#76834a')});
  wline(F.P(-.06,-.075,24),F.P(.2,-.14,19.5),C(uni),2);wline(F.P(-.06,.075,24),F.P(.2,.14,19.5),C(uni),2);
  disc(F,'z',-.115,0,29,4.6,C('#6e7240'),12);disc(F,'z',-.115,0,29.4,3.2,C(tc),10);
  // 탑승자(있으면 뒤에 한 명 더)
  if(vehPax(v).length){
    extrude(F,[[-.38,-.07],[-.26,-.07],[-.26,.07],[-.38,.07]],14,25,C('#6a7440'),{top:C('#808c52')});
    disc(F,'z',-.32,0,28,4.4,C('#6e7240'),12);
  }
  // 안테나 + 팀 깃발
  wline(F.P(-.38,.08,14),F.P(-.38,.08,38),'#1d1d19',1.1);
  poly([F.P(-.38,.08,38),F.P(-.47,.08,35),F.P(-.38,.08,32)],tc);
  if(v.hp<v.max*.4&&!v._bake)drawDamageSmoke(v.x,v.y,v.hp<v.max*.2,v.anim);
}
function drawGunV(v,flash,team){
  const F=mkFrame(v.x,v.y,v.face),C=c=>flash?'#f6f2de':c,tc=TEAM_COL[team];
  const olive='#7b8047',oliveL='#9a9f5d',oliveD='#5d6236',black='#25241f',glass='#f2c431';
  const near=(()=>{const n=F.N(0,1,0);return n[0]+n[1]>0?1:-1;})(),far=-near,frontVis=visN(F.N(1,0,0));
  poly([F.P(-.8,-.4,0),F.P(.82,-.4,0),F.P(.82,.4,0),F.P(-.8,.4,0)],'rgba(0,0,0,.30)');
  const wheel=(wx,side)=>{
    cyl(F,[wx,side*.25,8],[wx,side*.37,8],8.4,'y',C(black),C('#2e2d29'),14);
    if(visN(F.N(0,side,0))){disc(F,'y',wx,side*.375,8,4.8,C('#4a4a44'),12);disc(F,'y',wx,side*.379,8,2.8,C('#9a9d92'),10);}
  };
  for(const wx of [.5,-.46])wheel(wx,far);
  extrude(F,[[-.74,-.26],[.74,-.26],[.74,.26],[-.74,.26]],4,10,C(black));
  extrude(F,[[-.72,-.31],[.5,-.31],[.8,-.23],[.8,.23],[.5,.31],[-.72,.31]],10,20,C(olive),{top:C(oliveL)});
  // 뒤 짐칸(열린 구조, 안쪽 어둡게)
  extrude(F,[[-.7,-.29],[-.06,-.29],[-.06,.29],[-.7,.29]],20,24,C(oliveD),{top:C('#3f4326')});
  extrude(F,[[-.64,-.23],[-.12,-.23],[-.12,.23],[-.64,.23]],20,22,C('#2e3119'));
  // 운전석
  extrude(F,[[-.02,-.3],[.42,-.3],[.42,.3],[-.02,.3]],20,31,C(olive),{top:C('#8d9253')});
  extrude(F,[[-.05,-.32],[.45,-.32],[.45,.32],[-.05,.32]],31,33,C(oliveD),{top:C('#6e7240')});
  if(frontVis){
    facePoly(F,[[.425,-.25,22],[.425,.25,22],[.425,.25,30],[.425,-.25,30]],C(glass));
    wline(F.P(.426,0,22),F.P(.426,0,30),'rgba(60,50,10,.7)',1.4);
    facePoly(F,[[.805,-.17,11],[.805,.17,11],[.805,.17,18],[.805,-.17,18]],C('#1c1b17'));
    for(const gy of [-.1,0,.1])wline(F.P(.808,gy,11.5),F.P(.808,gy,17.5),'#8d918a',1.3);
    for(const hy of [-.2,.2])disc(F,'x',.805,hy,15,2.6,C('#fff3b5'),10);
  }
  for(const s of [-1,1])if(visN(F.N(0,s,0))){
    facePoly(F,[[.05,s*.303,22],[.38,s*.303,22],[.38,s*.303,30],[.05,s*.303,30]],C(glass));
    wline(F.P(.2,s*.305,22),F.P(.2,s*.305,30),'rgba(60,50,10,.6)',1.2);
  }
  if(visN(F.N(0,near,0)))facePoly(F,[[-.55,near*.313,12],[-.2,near*.313,12],[-.2,near*.313,17],[-.55,near*.313,17]],tc);
  for(const wx of [.5,-.46])wheel(wx,near);
  // 터렛(사수가 조준)
  const tgt=(v.mgT>0&&v.mgAim!==undefined)?v.mgAim:v.face;
  if(v.turA===undefined)v.turA=v.face;
  if(!v._bake){const dA=Math.atan2(Math.sin(tgt-v.turA),Math.cos(tgt-v.turA));v.turA+=dA*.2;}
  const T2=mkFrame(v.x+F.c*-.36,v.y+F.s*-.36,v.turA),front=visN(T2.N(1,0,0)),rec=v.muz>0?-.03:0;
  disc(T2,'z',0,0,24,9,C('#2d2c27'),14);
  extrude(T2,[[-.04,-.04],[.04,-.04],[.04,.04],[-.04,.04]],24,33,C('#3b3a35'));
  const gun=()=>{
    cyl(T2,[.04+rec,0,35],[.56+rec,0,35],2.6,'x',C('#2d2c27'),C('#12110f'),10);
    cyl(T2,[.5+rec,0,35],[.66+rec,0,35],3.4,'x',C('#4a4a44'),C('#12110f'),10);
    if(v.muz>0){const p=T2.P(.7+rec,0,35),z=cam.z;cx.fillStyle='#ffd06a';cx.beginPath();cx.arc(p[0],p[1],7*z,0,6.3);cx.fill();cx.fillStyle='#fff7d0';cx.beginPath();cx.arc(p[0],p[1],3.4*z,0,6.3);cx.fill();}
  };
  if(!front)gun();
  extrude(T2,[[.06,-.15],[.11,-.15],[.11,.15],[.06,.15]],26,40,C('#6a6e5a'),{top:C('#8a8e78')});
  extrude(T2,[[-.1,-.07],[.05,-.07],[.05,.07],[-.1,.07]],26,34,C(oliveD));
  if(front)gun();
  // 안테나 + 팀 깃발
  wline(F.P(-.68,-.26*near,24),F.P(-.68,-.26*near,50),'#1d1d19',1.1);
  poly([F.P(-.68,-.26*near,50),F.P(-.78,-.26*near,47),F.P(-.68,-.26*near,44)],tc);
  if(v.hp<v.max*.4&&!v._bake)drawDamageSmoke(v.x,v.y,v.hp<v.max*.2,v.anim);
}
{const _sbv=sprBakeVeh;sprBakeVeh=function(type,team,q){
  if(type!=='bike'&&type!=='gunv')return _sbv(type,team,q);
  const a=q*Math.PI/8,v={type,team,x:10,y:10,face:a,turA:a,mgAim:a,mgT:0,muz:0,hp:1,max:1,anim:0,flash:0,_bake:true,pax:[]};
  return sprRecord(()=>{if(type==='bike')drawBike(v,false,team);else drawGunV(v,false,team);},10,10);
};}
// 스프라이트가 있으면 SVG, 조준·발사 중인 기관차량은 터렛이 돌아가야 하므로 절차적 그리기
{const _vsp=vehSprite;vehSprite=function(v,flash){
  if(v.type==='bike'||v.type==='gunv'){
    if(v.type==='bike'&&vehPax(v).length){drawBike(v,flash,v.team);return true;}   // 탑승자가 보이도록
    if(!(v.type==='gunv'&&(v.mgT>0||v.muz>0))&&_vsp(v,flash))return true;
    if(v.type==='bike')drawBike(v,flash,v.team);else drawGunV(v,flash,v.team);
    return true;
  }
  return _vsp(v,flash);
};}
{const _dv3=drawVehicle;drawVehicle=function(v){
  _dv3(v);
  if((v.type==='bike'||v.type==='gunv')&&(v.sel||vehPax(v).length)){const z=cam.z,[sx,sy]=toS(v.x,v.y);cx.fillStyle='#bfe3ff';cx.font=`${9*z}px sans-serif`;cx.fillText(`탑승 ${vehPax(v).length}/${VEH[v.type].seats}`,sx-18*z,sy+44*z);}
};}

/* ---- 84_veh-unlock.js ---- */
// ================= 차량 해금: 공방 단계별 =================
// 공방 → 오토바이·수송 트럭 / 공예소 → 기관차량·전차 / 군수공장 → 헬기·폭발 드론(드론 잠금은 72_workshop-drone.js)
const VUNL={bike:0,truck:0,gunv:1,tank:1,heli:2,drone:2};
function wsMaxTier(team){
  let t=-1;if(!G||!G.obSet)return t;
  for(const o of G.obSet)if(o.type==='workshop'&&!o.natural&&o.team===team)t=Math.max(t,wsTier(o));
  return t;
}
function vehUnlocked(team,type){return VUNL[type]===undefined||wsMaxTier(team)>=VUNL[type];}
function vehNeedText(type){return VUNL[type]===undefined?'':WS.names[VUNL[type]]+' 필요';}
{const _tc=taskCheck;taskCheck=function(team,kind,x,y,type){
  if(kind==='build'&&VUNL[type]!==undefined&&!vehUnlocked(team,type))return vehNeedText(type)+' (공방을 건설·강화하세요)';
  return _tc(team,kind,x,y,type);
};}
{const _bd=buildBuildDrawer;buildBuildDrawer=function(){
  _bd();
  let st=document.getElementById('vehLockStyle');
  if(!st){st=document.createElement('style');st.id='vehLockStyle';st.textContent='#buildList .buildCard.vlock{opacity:.48;filter:saturate(.45);cursor:not-allowed}';document.head.appendChild(st);}
  for(const type in VUNL){
    if(type==='drone')continue;   // 드론 카드는 72_workshop-drone.js 가 처리
    const b=document.querySelector(`#buildList .buildCard[data-id="${type}"]`);if(!b)continue;
    const ok=vehUnlocked(0,type),small=b.querySelector('small');
    b.disabled=!ok;b.classList.toggle('vlock',!ok);b.setAttribute('aria-disabled',String(!ok));
    if(small)small.innerHTML+=ok?'':' <br>🔒 '+vehNeedText(type);
  }
};}

/* ---- 93_idle-tinker.js ---- */
// ================= 놀고 있는 병사의 소일거리: 소품 제작 · 배회 =================
// 약 10초 이상 아무 일도 없이 서 있는 병사가, 근처(16칸)에 적이 없으면 가끔 소형 전등·울타리 같은 아주 약한 소품을 짓거나 근방을 돌아다닌다.
//  - 자원을 쓰지 않고, 철거는 거의 즉시(0.5), 철거해도 자원을 얻지 못한다.
//  - 소품 작업·배회 중에도 대기 병력으로 취급되어 '대기 병력 선택(Q)'과 HUD 대기 수에 잡히고, AI도 자유 병력으로 쓴다.
//  - 적이 가까이 오면 즉시 중단하고, 새 명령(이동·작업)을 받으면 소품 작업은 취소된다.
const TINK={idle:10,scan:.5,threat:16,radius:3.4,maxProps:14,propHp:28,work:{lamp:2.4,fence:3},chance:.55,buildShare:.42};
OB.lamp={n:'소형 전등',size:1,hp:16,absorb:0,block:false,demo:.5,cost:{},gain:{},build:2.4,fun:true,
  desc:'병사가 심심할 때 세워 두는 작은 전등. 아주 약하고 철거 시간이 거의 없으며, 밤에는 주변을 은은하게 밝힙니다.'};
OB.fence.cost={};OB.fence.build=3;
OBDESC.lamp=OB.lamp.desc;
LODH.lamp=16;LODC.lamp=['#cdb76a','#9d8c4c','#6e6334'];
SPR_TYPES.add('lamp');SPR_UNIFORM.add('lamp');
{const _dof=drawObFull;drawObFull=function(o){
  if(o.type!=='lamp')return _dof(o);
  const z=cam.z,fl=o.fl>0,L=c=>fl?'#fff':c,cxw=o.x+.5,cyw=o.y+.5,[sx,sy]=toS(cxw,cyw);
  shadowAt(cxw+.05,cyw+.04,7,3);
  wline(pt(cxw,cyw,0),pt(cxw,cyw,17),L('#3d4036'),2.2);
  wbox(cxw-.1,cyw-.1,cxw+.1,cyw+.1,0,2.6,L('#55594a'),L('#3d4036'),L('#2b2e25'),'#1c1e17');
  wbox(cxw-.14,cyw-.14,cxw+.14,cyw+.14,16,22,L('#f6e08a'),L('#d8b95a'),L('#a98a3a'),'#4a3d18');
  cx.fillStyle='rgba(255,236,160,.9)';cx.beginPath();cx.ellipse(sx,sy-19*z,2.4*z,1.5*z,0,0,6.3);cx.fill();
};}
// ---- 상태 추적 ----
function tinkFoeNear(u,r){
  const r2=r*r;
  for(const e of G.units)if(!e.dead&&e.state!=='crew'&&!isAllyT(e.team,u.team)){const dx=e.x-u.x,dy=e.y-u.y;if(dx*dx+dy*dy<r2)return true;}
  for(const v of G.vehicles)if(!v.dead&&!isAllyT(v.team,u.team)){const dx=v.x-u.x,dy=v.y-u.y;if(dx*dx+dy*dy<r2)return true;}
  return false;
}
function tinkClear(u,dropFun){
  const f=u.fun;if(!f)return;
  u.fun=null;
  if(f.t&&G.tasks.get(f.t.key)===f.t&&f.t.fun&&dropFun!==false){dropTask(f.t,false);}
  if(f.k==='wander'&&u.state==='move'){u.path=[];u.state='idle';}
}
{const _ru=releaseUnit;releaseUnit=function(u){if(u.fun)tinkClear(u);return _ru(u);};}
function tinkCount(team){let n=0;for(const o of G.obSet)if(o.fun&&o.team===team)n++;for(const t of G.tasks.values())if(t.fun&&t.team===team)n++;return n;}
// 배회·소품 제작은 병사가 놀기 시작한 자리(홈)에서 5×5칸(±2) 안으로만 한정한다.
function tinkHome(u){if(!u.tkHome)u.tkHome=[Math.floor(u.x),Math.floor(u.y)];return u.tkHome;}
function tinkBuild(u){
  const type=Math.random()<.5?'lamp':'fence',ux=Math.floor(u.x),uy=Math.floor(u.y),[hx,hy]=tinkHome(u);
  for(let k=0;k<14;k++){
    const x=hx+rint(Math.random,-2,2),y=hy+rint(Math.random,-2,2);
    if(!inb(x,y)||(x===ux&&y===uy)&&k<10)continue;
    if(tinkFunIn(x,y,1).length||taskCheck(u.team,'build',x,y,type))continue;
    if(G.trench[y*G.w+x])continue;
    const t=getTask(u.team,'build',x,y,type,true);if(!t)continue;
    t.fun=true;t.work=TINK.work[type]||3;
    orderTasks([u],[t]);                                    // (releaseUnit 이 fun 을 지우므로 명령 뒤에 표시한다)
    if(u.task!==t){if(G.tasks.get(t.key)===t&&!t.res.size&&!t.workers.size)dropTask(t,false);return false;}
    u.fun={k:'build',t};u.idleT=0;
    return true;
  }
  return false;
}
function tinkWander(u){
  const ux=Math.floor(u.x),uy=Math.floor(u.y),[hx,hy]=tinkHome(u);
  for(let k=0;k<8;k++){
    const x=hx+rint(Math.random,-2,2),y=hy+rint(Math.random,-2,2);
    if(!inb(x,y)||(x===ux&&y===uy)||G.obst[y*G.w+x])continue;
    const p=findPathL(u.lay|0,u.team,ux,uy,x,y,false,1);
    if(p&&p.length&&p.length<=9){u.path=p;u.state='move';u.fun={k:'wander'};u.idleT=0;return true;}
  }
  return false;
}
function stepTinker(dt){
  if(!G||G.phase!=='play')return;
  G._tk=(G._tk||0)+dt;const scan=G._tk>=TINK.scan;if(scan)G._tk=0;
  const sd=scan?TINK.scan:0;
  for(const u of G.units){
    if(u.dead)continue;
    const f=u.fun;
    if(f){
      if(!scan)continue;
      if(f.k==='build'){
        if(!f.t||G.tasks.get(f.t.key)!==f.t||u.task!==f.t){   // 완성 · 취소 → 소일거리 종료
          u.fun=null;u.idleT=0;
          if(u.state==='work'||u.state==='move'){u.state='idle';u.path=[];}
          continue;
        }
      }else if(u.state!=='move'||!u.path.length){u.fun=null;u.idleT=0;if(u.state==='move')u.state='idle';continue;}
      if(tinkFoeNear(u,TINK.threat))tinkClear(u);
      continue;
    }
    if(!scan)continue;
    if(u.state!=='idle'||u.lay||u.stun>0||u.state==='crew'||!isFreeUnit(u)){u.idleT=0;u.tkHome=null;continue;}
    u.idleT=(u.idleT||0)+sd;
    if(u.idleT<TINK.idle+(u.id%7))continue;
    u.idleT=TINK.idle-4-Math.random()*4;                    // 다음 시도는 몇 초 뒤
    if(Math.random()>TINK.chance||tinkFoeNear(u,TINK.threat))continue;
    if(Math.random()<TINK.buildShare&&tinkCount(u.team)<TINK.maxProps&&tinkBuild(u))continue;
    tinkWander(u);
  }
}
// 완성된 소품은 체력을 낮추고 표시를 단다
{const _ft=finishTask;finishTask=function(t){
  const r=_ft(t);
  if(t.fun&&t.kind==='build'){const o=G.obst[t.idx];if(o&&o.type===t.type){o.fun=true;o.max=o.hp=TINK.propHp;}}
  return r;
};}
// 소품 철거는 빠르게 (이미 짜인 작업도 보정)
{const _gt=getTask;getTask=function(team,kind,x,y,type,create){
  const t=_gt(team,kind,x,y,type,create);
  if(t&&kind==='demo'&&!t._fk){t._fk=1;const o=G.obst[t.idx];if(o&&o.fun)t.work=Math.min(t.work,.5);}
  return t;
};}
// 자유 병력 판정: 소일거리 중인 병사는 대기 병력으로 본다 (AI·플레이어 공통)
{const _ifu=isFreeUnit;isFreeUnit=function(u){
  if(u.fun&&!u.dead&&u.state!=='crew'&&!u.gar&&!u.garTarget)return true;
  return _ifu(u);
};}
{const _afu=aiFreeUnits;aiFreeUnits=function(T){
  const L=_afu(T),sq=new Set((T.ai&&T.ai.squad)||[]);
  for(const u of G.units)if(u.fun&&u.team===T.id&&!u.dead&&!sq.has(u.id)&&!L.includes(u))L.push(u);
  return L;
};}
{const _sw=stepWorld;stepWorld=function(dt){const r=_sw(dt);try{stepTinker(dt);}catch(e){console.error('소일거리 오류',e);}return r;};}

// 소품은 '무시': 소품이 있는 자리에도 건설·참호 작업이 가능하고, 작업을 만들 때 소품은 그냥 치워진다.
function tinkFunIn(x,y,size){
  const L=new Set();
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    if(!inb(x+i,y+j))continue;
    const o=G.obst[(y+j)*G.w+x+i];if(o&&o.fun)L.add(o);
  }
  return [...L];
}
function tinkSizeOf(kind,type){return kind==='build'?(OB[type]&&OB[type].size)||1:kind==='dig'?1:0;}
{const _tc=taskCheck;taskCheck=function(team,kind,x,y,type){
  const sz=tinkSizeOf(kind,type),L=sz?tinkFunIn(x,y,sz):[];
  if(!L.length)return _tc(team,kind,x,y,type);
  const saved=[];
  for(const o of L)for(let j=0;j<o.size;j++)for(let i=0;i<o.size;i++){const k=(o.y+j)*G.w+o.x+i;if(G.obst[k]===o){saved.push([k,o]);G.obst[k]=null;}}
  try{return _tc(team,kind,x,y,type);}finally{for(const [k,o] of saved)G.obst[k]=o;}
};}
{const _gt2=getTask;getTask=function(team,kind,x,y,type,create){
  if(create&&(kind==='build'||kind==='dig')){
    const sz=tinkSizeOf(kind,type),ex=G.tasks.get(tkey(kind,y*G.w+x));
    if(ex&&ex.fun)dropTask(ex,false);   // 소일거리 작업 자리는 양보
    for(const o of tinkFunIn(x,y,sz))removeOb(o);
  }
  return _gt2(team,kind,x,y,type,create);
};}
