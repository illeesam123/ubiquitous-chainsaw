// ================================================================
// 시뮬: 화염병 드론·헬리패드/정비원
// 합쳐진 모듈(원래 파일): 95_drone-molotov.js, 104_heliport-mech.js
// ================================================================

/* ---- 95_drone-molotov.js ---- */
// ================= 폭발 드론 개편: 기본 광역피해 제거 · 화염병 탑재 강화 =================
// 기본 드론: 목표에 부딪히면 1×1칸 소형 폭발(반경 .8, 화재 없음). 격추당하면 폭발 없이 추락만 한다.
// 화염병 탑재(군수공장에서 팀 단위 강화): 지금까지의 사양(체력·속도·피해량·반경) 그대로, 광역 피해가 폭발 대신 화염병 불길 효과로 터진다.
const DRONE_FIRE_COST={metal:80,wood:40};
function droneArmed(v){return !!(v&&G.teams[v.team]&&G.teams[v.team].droneFire);}
function droneBuyFire(T,quiet){
  if(!T||T.droneFire)return false;
  if(!canAfford(T,DRONE_FIRE_COST)){if(!quiet)toast('화염병 탑재 재료가 부족합니다');return false;}
  pay(T,DRONE_FIRE_COST);T.droneFire=true;
  if(!quiet&&T.id===0)toast('폭발 드론에 화염병을 탑재합니다');
  return true;
}
function droneDirect(v){   // 기본 드론: 1×1칸 소형 광역 피해(반경 .8), 화재 없음
  const x=v.x,y=v.y,R=.8,f=(d)=>1-.35*d/R;
  for(const o of [...G.obSet])if((o.natural||o.team!==v.team)&&o.type!=='workshop'){const d=Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y);if(d<=R+o.size/2)damageOb(o,155*f(Math.min(R,d)));}
  for(const u of G.units)if(!u.dead&&u.state!=='crew'&&!isAllyT(u.team,v.team)&&!u.lay){const d=Math.hypot(u.x-x,u.y-y);if(d<=R)hurt(u,115*f(d),v);}
  for(const c of G.civs||[])if(c.mil&&!c.dead){const d=Math.hypot(c.x-x,c.y-y);if(d<=R)hurt(c,115*f(d),v);}
  for(const q of [...G.vehicles])if(q!==v&&!q.dead&&!isAllyT(q.team,v.team)){const d=Math.hypot(q.x-x,q.y-y);if(d<=R)damageVehicle(q,125*f(d),v);}
}
function droneFireBlast(v){   // 화염병 드론: 기존 광역 피해 + 화염병 불길
  const x=v.x,y=v.y,r=2.25;
  for(const o of [...G.obSet])if((o.natural||o.team!==v.team)&&Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y)<=r)damageOb(o,155*(1-.5*Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y)/r));
  for(const u of G.units)if(!u.dead&&u.state!=='crew'&&!isAllyT(u.team,v.team)){const d=Math.hypot(u.x-x,u.y-y);if(d<=r)hurt(u,115*(1-.55*d/r),v);}
  for(const c of G.civs||[])if(c.mil&&!c.dead){const d=Math.hypot(c.x-x,c.y-y);if(d<=r)hurt(c,115*(1-.55*d/r),v);}
  for(const q of [...G.vehicles])if(q!==v&&!q.dead&&!isAllyT(q.team,v.team)){const d=Math.hypot(q.x-x,q.y-y);if(d<=r)damageVehicle(q,125*(1-.5*d/r),v);}
  G.zones=G.zones||[];
  G.zones.push({kind:'fire',team:v.team,x,y,r:1.9,t:7,tick:.3,seed:Math.random()*9,drone:true});   // 화염병과 같은 불길
  clearBush(x,y,2);fxPush({k:'smoke',x,y,t:0,d:1});sfx('boom',x,y);
}
{const _wb=wsDroneBlast;wsDroneBlast=function(v){
  if(!v||v._wsBlast)return;
  const shot=!!v.dead,armed=droneArmed(v);   // 이미 죽은 채 들어오면 격추
  if(armed){
    v._wsBlast=true;v.dead=true;v.hp=0;v.state='idle';v.path=[];
    droneFireBlast(v);return;
  }
  v._wsBlast=true;v.dead=true;v.hp=0;v.state='idle';v.path=[];
  if(!shot){droneDirect(v);fxPush({k:'boom',x:v.x,y:v.y,t:0,d:.35});sfx('boom',v.x,v.y);}
  else fxPush({k:'smoke',x:v.x,y:v.y,t:0,d:.8});
};}
// 공방 창: 군수공장(3단계)에 화염병 탑재 강화 버튼
{const _wr=wsPanelRender;wsPanelRender=function(o){
  _wr(o);if(!o)return;
  const T=G.teams[o.team],box=document.querySelector('#wsPanel #wsUpgradeBox');if(!box)return;
  let h=box.innerHTML;
  if(wsTier(o)<2)h+='<div style="color:var(--dim);margin-top:4px">🔥 드론 화염병 탑재: 군수공장에서 강화 가능</div>';
  else if(T.droneFire)h+='<div style="color:var(--accent);margin-top:4px">🔥 드론 화염병 탑재 완료 · 광역 피해가 화염병 불길로 터집니다</div>';
  else h+='<button data-dfire class="btn" type="button" style="width:100%;margin-top:4px">🔥 드론 화염병 탑재 · '+wsCostText(DRONE_FIRE_COST)+'</button><div style="color:var(--dim);margin-top:2px">기본 드론은 1×1칸 소형 폭발만 일으킵니다. 탑재 시 광역 피해가 화염병 불길로 터집니다.</div>';
  box.innerHTML=h;
};}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('#wsPanel [data-dfire]');if(!b||!G)return;
  const o=wsPanelObj();if(!o||wsTier(o)<2)return;
  if(droneBuyFire(G.teams[o.team]))wsPanelRender(o);
});
// (화염병 드론 표식은 97_camp-fx.js 에서 SVG 로 그린다)
// AI: 군수공장이 있고 드론을 굴리면 화염병을 탑재한다
{const _su=stAiUpgrade;stAiUpgrade=function(T){
  _su(T);
  if(!T.ai||T.dead||T.droneFire||G.phase!=='play'||G.time<90||(T.ai.dfT&&G.time-T.ai.dfT<6))return;
  T.ai.dfT=G.time;
  if(![...G.obSet].some(o=>o.type==='workshop'&&!o.natural&&o.team===T.id&&wsTier(o)>=2))return;
  if(T.res.metal>=DRONE_FIRE_COST.metal+60&&T.res.wood>=DRONE_FIRE_COST.wood+30)droneBuyFire(T,true);
};}

/* ---- 104_heliport-mech.js ---- */
// ================= 헬리패드 건축물화 · 정비원 · 무기고 대형 화재 =================
// 1) 헬리패드(heliport): 팀당 하나, 체력이 매우 높은 장애물. 파괴되면 상점·헬기를 쓸 수 없고,
//    건설 메뉴에서 많은 자원을 들여 다시 지어야 한다(파괴되기 전에는 추가 설치 불가).
// 2) 정비원(u.mech): 헬기 상점에서 구매. 전투 불가, 헬리패드 반경 안의 파손된 시설·차량을 찾아가 자동 수리.
// 3) 무기고는 '파괴'될 때(철거 제외) 오래 타는 대형 화재를 일으킨다.
const HPAD={hp:2600,cost:{money:420,wood:140,metal:220},radius:17};
OB.heliport={n:'헬리패드',size:3,hp:HPAD.hp,absorb:.8,block:false,demo:46,build:70,cost:HPAD.cost,pad:true};
BUILDS.splice(BUILDS.indexOf('medbay')+1,0,'heliport');
LODH.heliport=3;LODC.heliport=['#777a70','#5c5f56','#4a4c45'];
const MECH={cost:90,hp:120,rate:.045,vrate:.035,metal:.03,reach:1.35,think:.6};
// ---- 헬리패드 ↔ 장애물 연결 ----
function padMakeOb(T,p){   // 검사 없이 장애물 생성 (맵 생성 시 패드 자리를 그대로 쓴다)
  const d=OB.heliport,cells=[];
  for(let dy=0;dy<3;dy++)for(let dx=0;dx<3;dx++)cells.push((p.y+dy)*G.w+p.x+dx);
  for(const j of cells){const e=G.obst[j];if(e)removeOb(e);}
  const o={id:G.nextId++,type:'heliport',x:p.x,y:p.y,idx:p.y*G.w+p.x,size:3,cells,hp:d.hp,max:d.hp,team:T.id,natural:false,occ:[],occTeam:T.id,patients:[],medQueue:[],cd:0,fl:0,v:.5,aim:0};
  for(const j of cells)G.obst[j]=o;G.obSet.add(o);p.ob=o;return o;
}
{const _pf=placeFlag;placeFlag=function(team,tx,ty){const r=_pf.apply(this,arguments);const T=G.teams[team];if(T&&T.pad&&!T.pad.ob)padMakeOb(T,T.pad);return r;};}
function padTeamOf(o){for(const T of G.teams)if(T.pad&&T.pad.ob===o)return T;return null;}
{const _ao=addOb;addOb=function(type,x,y,team){
  const o=_ao.apply(this,arguments);
  if(o&&type==='heliport'&&team>=0){
    const T=G.teams[team];
    T.pad={x,y,ob:o};
    for(const j of o.cells){if(G.trench[j]===team+1){G.trench[j]=0;G.trenchHP[j]=0;}}
    if(T.heli){T.heli.state='wait';T.heli.t=0;T.heli.timer=18;T.heli.delivered=false;}
    if(team===0)toast('헬리패드 완공 · 곧 첫 헬기가 도착합니다','ok');
  }
  return o;};}
// 파괴(또는 철거)되면 패드와 헬기 상태를 정리한다
{const _ro=removeOb;removeOb=function(o){
  const T=o&&o.type==='heliport'?padTeamOf(o):null;
  const r=_ro.apply(this,arguments);
  if(T)padLost(T,o);
  return r;};}
function padLost(T,o){
  T.pad=null;
  if(T.heli){T.heli.state='wait';T.heli.t=0;T.heli.timer=HELI.interval;T.heli.delivered=true;}
  const n=T.order.lines.length;if(n)shopCancelAll(T.id);
  fxPush({k:'boom',x:o.x+1.5,y:o.y+1.5,t:0,d:1});sfx('boom',o.x+1.5,o.y+1.5);
  for(let k=0;k<5;k++)fxPush({k:'smoke',x:o.x+.5+Math.random()*2,y:o.y+.5+Math.random()*2,t:0,d:1.2});
  if(T.id===0){if(typeof closeShop==='function')closeShop();toast(`헬리패드가 파괴되었습니다! 건설 메뉴에서 다시 지어야 헬기를 부를 수 있습니다${n?' (주문은 환불)':''}`);}
}
// 설치 제한: 파괴되기 전에는 하나만, 예약 중인 건설도 포함
{const _tc=taskCheck;taskCheck=function(team,kind,x,y,type){
  if(kind==='build'&&type==='heliport'){
    if(G.teams[team].pad)return '헬리패드는 파괴되기 전까지 하나만 지을 수 있습니다';
    for(const t of G.tasks.values())if(t.kind==='build'&&t.type==='heliport'&&t.team===team)return '이미 헬리패드 건설이 예약되어 있습니다';
  }
  if(kind==='demo'){const o=G.obst[y*G.w+x];if(o&&o.type==='heliport'&&o.team===team)return '자기 헬리패드는 철거할 수 없습니다';}
  return _tc.apply(this,arguments);};}
// 헬리패드는 padAt 이 따로 막으므로 장애물 그림은 건너뛴다(drawPad 가 그린다)
{const _d=drawOb;drawOb=function(o){if(o.type==='heliport')return;return _d.apply(this,arguments);};
 const _f=drawObFull;drawObFull=function(o){if(o.type==='heliport'){if(o.hp<o.max){const z=cam.z,[sx,sy]=toS(o.x+1.5,o.y+1.5);hpBar(sx,sy-34*z,78*z,Math.max(0,o.hp/o.max),'#d0583f');}return;}return _f.apply(this,arguments);};}
// ---- 정비원 ----
function shopAddMech(team){
  const T=G.teams[team];
  if(T.order.lines.length>=SHOP.maxLines)return '주문 목록이 가득 찼습니다';
  if(popOf(team)+pendingRecruits(T)+1>SHOP.popCap)return `병력 상한(${SHOP.popCap}명)을 넘을 수 없습니다`;
  const cost={money:MECH.cost};if(!canAfford(T,cost))return '달러가 부족합니다';
  pay(T,cost);T.order.lines.push({id:G.nextId++,kind:'mech',n:1,cost});return null;
}
{const _pr=pendingRecruits;pendingRecruits=function(T){let n=_pr(T);for(const l of T.order.lines)if(l.kind==='mech')n+=l.n;return n;};}
{const _do=deliverOrder;deliverOrder=function(T){
  const mech=T.order.lines.filter(l=>l.kind==='mech');
  if(mech.length)T.order.lines=T.order.lines.filter(l=>l.kind!=='mech');
  const r=_do.apply(this,arguments);
  let n=0;for(const l of mech)for(let i=0;i<l.n;i++){const u=spawnAtPad(T);u.mech=true;u.hp=u.max=MECH.hp;u.gun=null;n++;}
  if(n&&T.id===0){toast(`헬기 도착: 정비원 +${n}`,'ok');G.lastGain='헬기 보급 정비원 +'+n;G.gainShow=5;}
  return r;};}
// 정비원은 사격하지 않는다
{const _fi=fire;fire=function(u){if(u&&u.mech)return false;return _fi.apply(this,arguments);};}
function mechPadC(T){const p=T.pad;return p?[p.x+1.5,p.y+1.5]:null;}
function mechClaimed(t,me){const id=t.mechBy;if(!id||id===me.id)return false;const o=G.uid.get(id);return !!(o&&!o.dead&&o.mech&&o.rep===t);}
function mechPick(u,T,pc){
  let best=null,bd=1e9;
  const R=HPAD.radius;
  for(const o of G.obSet){
    if(o.natural||o.team!==u.team||!(o.hp<o.max)||OB[o.type].nodemo)continue;
    if(Math.hypot(o.x+o.size/2-pc[0],o.y+o.size/2-pc[1])>R)continue;
    if(u.mskip&&u.mskip[o.id]>G.time)continue;if(mechClaimed(o,u))continue;
    const d=Math.hypot(o.x+o.size/2-u.x,o.y+o.size/2-u.y);if(d<bd){bd=d;best=o;}
  }
  for(const v of G.vehicles){
    if(v.dead||v.team!==u.team||!(v.hp<v.max)||v.alt>.02||v.state==='crew')continue;
    if(Math.hypot(v.x-pc[0],v.y-pc[1])>R)continue;
    if(u.mskip&&u.mskip[v.id]>G.time)continue;if(mechClaimed(v,u))continue;
    const d=Math.hypot(v.x-u.x,v.y-u.y)-.5;if(d<bd){bd=d;best=v;}
  }
  return best;
}
function mechCenter(t){return t.size?[t.x+t.size/2,t.y+t.size/2]:[t.x,t.y];}
function mechReach(t){return (t.size?t.size/2:.5)+MECH.reach;}
function mechThink(u,dt){
  const T=G.teams[u.team];if(!T)return;
  // 수리 중
  if(u.rep){
    const t=u.rep,c=mechCenter(t),alive=t.size?G.obSet.has(t):!t.dead;
    if(!alive||!(t.hp<t.max)||u.state!=='idle'||Math.hypot(c[0]-u.x,c[1]-u.y)>mechReach(t)+.6||!T.pad){if(t.mechBy===u.id)t.mechBy=0;u.rep=null;u.mw=0;}
    else{
      const mx=t.max,per=t.size?MECH.rate:MECH.vrate;let amt=mx*per*dt;
      const need=amt*MECH.metal;
      if(T.res.metal<need){if(T.id===0&&!(u.mwarn>G.time)){toast('수리용 금속이 부족합니다');u.mwarn=G.time+15;}u.rep=null;t.mechBy=0;u.mskip=u.mskip||{};u.mskip[t.id]=G.time+8;return;}
      T.res.metal-=need;t.hp=Math.min(mx,t.hp+amt);
      u.face=Math.atan2(c[1]-u.y,c[0]-u.x);u.mw=(u.mw||0)+dt;
      u.mfx=(u.mfx||0)-dt;if(u.mfx<=0){u.mfx=.4;fxPush({k:'spark',x:c[0]+(Math.random()-.5)*.8,y:c[1]+(Math.random()-.5)*.8,t:0,d:.18});}
      u.wait=.3;u.rep=t;return;
    }
  }
  if(u.state!=='idle'||u.queue.length||u.task||u.gar||u.garTarget)return;
  u.mt=(u.mt||0)-dt;if(u.mt>0)return;u.mt=MECH.think+Math.random()*.3;
  const pc=mechPadC(T);if(!pc)return;
  const t=mechPick(u,T,pc);if(!t)return;
  const c=mechCenter(t);
  if(Math.hypot(c[0]-u.x,c[1]-u.y)<=mechReach(t)){u.rep=t;t.mechBy=u.id;return;}
  // 대상 둘레의 걸을 수 있는 칸으로 이동
  const R=Math.ceil(mechReach(t)),cand=[];
  for(let dy=-R-1;dy<=R+1;dy++)for(let dx=-R-1;dx<=R+1;dx++){const x=Math.floor(c[0])+dx,y=Math.floor(c[1])+dy;if(!passable(x,y))continue;const d=Math.hypot(x+.5-c[0],y+.5-c[1]);if(d>mechReach(t)-.15||(t.size&&d<t.size/2))continue;cand.push([x,y,Math.hypot(x+.5-u.x,y+.5-u.y)]);}
  cand.sort((a,b)=>a[2]-b[2]);
  for(let k=0;k<Math.min(5,cand.length);k++){
    const p=findPath(Math.floor(u.x),Math.floor(u.y),cand[k][0],cand[k][1],false);
    if(p&&p.length){u.path=p;u.state='move';t.mechBy=u.id;return;}
    if(p&&!p.length){u.rep=t;t.mechBy=u.id;return;}
  }
  u.mskip=u.mskip||{};u.mskip[t.id]=G.time+6;
}
{const _su=stepUnit;stepUnit=function(u,dt){if(u.mech&&!u.dead){mechThink(u,dt);}return _su.apply(this,arguments);};}
// ---- 무기고: 파괴되면 오래 타는 대형 화재 (철거는 removeOb 만 거치므로 해당 없음) ----
function armoryBlaze(o){
  G.zones=G.zones||[];const cx0=o.x+o.size/2,cy0=o.y+o.size/2;
  G.zones.push({kind:'fire',team:-7,x:cx0,y:cy0,r:2.7,t:55,tick:.3,seed:Math.random()*9,blaze:true});
  for(let k=0;k<4;k++){const a=k*1.571+.6,d=1.5;G.zones.push({kind:'fire',team:-7,x:cx0+Math.cos(a)*d,y:cy0+Math.sin(a)*d,r:1.7,t:34+k*5,tick:.3+k*.07,seed:Math.random()*9,blaze:true});}
  for(let k=0;k<3;k++)fxPush({k:'boom',x:cx0+(Math.random()-.5)*1.6,y:cy0+(Math.random()-.5)*1.6,t:0,d:.6+k*.15});
  sfx('boom',cx0,cy0);
  if(o.team===0)toast('무기고가 파괴되어 큰 불이 났습니다!');
}
{const _dob=damageOb;damageOb=function(o,dmg){
  const arm=o&&o.type==='armory'&&G.obSet.has(o);
  const r=_dob.apply(this,arguments);
  if(arm&&!G.obSet.has(o))armoryBlaze(o);
  return r;};}
// 대형 화재는 주변 시설도 서서히 태운다
{const _se=stepExp;stepExp=function(dt){
  const r=_se.apply(this,arguments);
  for(const z of G.zones||[]){
    if(!z.blaze||z.t<=0)continue;z.btick=(z.btick||0)-dt;if(z.btick>0)continue;z.btick=.8;
    for(const o of [...G.obSet]){if(o.type==='heliport')continue;if(Math.hypot(o.x+o.size/2-z.x,o.y+o.size/2-z.y)<=z.r+o.size/2)damageOb(o,o.natural?3:5);}
  }
  return r;};}
// ---- AI 진영: 헬리패드 재건 + 정비원 구매 ----
// AI 명령이 정비원을 전선·작업으로 끌고 가지 않도록 AI 팀 정비원은 명령 대상에서 뺀다(스스로 수리만 한다).
const noAiMech=us=>Array.isArray(us)?us.filter(u=>!(u.mech&&G.teams[u.team]&&!G.teams[u.team].human)):us;
for(const nm of ['orderTasks','orderMove','orderMoveL','orderGarrison']){
  const f=globalThis[nm]||(0,eval)(`typeof ${nm}==='function'?${nm}:null`);
  if(typeof f!=='function')continue;
  (0,eval)(`(()=>{const _f=${nm};${nm}=function(us,...r){return _f.call(this,noAiMech(us),...r);};})()`);
}
function aiRebuildPad(T){
  if(T.pad||T.dead||!canAfford(T,HPAD.cost))return;
  if((T.padTry||0)>G.time)return;T.padTry=G.time+6;
  const fl=T.flag;if(!fl)return;
  let best=null,bd=1e9;
  for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){
    const x=fl.x+dx,y=fl.y+dy,d=Math.hypot(dx,dy);if(d>=bd)continue;
    if(taskCheck(T.id,'build',x,y,'heliport'))continue;best=[x,y];bd=d;
  }
  if(!best)return;
  const free=G.units.filter(u=>u.team===T.id&&!u.dead&&!u.mech&&u.state==='idle'&&!u.task&&!(u.queue&&u.queue.length)).slice(0,3);
  if(!free.length)return;
  const t=getTask(T.id,'build',best[0],best[1],'heliport',true);if(t)orderTasks(free,[t]);
}
function aiPartPadMech(T){
  if(!T.ai||T.dead)return;
  if(!T.pad){aiRebuildPad(T);return;}
  const mechs=G.units.filter(u=>u.team===T.id&&u.mech&&!u.dead).length+T.order.lines.filter(l=>l.kind==='mech').length;
  const pop=popOf(T.id)+pendingRecruits(T);
  const want=pop>=24?2:pop>=12?1:0;
  if(mechs<want&&T.order.lines.length<3&&T.res.money>=MECH.cost+120&&T.res.metal>=40&&pop<SHOP.popCap)shopAddMech(T.id);
}
aiPart('padmech',{name:'헬리패드·정비원',desc:'헬리패드가 파괴되면 재건하고, 병력이 늘면 정비원을 구매한다.',run:aiPartPadMech,every:3});
{const _ids=aiPartIds;aiPartIds=function(T){const r=_ids.apply(this,arguments);   // 팀별로 parts 를 고정한 경우에도 붙는다(수비전 제외)
  return (r.length&&!r.includes('padmech'))?r.concat('padmech'):r;};}
// ---- 정비원 그리기: GL 엔티티 층에서는 구워서(스프라이트로) 찍는다 ----
// 벡터로 바로 그리면 GL 합성 이후 화면에 얹혀 안개·비 오버레이보다 앞에 보이므로, 민간인처럼 구운 그림을 GL 층에 올린다.
{const _du=drawUnit;drawUnit=function(u){
  if(!u.mech||!GL.active)return _du(u);
  const z=cam.z,zb=sprBkt(z),[sx,sy]=toS(u.x,u.y),ox=36*zb,oy=60*zb;
  shadowEll(sx,sy,7*z,3.5*z,.3);
  const mv=u.state==='move'||u.state==='flee',fq=Math.round((u.face||0)/(Math.PI/4))&7;
  const qa=mv||u.rep?Math.round(u.anim*8)%8:0;   // 걷기·수리 동작을 8프레임으로 양자화
  const inTr=sameTeamTrench(u),by=inTr?-3*zb:0;
  const key=['mech',u.team,fq,qa,mv?1:0,u.rep?1:0,u.flash>0?1:0,inTr?1:0,zb,VROT].join('|');
  const fk=Object.assign({},u,{x:10,y:10,anim:qa/8,face:fq*Math.PI/4,state:mv?'move':'idle',rep:u.rep?1:null,sel:false,hp:1,max:1,flash:u.flash>0?1:0});
  const c=glBake(key,zb,72*zb,76*zb,ox,oy,10,10,()=>{const [bx,byy]=toS(10,10);unitBody(fk,bx,byy+by,zb,fk.flash>0?'#fff':TEAM_COL[u.team],false);});
  glPlace(c,sx,sy,ox,oy,z,zb);
  if(u.team===0&&u.sel){cx.strokeStyle='#7dff7d';cx.lineWidth=1.6;cx.beginPath();cx.ellipse(sx,sy,10*z,5*z,0,0,6.3);cx.stroke();}
  if(u.hp<u.max||u.sel)hpBar(sx,sy-27*z,14*z,Math.max(0,u.hp/u.max),u.hp>u.max*.35?'#86b45e':'#d0583f');
};}
