// ================================================================
// AI: 경제·회피·목표 수집·군집 경제
// 합쳐진 모듈(원래 파일): 66_ai-economy.js, 67_ai-avoid.js, 76_ai-goal-gather.js, 79_swarm-econ.js, 88_ai-eco-unlimited.js
// ================================================================

/* ---- 66_ai-economy.js ---- */
// ================= AI 경제: 채굴조 상시 운영 · 잉여 자원 환전 · 대량 증원 =================
// 파츠 aiPartEconomy (70_ai-parts.js 에서 등록). 일반 모드·탈환전 모두 구성에 포함된다.
// 1) 채굴조: 열린 광석이 있으면 값비싼 것(수레>금광>철광)·가까운 것부터 2인 조를 성향별 상한까지 동시에 보낸다.
// 2) 환전: 금속·나무·총알이 안전 재고를 넘으면 초과분을 달러로 바꾸는 헬기 주문을 넣는다.
// 3) 증원: 달러가 모이면 5인 묶음을 한 번에 여러 건 주문한다(인구 상한·주문 칸 수 한도 안에서).
const AIE={
  every:3.2,
  prof:{
    aggressive:{crews:2,keepM:70,keepW:80,keepB:220,keepMoney:40,packs:3},
    defensive:{crews:3,keepM:130,keepW:130,keepB:320,keepMoney:140,packs:2},
    tricky:{crews:3,keepM:90,keepW:100,keepB:260,keepMoney:80,packs:3},
    balanced:{crews:3,keepM:100,keepW:110,keepB:280,keepMoney:90,packs:2}
  }
};
function aiMineCrews(T){let n=0;for(const t of G.tasks.values())if(t.kind==='mine'&&t.team===T.id)n++;return n;}
// 채굴에 보낼 수 있는 병사: 원정대·소탕대·운반/교체 중인 병사와 의무 상태를 뺀 나머지(이동 중인 병사도 포함)
function aiMinePool(T){
  const A=T.ai,ex=new Set([...(A.squad||[]),...((A.purge&&A.purge.ids)||[])]);
  return G.units.filter(u=>u.team===T.id&&!u.dead&&!ex.has(u.id)&&u.state!=='crew'&&!u.fetch&&!u.wf&&!u.af&&!u.item&&!u.medTarget&&!u.after&&!['med','medwait','medmove','medqueue'].includes(u.state));
}
// 채굴 회피 구역을 한 번 타일 마스크로 만들어, 광석마다 모든 마을·자경단 무리를 다시 검사하지 않는다.
// 같은 게임 초 안에서는 AI 팀들이 함께 재사용한다. 마스크의 좌표는 기존 avSafe와 같은 타일 좌상단 기준이다.
function aiMineSafeMask(gap){
  const sec=Math.floor(G.time);
  if(G._aiMineSafe&&G._aiMineSafeSec===sec&&G._aiMineSafeGap===gap)return G._aiMineSafe;
  const blocked=new Uint8Array(G.N),w=G.w,h=G.h;
  const mark=(cx,cy,r)=>{
    const r2=r*r,x0=Math.max(0,Math.floor(cx-r)),x1=Math.min(w-1,Math.ceil(cx+r)),y0=Math.max(0,Math.floor(cy-r)),y1=Math.min(h-1,Math.ceil(cy+r));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x-cx,dy=y-cy;if(dx*dx+dy*dy<r2)blocked[y*w+x]=1;}
  };
  for(const z of avZones())mark(z.x,z.y,z.r+gap);
  for(const g of G.militia||[])if(g.n===undefined||g.n>0)mark(g.cx,g.cy,g.R+gap);
  G._aiMineSafe=blocked;G._aiMineSafeSec=sec;G._aiMineSafeGap=gap;return blocked;
}
// ---- 위협·목표 보조 (76_ai-goal-gather.js 가 채워 넣는다) ----
function aiEconMine(T,P,ctx){
  ctx=ctx||{};
  if(!G.ore)return 0;
  const pop=popOf(T.id);if(pop<(ctx.low?3:8))return 0;
  const cap=Math.min(P.crews+(ctx.goal?1:0)+(ctx.low?1:0)+(T.ai&&T.ai.wantMetal?1:0),Math.max(1,Math.floor(pop/(ctx.low?4:10))));
  let slots=cap-aiMineCrews(T);if(slots<=0)return 0;
  const w=G.w,blocked=aiMineSafeMask(ctx.goal?Math.max(3,AV.mineGap-5):AV.mineGap),limit=Math.min(G.N,slots*4),cand=[],foes=ctx.foes||[];
  for(let i=0;i<G.N;i++){
    const o=G.ore[i];if(!o||!G.open[T.id][i]||G.tasks.has(tkey('mine',i))||aiBadKey(T,tkey('mine',i)))continue;
    const x=i%w,y=(i/w)|0;
    const ug=!!G.under[i];   // 지하 광석(내 지도에 열린 동굴)은 지상 마을·자경단 구역과 무관하다 — 지하 경로로 가면 교전에 휘말리지 않는다
    if(blocked[i]&&!ctx.goal&&!ug&&!(T.ai&&T.ai.persona==='swarm'))continue;   // 군집형: 마을 근처 광석도 불이익만 받고 캔다
    const d=Math.hypot(x-T.flag.x,y-T.flag.y);
    let v=o===3?340:o===2?260:60;
    if(T.ai&&(T.ai.persona==='swarm'||T.ai.wantMetal)&&o===1)v+=300;                    // 금속이 모자란 군집형: 철광 우선
    if(ctx.goal)v=aiOreGoalValue(o,ctx.goal);
    let score=v-d*1.5;
    if(blocked[i]&&!ug)score-=80;                                   // 목표 작업: 위험해도 하되 불이익
    if(foes.length){
      const th=aiThreat(foes,x,y,14),sg=aiSegThreat(foes,T.flag.x,T.flag.y,x,y,7);
      const under=!!G.under[i]&&aiMouthSafe(T,x,y,foes);       // 땅굴 안은 지상 교전을 피할 수 있다
      if(ug){if(under)score+=70;}   // 지하는 지상 위협 판정을 건너뛴다
      else if(th>0||sg>0){
        if(ctx.low&&!ctx.goal)continue;                         // 병력이 적으면 교전 지역을 피한다
        if(th>=3&&!ctx.goal)continue;
        score-=60*th+35*sg;
      }
    }
    let at=0;while(at<cand.length&&cand[at][1]>=score)at++;
    if(at>=limit)continue;
    cand.splice(at,0,[i,score]);if(cand.length>limit)cand.pop();
  }
  if(!cand.length)return 0;
  let n=0;const pool=aiMinePool(T);if(pool.length<2)return 0;
  for(const [i] of cand){
    if(slots<=0)break;
    if(!issueWork(T.id,'mine',[[i%w,(i/w)|0]],null,2,pool)){slots--;n++;}
  }
  return n;
}
function A0(T){return T.ai&&T.ai.persona==='swarm'?320:0;}   // 군집형은 드론 재료인 금속을 팔지 않는다
function aiEconSell(T,P){
  if(!T.pad||T.order.lines.length>=SHOP.maxLines-2)return false;
  const pend=(k)=>T.order.lines.some(l=>l.kind==='trade'&&l.from===k);
  const plan=[['metal',Math.max(P.keepM,A0(T)),40,1500],['wood',Math.max(P.keepW,A0(T)),60,1500],['bullets',Math.max(P.keepB,300),120,1200]];
  let best=null,bv=0;
  for(const [k,keep,min,max] of plan){
    const extra=T.res[k]-keep;if(extra<min||pend(k))continue;
    const v=extra*RVAL[k];if(v>bv){bv=v;best=[k,Math.min(max,Math.floor(extra*.85))];}
  }
  if(!best)return false;
  return !shopAddTrade(T.id,best[0],'money',best[1]);
}
function aiEconRecruit(T,P){
  if(!T.pad)return 0;
  let n=0;
  for(let k=0;k<P.packs&&T.order.lines.length<SHOP.maxLines-1;k++){
    const pop=popOf(T.id)+pendingRecruits(T);
    if(pop+SHOP.packN>SHOP.popCap)break;
    if(T.ai&&T.ai.wantMetal&&pop>=10&&T.res.money<520)break;   // 군집형: 공방·드론 재료가 모일 때까지 달러를 아낀다
    if(T.res.money<SHOP.packCost+P.keepMoney)break;
    if(shopAddRecruit(T.id,SHOP.packN))break;
    n++;
  }
  return n;
}
function aiEconomy(T){
  const A=T.ai;if(!A||!T.flag||T.dead||G.phase!=='play')return;
  const P=AIE.prof[A.persona||'balanced']||AIE.prof.balanced;
  const e=A.eco||(A.eco={mine:0,sold:0,packs:0,gather:0,goal:''});
  const ctx={foes:aiFoePts(T),low:aiLowPop(T),goal:(A.persona==='swarm'&&A.wantMetal)?null:aiGoal(T)};   // 군집형은 금속 확보 중에는 '병력 증원' 목표로 자원을 팔지 않는다
  e.goal=ctx.goal?ctx.goal.n:'';A.ecoLow=ctx.low;
  if(ctx.low&&A.attackAt!==undefined&&A.mode!=='defend')A.attackAt=Math.max(A.attackAt,G.time+12);   // 병력이 적으면 원정 대신 채굴에 집중
  if(ctx.goal&&aiGoalTrade(T,ctx.goal))e.sold++;
  e.mine+=aiEconMine(T,P,ctx);
  e.gather+=aiEconGather(T,P,ctx);
  if(!ctx.goal&&aiEconSell(T,P))e.sold++;
  e.packs+=aiEconRecruit(T,P);
}
// 파츠 'economy'
function aiPartEconomy(T,dt){
  if(T.ai&&!T.human){T.ai.ecT=(T.ai.ecT||0)-dt;if(T.ai.ecT<=0){T.ai.ecT=AIE.every*(.9+Math.random()*.2);try{aiEconomy(T);}catch(e){console.error('AI 경제 오류',e);}}}
}

/* ---- 67_ai-avoid.js ---- */
// ================= AI: 마을·자경단 근처 회피 (기지 위치 · 채굴) =================
// 자경단은 마을(건물 무리)·마피아 중앙 거점 주변에 몰려 있으므로,
//  1) AI 깃발(=기지)은 그 지역에서 충분히 떨어진 곳에 우선 꽂고(단계적으로 기준을 낮춤),
//  2) 채굴·동굴 탐사는 마을/살아 있는 자경단 무리 근처의 광석·입구를 건너뛰고 다른 곳을 찾는다.
const AV={flagGap:[16,10,5,0,-3,-6,-9,-99],mineGap:10,villR:8,mafiaR:20};
function avZones(){
  if(G._avz)return G._avz;
  const z=[];
  try{for(const v of villageCells())z.push({x:v.x,y:v.y,r:AV.villR+Math.min(4,v.n/4)});}catch(e){}
  if(G.fort)z.push({x:G.fort.cx,y:G.fort.cy,r:G.fort.LH*1.05});
  if(G.mafia)z.push({x:G.mafia.x,y:G.mafia.y,r:AV.mafiaR});
  return G._avz=z;
}
// 마을/거점 가장자리까지 거리(안이면 음수)
function avZoneDist(x,y){let m=1e9;for(const z of avZones())m=Math.min(m,Math.hypot(x-z.x,y-z.y)-z.r);return m;}
// 살아 있는 자경단 무리 가장자리까지 거리
function avMilDist(x,y){let m=1e9;if(!G.civs||!G.militia)return m;for(const g of G.militia){if(g.n!==undefined&&g.n<=0)continue;m=Math.min(m,Math.hypot(x-g.cx,y-g.cy)-g.R);}return m;}
function avSafe(x,y,gap){return avZoneDist(x,y)>=gap&&avMilDist(x,y)>=gap;}
// AI 깃발 배치(08_flags.js aiPlaceFlags)는 AV.flagGap 단계(16→10→5→0→-3→-6…)로 기준을 낮춰 가며 avZoneDist 가 큰 곳을 찾는다.

/* ---- 76_ai-goal-gather.js ---- */
// ================= AI 경제 보강: 병력 부족 시 안전 채굴 · 목표 작업 우선 · 나무/덤불/바위 범위 채집 =================
// 66_ai-economy.js 의 aiEconomy 가 아래 함수들을 부른다.
//  · 병력이 적으면(aiLowPop) 교전 지역·적 병력에서 먼 광석만 고르고(땅굴 속 광석 가산), 원정을 미루고 채굴에 집중한다.
//  · '목표 작업'(aiGoal): 지금 가장 급한 구매(공방/강화/드론/증원)에 모자란 자원을 환전·채굴로 먼저 채운다.
//    이때는 수수료·위험 같은 불이익을 감수한다(안전 재고를 무시하고 팔고, 위험한 광석도 점수만 깎고 허용).
//  · 나무·바위·덤불을 반경 GATHER.r 칸 묶음으로 한꺼번에 채집한다(나무·바위는 철거 작업, 덤불은 'bush' 채집 작업).
const GATHER={rockMul:1,r:3,maxJobs:2,bushWork:2.2,maxHome:30,low:14};
// ---- 덤불 채집 작업 ----
const _tcGA=taskCheck;
taskCheck=function(team,kind,x,y,type){
  if(kind!=='bush')return _tcGA(team,kind,x,y,type);
  if(!inb(x,y))return '맵 밖입니다';const i=y*G.w+x;
  if(!G.brush[i])return '채집할 덤불이 없습니다';
  if(G.tasks.has(tkey('bush',i)))return '이미 예약된 작업입니다';
  return null;
};
const _gtGA=getTask;
getTask=function(team,kind,x,y,type,create){
  if(kind!=='bush')return _gtGA(team,kind,x,y,type,create);
  const i=y*G.w+x,ex=G.tasks.get(tkey('bush',i));if(ex||!create)return ex||null;
  if(!G.brush[i])return null;
  return mkTaskX(team,'bush',x,y,null,GATHER.bushWork,null,0);
};
const _ftGA=finishTask;
finishTask=function(t){
  if(t.kind!=='bush')return _ftGA(t);
  G.tasks.delete(t.key);G.brush[t.idx]=0;
  const T=G.teams[t.team],v=rint(Math.random,1,2);T.res.wood+=v;
  if(t.team===0){G.lastGain=`덤불 채집 +${v}나무`;G.gainShow=2;}
  fxPush({k:'dust',x:t.x+.5,y:t.y+.5,t:0,d:.4});
  for(const id of [...t.workers,...t.res]){const u=G.uid.get(id);if(!u)continue;u.task=null;u.state='idle';u.path=[];pickTask(u);}
};
// ---- 위협 ----
function aiFoePts(T){
  if(T._foeSec===Math.floor(G.time)&&T._foePts)return T._foePts;
  const out=[];
  for(const u of G.units)if(!u.dead&&u.team!==T.id&&!isAllyT(u.team,T.id)&&u.team>=0&&!u.lay&&u.state!=='crew')out.push([u.x,u.y]);
  for(const c of G.civs||[])if(c.mil&&!c.dead)out.push([c.x,c.y]);
  for(const v of G.vehicles)if(!v.dead&&v.team!==T.id&&!isAllyT(v.team,T.id)&&v.type!=='drone'&&v.type!=='truck')out.push([v.x,v.y],[v.x,v.y]);
  T._foeSec=Math.floor(G.time);T._foePts=out;return out;
}
function aiThreat(pts,x,y,r){let n=0;const r2=r*r;for(const p of pts){const dx=p[0]-x,dy=p[1]-y;if(dx*dx+dy*dy<r2)n++;}return n;}
function aiSegThreat(pts,x0,y0,x1,y1,r){
  const dx=x1-x0,dy=y1-y0,L2=dx*dx+dy*dy||1;let n=0;
  for(const p of pts){const t=Math.max(0,Math.min(1,((p[0]-x0)*dx+(p[1]-y0)*dy)/L2)),px=x0+dx*t,py=y0+dy*t;if((p[0]-px)**2+(p[1]-py)**2<r*r)n++;}
  return n;
}
// 땅굴 속 광석: 가장 가까운 '열린' 동굴 입구까지 길이 안전하면 지상 교전을 피해 땅굴로 들어갈 수 있다
function aiMouthSafe(T,x,y,foes){
  let best=-1,bd=1e9;
  for(const m of G.trans||[]){if(!G.open[T.id][m])continue;const mx=m%G.w,my=(m/G.w)|0,d=Math.hypot(mx-T.flag.x,my-T.flag.y);if(d<bd){bd=d;best=m;}}
  if(best<0)return false;
  const mx=best%G.w,my=(best/G.w)|0;
  return aiThreat(foes,mx,my,10)===0&&aiSegThreat(foes,T.flag.x,T.flag.y,mx,my,6)===0;
}
function aiLowPop(T){
  const pop=popOf(T.id);if(pop<=GATHER.low)return true;
  let mx=0;for(const t of G.teams)if(t&&t.id!==T.id&&!t.dead&&!isAllyT(T.id,t.id)&&t.id!==9)mx=Math.max(mx,popOf(t.id));
  return mx>0&&pop<mx*.5;
}
// ---- 목표 작업 ----
function aiGoalDef(T){
  const A=T.ai,pop=popOf(T.id)+pendingRecruits(T),list=[],ws=[...G.obSet].filter(o=>o.type==='workshop'&&!o.natural&&o.team===T.id)[0];
  const recruit=pop+SHOP.packN<=SHOP.popCap&&pop<(aiLowPop(T)?40:56)?{n:'병력 증원',need:{money:SHOP.packCost}}:null;
  const swarm=[];
  if(A.persona==='swarm'){
    if(!ws)swarm.push({n:'공방 건설',need:OB.workshop.cost});
    else if(wsTier(ws)<2){const c=wsUpgradeCost(wsTier(ws));if(c)swarm.push({n:'공방 강화',need:c});}
    else swarm.push({n:'드론 생산',need:OB.drone.cost});
  }
  return aiLowPop(T)?[recruit,...swarm]:[...swarm,recruit];
}
function aiGoal(T){
  for(const g of aiGoalDef(T)){
    if(!g)continue;const def={};let any=false;
    for(const k in g.need){const d=g.need[k]-(T.res[k]||0);if(d>0){def[k]=d;any=true;}}
    if(any)return {n:g.n,need:g.need,def};
  }
  return null;
}
function aiOreGoalValue(o,g){
  const d=ORE[o];if(!d)return 0;let v=0;
  for(const k of ['money','metal']){if(!d[k])continue;const avg=(d[k][0]+d[k][1])/2,need=g.def[k]?1.7:.6;v+=avg*(RVAL[k]||1)*need;}
  return v;
}
// 목표에 모자란 자원을 남는 자원으로 환전(수수료 감수): 목표에 쓰지 않는 자원은 최소 재고만 남기고 판다
function aiGoalTrade(T,g){
  if(!T.pad||T.order.lines.length>=SHOP.maxLines-2)return false;
  const keepMin={metal:25,wood:25,bullets:240,money:0};
  for(const r of Object.keys(g.def)){
    if(T.order.lines.some(l=>l.kind==='trade'&&l.to===r))continue;          // 이미 환전 중이면 기다린다
    let best=null,bv=0;
    for(const s of ['metal','wood','bullets','money']){
      if(s===r||g.need[s])continue;
      const extra=(T.res[s]||0)-keepMin[s];if(extra<20)continue;
      const v=extra*RVAL[s];if(v>bv){bv=v;best=s;}
    }
    if(!best)continue;
    const want=Math.ceil(g.def[r]*RVAL[r]/RVAL[best]/(1-SHOP.fee))+2,amt=Math.min(Math.floor((T.res[best]||0)-keepMin[best]),want);
    if(amt<10)continue;
    if(!shopAddTrade(T.id,best,r,amt))return true;
  }
  return false;
}
// ---- 나무·바위·덤불 범위 채집 ----
function aiGatherCluster(cx,cy,wW,wM){
  const r=GATHER.r,demo=[],bush=[];let value=0;const seen=new Set();
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    const x=Math.floor(cx)+dx,y=Math.floor(cy)+dy;if(!inb(x,y)||Math.hypot(dx,dy)>r+.4)continue;
    const i=y*G.w+x,o=G.obst[i];
    if(o&&o.natural&&(o.type==='tree'||o.type==='rock')&&!seen.has(o)&&!G.tasks.has(tkey('demo',o.idx))&&!(GATHER.curT&&aiBadKey(GATHER.curT,tkey('demo',o.idx)))){
      seen.add(o);demo.push([o.x,o.y]);value+=o.type==='tree'?6.7*wW:10.8*wM*GATHER.rockMul;
    }else if(!o&&G.brush[i]&&!G.tasks.has(tkey('bush',i))){bush.push([x,y]);value+=2.2*wW;}
  }
  return {demo,bush,value};
}
function aiGatherJobs(T){const A=T.ai;A.gJobs=(A.gJobs||[]).filter(j=>j.keys.some(k=>G.tasks.has(k)));return A.gJobs;}
function aiEconGather(T,P,ctx){
  GATHER.curT=T;
  const A=T.ai,pop=popOf(T.id);if(pop<(ctx.low?3:6)||!T.flag)return 0;
  const jobs=aiGatherJobs(T);if(jobs.length>=GATHER.maxJobs+(ctx.goal?1:0))return 0;
  const needWood=(T.res.wood<P.keepW*1.4)||(T.res.metal<P.keepM*1.2)||(ctx.goal&&(ctx.goal.def.wood||ctx.goal.def.metal));
  if(!needWood)return 0;
  const lackW=T.res.wood<P.keepW*1.4||(ctx.goal&&ctx.goal.def.wood),lackM=T.res.metal<P.keepM*1.2||(ctx.goal&&ctx.goal.def.metal),wW=lackW?1:.15,wM=lackM?1:.15;
  const blocked=aiMineSafeMask(AV.mineGap),foes=ctx.foes,fx=T.flag.x,fy=T.flag.y;
  let best=null,bs=0,tries=0;
  for(const o of G.obSet){
    if(!o.natural||(o.type!=='tree'&&o.type!=='rock'))continue;
    const d=Math.hypot(o.x-fx,o.y-fy);if(d>GATHER.maxHome)continue;
    if(((tries++)&3))continue;                                  // 후보를 성기게 훑어 비용을 줄인다
    if(blocked[o.y*G.w+o.x])continue;
    if(foes.length&&(aiThreat(foes,o.x,o.y,12)>0||aiSegThreat(foes,fx,fy,o.x,o.y,6)>0)&&!(ctx.goal&&!ctx.low))continue;
    const c=aiGatherCluster(o.x,o.y,wW,wM);const sc=c.value-d*.8;
    if(c.demo.length+c.bush.length>=3&&sc>bs){bs=sc;best=c;}
  }
  if(!best)return 0;
  const tiles=best.demo.length?best.demo[0]:best.bush[0],pool=aiMinePool(T),n=Math.min(3,Math.max(2,Math.ceil((best.demo.length+best.bush.length)/5)));
  const group=pickFree(T.id,pool,n,tiles[0],tiles[1]);if(group.length<1)return 0;
  const tasks=[];
  for(const [x,y] of best.demo){if(!taskCheck(T.id,'demo',x,y)){const t=getTask(T.id,'demo',x,y,null,true);if(t)tasks.push(t);}}
  for(const [x,y] of best.bush){if(!taskCheck(T.id,'bush',x,y)){const t=getTask(T.id,'bush',x,y,null,true);if(t)tasks.push(t);}}
  if(!tasks.length)return 0;
  orderTasks(group,tasks);A.gJobs.push({keys:tasks.map(t=>t.key)});
  return 1;
}

/* ---- 79_swarm-econ.js ---- */
// ================= 군집형 채굴 강화 + AI 채굴 작업 깜빡임 수정 =================
// 1) 군집형은 철광·바위가 밀집한 곳에 기지를 세운다(깃발 배치 가중).
// 2) 초반(12초~)부터 기지 참호에서 수직갱을 파고 가장 가까운 '닫힌 철광' 쪽으로 땅굴을 뚫어 광맥을 연다.
// 3) 철광은 항상 최우선으로 캐고, 밀집한 바위·나무는 범위로 묶어 더 크게(바위 가중 ×1.9, 작업 +1) 채집한다.
// 4) 깜빡임 수정: 길이 없어 곧바로 취소된 작업(mine/demo/bush)을 AI 가 매 틱 다시 내리던 문제 →
//    그런 목표를 기억해 두었다가 20초부터 최대 4분까지 점점 길게 건너뛴다.
const SWM={flagR:16,rockR:9,sample:900,tunCap:72,tunStart:12};
// ---- (4) 실패 목표 기억 ----
const _mkTaskXSW=mkTaskX;
mkTaskX=function(team,kind,x,y,type,work,cost,lay){const t=_mkTaskXSW(team,kind,x,y,type,work,cost,lay);if(t)t.born=G.time;return t;};
const _dropTaskSW=dropTask;
dropTask=function(t,doRefund){
  try{
    const T=G.teams[t.team];
    if(T&&T.ai&&t.born!==undefined&&G.time-t.born<15&&t.workers.size===0&&(t.kind==='mine'||t.kind==='demo'||t.kind==='bush')){
      const b=T.ai.bad||(T.ai.bad=new Map()),o=b.get(t.key)||{n:0};o.n++;o.until=G.time+Math.min(240,20*Math.pow(2,o.n-1));b.set(t.key,o);
    }
  }catch(e){}
  return _dropTaskSW(t,doRefund);
};
function aiBadKey(T,key){const b=T.ai&&T.ai.bad;if(!b)return false;const o=b.get(key);if(!o)return false;if(o.until<=G.time){return false;}return true;}
// ---- (1) 군집형 깃발 배치 ----
function swarmFlagScore(x,y){
  let s=0;const R=SWM.flagR,w=G.w;
  if(G.ore)for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){
    const a=x+dx,b=y+dy;if(a<0||b<0||a>=w||b>=G.h||dx*dx+dy*dy>R*R)continue;
    const o=G.ore[b*w+a];if(o)s+=o===1?3:o===2?1.5:1;
  }
  let rocks=0;const r2=SWM.rockR;
  for(let dy=-r2;dy<=r2;dy++)for(let dx=-r2;dx<=r2;dx++){
    const a=x+dx,b=y+dy;if(a<0||b<0||a>=w||b>=G.h||dx*dx+dy*dy>r2*r2)continue;
    const o=G.obst[b*w+a];if(o&&o.natural&&o.type==='rock'&&o.x===a&&o.y===b)rocks++;
  }
  return s+Math.min(40,rocks*.9);
}
function swarmFlagSpot(){
  let best=null,bs=-1;const md=G.cfg.minDist||20;
  for(let k=0;k<SWM.sample;k++){
    const x=rint(Math.random,3,G.w-4),y=rint(Math.random,3,G.h-4);
    if(flagCheck(x,y)||(typeof avZoneDist==='function'&&avZoneDist(x,y)<4))continue;
    let ok=true;for(const f of G.flags)if(Math.max(Math.abs(f.x-x),Math.abs(f.y-y))<md){ok=false;break;}
    if(!ok)continue;
    const sc=swarmFlagScore(x,y);if(sc>bs){bs=sc;best=[x,y];}
  }
  return best;
}
const _aiPlaceFlagsSW=aiPlaceFlags;
aiPlaceFlags=function(){
  if(typeof isDef==='function'&&isDef())return _aiPlaceFlagsSW();
  const pre=new Set();
  for(const T of G.teams){
    if(T.id===0||T.human||T.flag||!T.ai)continue;
    if(aiRollPersona(T.ai)==='swarm'){const p=swarmFlagSpot();if(p){placeFlag(T.id,p[0],p[1]);pre.add(T.id);}}
  }
  const _pf=placeFlag;
  placeFlag=function(t,x,y){if(pre.has(t)&&G.teams[t].flag)return;return _pf(t,x,y);};
  try{return _aiPlaceFlagsSW();}finally{placeFlag=_pf;}
};
// ---- (2) 초반 철광 땅굴 ----
function swarmOreTarget(T){
  let best=null,bd=1e9;const w=G.w;
  for(const kind of [1,2]){
    for(let i=0;i<G.N;i++){
      if(G.ore[i]!==kind||G.open[T.id][i])continue;
      const d=Math.hypot(i%w-T.flag.x,((i/w)|0)-T.flag.y);if(d<bd){bd=d;best=i;}
    }
    if(best!==null)break;
  }
  return best===null?null:{x:best%w,y:(best/w)|0,i:best};
}
function swarmIronOpen(T){for(let i=0;i<G.N;i++)if(G.ore[i]===1&&G.open[T.id][i])return true;return false;}
function aiSwarmTunnel(T,A,free,take){
  if(!G.ore||G.time<SWM.tunStart||free.length<1||T.trench.length<1)return true;
  if(swarmIronOpen(T)){A.oreDone=true;return false;}
  const tg=swarmOreTarget(T);if(!tg){A.oreDone=true;return false;}
  if(A.shaft===undefined){
    let bi=-1,bd=1e9;
    for(const ti of T.trench){
      if(G.trench[ti]!==T.id+1||G.up[ti])continue;
      const d=Math.hypot(ti%G.w-tg.x,((ti/G.w)|0)-tg.y);if(d<bd){bd=d;bi=ti;}
    }
    if(bi<0)return true;
    const x=bi%G.w,y=(bi/G.w)|0;
    if(taskCheck(T.id,'upg',x,y,'shaft'))return true;
    const t=getTask(T.id,'upg',x,y,'shaft',true);
    if(t){orderTasks(take(2),[t]);A.shaft=bi;A.shaftAt=G.time;}
    return true;
  }
  if(G.up[A.shaft]!==4){if(G.time-A.shaftAt>90)A.shaft=undefined;return true;}
  if(A.tunHead===undefined)A.tunHead=A.shaft;
  if(G.under[A.tunHead]!==T.id+1){   // 마지막 칸이 아직 파이는 중 — 오래 걸리면 그 칸만 다시 판다(병사가 죽었거나 작업이 취소된 경우)
    A.tunWait=(A.tunWait||G.time);
    if(G.time-A.tunWait>35){
      A.tunWait=G.time;A.tunRetry=(A.tunRetry||0)+1;
      if(A.tunRetry>3){A.tunHead=A.shaft;A.tunRetry=0;A.tunLen=Math.max(0,(A.tunLen||0)-8);}
      else issueTiles(T.id,take(Math.min(2,free.length)),'tun',[[A.tunHead%G.w,(A.tunHead/G.w)|0]]);
    }
    return true;
  }
  A.tunWait=0;
  if((A.tunLen||0)>=SWM.tunCap){A.oreDone=true;return false;}
  let cx=A.tunHead%G.w,cy=(A.tunHead/G.w)|0;const tiles=[];
  for(let s=0;s<5;s++){
    const dx=tg.x-cx,dy=tg.y-cy;
    const opts=Math.abs(dx)>=Math.abs(dy)?[[Math.sign(dx),0],[0,Math.sign(dy)||1],[0,-(Math.sign(dy)||1)]]:[[0,Math.sign(dy)],[Math.sign(dx)||1,0],[-(Math.sign(dx)||1),0]];
    let moved=false;
    for(const [ox,oy] of opts){
      if(!ox&&!oy)continue;const nx=cx+ox,ny=cy+oy;
      if(!inb(nx,ny)||G.tt[ny*G.w+nx]===2||G.under[ny*G.w+nx])continue;
      tiles.push([nx,ny]);cx=nx;cy=ny;moved=true;break;
    }
    if(!moved)break;
  }
  if(tiles.length){
    const e=issueTiles(T.id,take(Math.min(3,free.length)),'tun',tiles);
    if(!e){A.tunHead=tiles[tiles.length-1][1]*G.w+tiles[tiles.length-1][0];A.tunLen=(A.tunLen||0)+tiles.length;}
  }
  return true;
}
const _aiTunnelSW=aiTunnel;
aiTunnel=function(T,A,tf,free,take){
  if(A.persona==='swarm'&&!A.oreDone){if(aiSwarmTunnel(T,A,free,take))return;}
  return _aiTunnelSW(T,A,tf,free,take);
};
// ---- (3) 바위·나무 범위 채집 강화 ----
const _aiEconGatherSW=aiEconGather;
aiEconGather=function(T,P,ctx){
  if(!(T.ai&&T.ai.persona==='swarm'))return _aiEconGatherSW(T,P,ctx);
  const P2=Object.assign({},P,{keepM:Math.max(P.keepM,400),keepW:Math.max(P.keepW,260)}),o={mj:GATHER.maxJobs,rm:GATHER.rockMul,r:GATHER.r};
  GATHER.maxJobs=o.mj+1;GATHER.rockMul=1.9;GATHER.r=4;
  try{return _aiEconGatherSW(T,P2,ctx);}finally{GATHER.maxJobs=o.mj;GATHER.rockMul=o.rm;GATHER.r=o.r;}
};

/* ---- 88_ai-eco-unlimited.js ---- */
// ================= AI 경제: 자원 획득 상한 해제 · 제작/생산과 채굴 병행 =================
// - 재고가 충분해도 채굴·채집(나무·바위 철거)·수입(자연 건물 해체)을 멈추지 않는다. 인구가 늘수록 채굴조·채집조를 더 보낸다.
// - 남는 금속·나무·총알은 달러로 환전해 증원·제작에 쓴다(달러가 많아도 환전).
// - 제작/건설 중인 병사는 채굴·채집에 빼앗지 않는다. 채굴은 놀고 있거나 이동 중인 병사를 쓰므로 공방·차량 제작과 동시에 진행된다.
{const _am=aiMinePool;aiMinePool=function(T){
  return _am(T).filter(u=>!(u.task&&!u.task.fun&&(u.task.kind==='build'||u.task.kind==='upg'||u.task.kind==='craft')));
};}
function aiEcoScale(T){const pop=popOf(T.id);return {extra:Math.floor(pop/14),jobs:Math.floor(pop/18)};}
{const _em=aiEconMine;aiEconMine=function(T,P,ctx){
  const s=aiEcoScale(T);return _em(T,Object.assign({},P,{crews:P.crews+s.extra}),ctx);
};}
{const _eg=aiEconGather;aiEconGather=function(T,P,ctx){
  const s=aiEcoScale(T),mj=GATHER.maxJobs;GATHER.maxJobs=mj+s.jobs;
  const wv=T.res.wood*RVAL.wood,mv=T.res.metal*RVAL.metal,lowW=wv<=mv;   // 재고 가치가 낮은 쪽을 우선(다른 쪽은 낮은 가중으로 병행)
  try{return _eg(T,Object.assign({},P,{keepW:lowW?1e6:0,keepM:lowW?0:1e6}),ctx);}finally{GATHER.maxJobs=mj;}   // 재고와 무관하게 항상 '부족'으로 보고 채집(더 적은 자원에 높은 가중)
};}
{const _er=aiEconRecruit;aiEconRecruit=function(T,P){
  return _er(T,Object.assign({},P,{packs:P.packs+Math.min(3,Math.floor(T.res.money/(SHOP.packCost*3)))}));
};}
