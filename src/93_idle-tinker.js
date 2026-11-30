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
