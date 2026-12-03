// ================================================================
// AI: 저격·드론 러시·구조물·소탕·차량·헬기/지뢰
// 합쳐진 모듈(원래 파일): 69_ai-sniper.js, 75_ai-drone-rush.js, 82_ai-structs.js, 83_ai-hunt.js, 85_ai-motorpool.js, 87_ai-heli-mines.js
// ================================================================

/* ---- 69_ai-sniper.js ---- */
// ================= AI 저격수 운용: 덤불 매복 · 사거리 끝 사격 · 쏘고 빠지기 =================
// 1) 적이 없으면 위협 방향 근처의 덤불로 들어가 숨는다(덤불 속 병사는 발사 후 3초를 빼면 보이지 않는다).
// 2) 적이 사거리 밖(SNP.edge 비율 이상)이면 사거리 끝 ~SNP.edge 거리까지만 다가가 사격 자리를 잡는다.
// 3) 적이 너무 가깝거나(SNP.near 비율 미만) 체력이 낮으면 뒤로 빠진다.
// 4) 사격해서 노출되면(reveal) 다른 덤불·엄폐 자리로 옮겨 다시 숨는다(쏘고 이동).
// 원정대·소탕대·주둔·작업 중인 저격수는 건드리지 않는다. 조종 중에는 u.snT 로 aiRoles 의 재배치를 막는다.
const SNP={every:1.2,near:.55,edge:.9,seek:9,hideR:11,scoot:4.5,hold:3};
function snOK(x,y){if(!inb(x,y))return false;const i=y*G.w+x;return !G.obst[i]&&G.tt[i]!==2&&G.tt[i]!==4&&G.trench[i]!==255&&!G.up[i]&&!G.mouth[i];}
function snFoes(T,u,R){
  const out=[];
  for(const e of G.units){
    if(e.dead||e.state==='crew'||(e.lay|0)!==(u.lay|0)||isAllyT(e.team,T.id))continue;
    const d=Math.hypot(e.x-u.x,e.y-u.y);if(d<=R)out.push([e,d]);
  }
  if(G.civs)for(const c of G.civs){
    if(c.dead||!c.mil)continue;
    const d=Math.hypot(c.x-u.x,c.y-u.y);if(d<=R)out.push([c,d]);
  }
  return out;
}
// (cx,cy) 부근에서 조건에 맞는 최선 칸: 덤불 > 참호 > 평지. ok(x,y)로 거리 조건을 건다.
function snPick(u,cx,cy,rad,ok,prefAway){
  let best=null,bs=-1e9;
  for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++){
    const x=Math.floor(cx)+dx,y=Math.floor(cy)+dy;
    if(!snOK(x,y)||!ok(x+.5,y+.5))continue;
    const i=y*G.w+x;
    let s=(G.brush[i]?4:0)+(G.trench[i]===u.team+1?2:0)+(G.hill?G.lv[i]*.5:0)-Math.hypot(x+.5-u.x,y+.5-u.y)*.25;
    if(prefAway)s+=Math.hypot(x+.5-prefAway[0],y+.5-prefAway[1])*.05;
    if(s>bs){bs=s;best=[x,y];}
  }
  return best;
}
function aiSnipers(T){
  const A=T.ai;if(!A)return;
  const R0=WEAP.sniper.range,busy=new Set([...(A.squad||[]),...((A.purge&&A.purge.ids)||[])]);
  for(const u of G.units){
    if(u.team!==T.id||u.dead||u.gun!=='sniper'||u.lay||u.gar||u.garTarget||u.task||u.fetch||u.medTarget||u.wf||u.af||u.after||busy.has(u.id)||u.state==='work'||u.state==='crew'||u.state==='gar')continue;
    if(u.queue&&u.queue.length)continue;
    const R=R0*(typeof weatherSight==='function'?weatherSight():1);
    const foes=snFoes(T,u,R+SNP.seek);
    const here=G.brush[Math.floor(u.y)*G.w+Math.floor(u.x)];
    let nearest=null,nd=1e9;for(const [e,d] of foes)if(d<nd){nd=d;nearest=e;}
    const act=(p,why)=>{if(!p)return false;orderMove([u],p[0],p[1]);u.snT=G.time+SNP.hold;u.snW=why;return true;};
    if(!nearest){
      // 매복: 위협 방향 근처 덤불로 들어가 숨는다
      if(here||u.state==='move')continue;
      const my=T.flag,thr=typeof aiThrCentroid==='function'?aiThrCentroid(A,my.x,my.y,28):{s:0},tf=thr.s>0?thr:(G.flags.find(f=>f.team!==T.id&&G.teams[f.team].alive)||my);
      const dirx=tf.x-my.x,diry=tf.y-my.y,dl=Math.hypot(dirx,diry)||1;
      const p=snPick(u,u.x,u.y,SNP.hideR,(x,y)=>{const i=Math.floor(y)*G.w+Math.floor(x);return G.brush[i]&&Math.hypot(x-my.x,y-my.y)<=24&&((x-my.x)*dirx+(y-my.y)*diry)/dl>-2;},null);
      if(p&&G.brush[p[1]*G.w+p[0]])act(p,'ambush');
      continue;
    }
    const lowHp=u.hp<(u.max||150)*.45;
    if(nd<R*SNP.near||(lowHp&&nd<R*.8)){
      // 후퇴: 적 반대편(가능하면 본진 쪽)으로 사거리 안쪽 간격을 다시 벌린다
      if(here&&nd>R*.3&&!lowHp)continue;                       // 덤불 속이고 아직 완전히 붙지 않았으면 가만히
      const ax=u.x-nearest.x,ay=u.y-nearest.y,al=Math.hypot(ax,ay)||1,my=T.flag;
      const tx=u.x+ax/al*R*.6,ty=u.y+ay/al*R*.6;
      const p=snPick(u,tx,ty,4,(x,y)=>Math.hypot(x-nearest.x,y-nearest.y)>=nd+3,[my.x,my.y]);
      act(p||[Math.floor(clamp(tx,2,G.w-3)),Math.floor(clamp(ty,2,G.h-3))],'retreat');
      continue;
    }
    if(nd>R*SNP.edge&&nd<=R+SNP.seek){
      // 사거리 끝 사격 자리까지 접근(적 쪽으로 가되 edge 거리 이상 유지)
      if(u.state==='move'&&u.snW==='edge')continue;
      const ax=u.x-nearest.x,ay=u.y-nearest.y,al=Math.hypot(ax,ay)||1;
      const tx=nearest.x+ax/al*R*SNP.edge,ty=nearest.y+ay/al*R*SNP.edge;
      const p=snPick(u,tx,ty,3,(x,y)=>Math.hypot(x-nearest.x,y-nearest.y)<=R*.96&&Math.hypot(x-nearest.x,y-nearest.y)>=R*SNP.near+2,null);
      act(p,'edge');
      continue;
    }
    // 사거리 안: 쏜 직후(노출)면 자리를 옮겨 다시 숨는다
    if((u.reveal||0)>.5&&(u.snMv||0)<G.time){
      const p=snPick(u,u.x,u.y,Math.ceil(SNP.scoot+3),(x,y)=>{const dd=Math.hypot(x-nearest.x,y-nearest.y),m=Math.hypot(x-u.x,y-u.y);return m>=SNP.scoot&&dd<=R*.96&&dd>=R*SNP.near+2;},null);
      if(p){act(p,'scoot');u.snMv=G.time+SNP.scoot*1.6;}
    }
  }
}
// 파츠 'sniper'
function aiPartSniper(T,dt){
  if(T.ai&&!T.human&&G.phase==="play"){T.ai.snT=(T.ai.snT||0)-dt;if(T.ai.snT<=0){T.ai.snT=SNP.every;try{aiSnipers(T);}catch(e){console.error('AI 저격수 오류',e);}}}
}

/* ---- 75_ai-drone-rush.js ---- */
// ================= AI 성향 '군집(swarm)': 폭발 드론 주력 · 공세 우선 · 적진 돌입 =================
// 공방을 군수공장까지 키워 폭발 드론을 쉬지 않고 찍어 내고, 몇 기가 모이면 한꺼번에 날려 적 포대·병력 밀집지를 때린다.
// 드론이 터져 방어가 무너지는 동안 지상 병력도 곧바로 출격(공세 우선 · 돌격 전술 가중)해 적진으로 진입한다.
//  - 성향 확률: 약 20% (18_ai-brain.js 에서 정함) · 파츠 'droneRush' 는 AIPERSONA.swarm 에만 붙는다 → 다른 성향에 쓰려면 AIPERSONA 에 추가
//  - 조정값은 아래 DR 객체
const DR={every:2.5,minLaunch:3,saturate:6,maxAlive:12,samAvoid:27,jitter:.7};
AIP.swarm={delay:.45,frac:.85,ready:.5,ret:3,dig:.8,w:{rush:.45,frontal:.3,flank:.25,ambush:0}};
AI_WPREF.swarm={assault:5,pistol:2,lmg:1,sniper:1,at:2};
AIE.prof.swarm={crews:4,keepM:15,keepW:70,keepB:200,keepMoney:30,packs:3};
function drFoes(T){return G.teams.filter(t=>t&&t.id!==T.id&&!t.dead&&!isAllyT(T.id,t.id)&&t.id!==9);}
function drSams(T){const a=[];for(const o of G.obSet)if(o.type==='mortar'&&stLv(o)>=2&&(o.natural||!isAllyT(T.id,o.team)))a.push([o.x+.5,o.y+.5]);return a;}
function drSamCover(sams,x0,y0,x1,y1){   // 직선 비행경로가 SAM 사거리에 걸치는 길이 비율
  let hit=0;const N=8;for(let k=1;k<=N;k++){const x=x0+(x1-x0)*k/N,y=y0+(y1-y0)*k/N;if(sams.some(s=>Math.hypot(s[0]-x,s[1]-y)<DR.samAvoid))hit++;}return hit/N;
}
function drTargets(T,foes){
  const out=[],ids=new Set(foes.map(t=>t.id)),W={mg:3.2,bunker:3,tower:2.8,mortar:2.4,medbay:2.6,workshop:2,armory:3,sandbag:1.1,wire:1,fence:.8};
  for(const o of G.obSet){if(o.natural||!ids.has(o.team))continue;const w=W[o.type];if(!w)continue;const lv=stLv(o)||0;if(w<=1.1&&lv<1)continue;   // 일반 장애물은 건너뛰고 강화된 것만
    out.push({kind:'ob',e:o,x:o.x+(o.size||1)/2,y:o.y+(o.size||1)/2,w:w+lv*.5});}
  const us=G.units.filter(u=>!u.dead&&u.state!=='crew'&&ids.has(u.team)&&!u.lay);
  for(const u of us){let n=0;for(const q of us)if(q!==u&&Math.hypot(q.x-u.x,q.y-u.y)<3)n++;if(n>=2)out.push({kind:'unit',e:u,x:u.x,y:u.y,w:1.2+n*.9});}
  for(const c of G.civs||[])if(c.mil&&!c.dead&&isReclaim()){let n=0;for(const q of G.civs)if(q!==c&&q.mil&&!q.dead&&Math.hypot(q.x-c.x,q.y-c.y)<3)n++;if(n>=1)out.push({kind:'civ',e:c,x:c.x,y:c.y,w:1+n*.6});}
  for(const v of G.vehicles)if(!v.dead&&ids.has(v.team)&&v.type!=='drone')out.push({kind:'vehicle',e:v,x:v.x,y:v.y,w:2.2});
  return out;
}
function aiPartDroneRush(T,dt){
  if(!T.ai||T.dead||G.phase!=='play'||((G.cfg&&G.cfg.mode)==='defense'))return;
  const A=T.ai,mine=G.vehicles.filter(v=>v.team===T.id&&v.type==='drone'&&!v.dead);
  // 0) 금속 확보: 드론 한 기(금속 50)를 몇 기 찍을 만큼 없으면 철광 채굴을 우선하고, 달러가 있으면 금속을 사 온다
  const dm=OB.drone.cost.metal,ws0=[...G.obSet].find(o=>o.type==='workshop'&&!o.natural&&o.team===T.id),tier=ws0?wsTier(ws0):-1;
  const needM=tier<0?110:tier===0?80:tier===1?120:dm*3,needW=tier===0?45:tier===1?85:0;   // 공방 건설 100 · 공예소 70 · 군수공장 110(+목재) → 그다음 드론 50씩
  A.wantMetal=T.res.metal<needM;
  if(T.pad&&T.res.money>=140&&T.order.lines.length<SHOP.maxLines-1){
    const pend=k=>T.order.lines.some(l=>l.kind==='trade'&&l.to===k);
    if(T.res.metal<needM&&!pend('metal'))shopAddTrade(T.id,'money','metal',Math.min(Math.floor(T.res.money*.5),240));
    else if(T.res.wood<needW&&!pend('wood'))shopAddTrade(T.id,'money','wood',Math.min(Math.floor(T.res.money*.4),160));
  }
  // 0') 초반 철광 땅굴(79_swarm-econ.js): 코어 틱이 못 닿는 시기에도 직접 이어 판다
  if(!A.oreDone&&typeof aiSwarmTunnel==='function'){const fr=aiFreeUnits(T);try{aiSwarmTunnel(T,A,fr,n=>fr.splice(0,n));}catch(e){console.error('군집 땅굴 오류',e);}}
  // 1) 생산: 군수공장이 있으면 드론 건설 주문을 쉬지 않는다(동시에 최대 2건)
  if(wsHasFactory(T.id)){
    const inflight=[...G.tasks.values()].filter(q=>q.kind==='build'&&q.type==='drone'&&q.team===T.id).length;
    if(mine.length+inflight<DR.maxAlive&&inflight<2&&T.res.metal>=OB.drone.cost.metal+0)wsAiDroneBuild(T,aiFreeUnits(T));
  }
  // 2) 이미 날아가는 드론: 움직이는 목표는 현재 위치로 목적지를 갱신
  for(const v of mine){const tg=v.aiTarget;if(!tg||!v.droneDest)continue;
    if(tg.kind==='ob'?!G.obSet.has(tg.e):tg.e.dead){v.aiTarget=null;continue;}
    if(tg.kind!=='ob'){v.droneDest.x=tg.e.x;v.droneDest.y=tg.e.y;}}
  // 3) 발진: 대기 중인 드론이 일정 수 모이면 목표를 나눠서 한꺼번에
  const idle=mine.filter(v=>!v.droneDest);
  if(!idle.length)return;
  const foes=drFoes(T);if(!foes.length)return;
  const tg=drTargets(T,foes);if(!tg.length)return;
  const sams=drSams(T),cx0=idle.reduce((a,v)=>a+v.x,0)/idle.length,cy0=idle.reduce((a,v)=>a+v.y,0)/idle.length;
  // SAM 이 닿는 경로면 포화 숫자를 채울 때까지 기다린다
  const probe=tg.slice().sort((a,b)=>Math.hypot(a.x-cx0,a.y-cy0)-Math.hypot(b.x-cx0,b.y-cy0))[0];
  const covered=sams.length&&drSamCover(sams,cx0,cy0,probe.x,probe.y)>0;
  const need=covered?DR.saturate:DR.minLaunch,waited=G.time-(A.drLast||0);
  if(idle.length<need&&!(waited>70&&idle.length>=2&&!covered))return;
  const w=new Map(tg.map(t=>[t,t.w-Math.hypot(t.x-cx0,t.y-cy0)*.012]));
  for(const v of idle){
    let best=null,bs=-1e9;
    for(const t of tg){let s=w.get(t);if(sams.length&&drSamCover(sams,v.x,v.y,t.x,t.y)>0)s-=1.8;if(s>bs){bs=s;best=t;}}
    if(!best)break;
    w.set(best,w.get(best)*.55);   // 같은 목표에 몰리지 않도록 분산
    v.aiTarget=best;v.path=[];v.state='move';v.target=null;v.droneSense=0;
    v.droneDest={x:best.x+(Math.random()-.5)*DR.jitter,y:best.y+(Math.random()-.5)*DR.jitter};
  }
  A.drLast=G.time;
  // 4) 공세 우선: 드론이 방어를 흔드는 동안 지상 병력도 곧바로 출격
  A.attackAt=Math.min(A.attackAt===undefined?1e9:A.attackAt,G.time+6);
}
aiPart('droneRush',{name:'드론 군집 공세',desc:'폭발 드론을 쉬지 않고 생산해 한꺼번에 발진시키고, 지상 병력은 곧바로 적진에 돌입시킨다(성향 swarm 전용).',run:aiPartDroneRush,every:DR.every});
AIPERSONA.swarm=['droneRush'];

/* ---- 82_ai-structs.js ---- */
// ================= AI 구조물 운용: 필요할 때만 짓고, 지었으면 병사를 배치하고, 배치된 것부터 최대한 강화 =================
// 이전: 구조물은 계속 짓는데 주둔은 '병력 비율 상한 + 기지 11칸 이내 + 틱당 1명'으로 막혀 빈 구조물이 쌓였고, 강화는 무작위로 14초에 하나였다.
const AISTR={
  gunTypes:t=>{const d=OB[t];return !!(d&&d.slots&&!d.building&&(d.gun||t==='mortar'||t==='medbay'));},
  garFrac:{aggressive:.34,defensive:.62,tricky:.45,balanced:.48,swarm:.3},
  every:1.5,          // 배치 점검 주기(초)
  upEvery:5,          // 강화 주기(초)
  moneyKeep:70        // 강화 후에도 남겨 둘 달러
};
function aiStructSeats(T){
  // 구조물별 빈 자리(오는 중인 병사 포함)와 지금 배치된 병사 수
  const tg=new Map();for(const u of G.units)if(!u.dead&&u.team===T.id&&u.garTarget)tg.set(u.garTarget,(tg.get(u.garTarget)||0)+1);
  const list=[];let staffed=0,seats=0;
  for(const o of G.obSet){
    if(o.natural||o.fun||o.team!==T.id||!AISTR.gunTypes(o.type))continue;
    const d=OB[o.type],on=o.occ.length+(tg.get(o)||0),need=d.slots-on;
    seats+=d.slots;staffed+=on;list.push({o,need,on});
  }
  return {list,staffed,seats,empty:list.filter(s=>s.need>0)};
}
function aiGarrisoned(T){let n=0;for(const u of G.units)if(!u.dead&&u.team===T.id&&(u.gar||u.garTarget))n++;return n;}
function aiStaffStructs(T){
  if(!T.ai||T.human)return;
  const A=T.ai;if(A.stfAt&&G.time-A.stfAt<AISTR.every)return;A.stfAt=G.time;
  const S=aiStructSeats(T);if(!S.empty.length)return;
  const pop=G.units.filter(u=>u.team===T.id&&!u.dead&&u.state!=='crew').length;
  let room=Math.ceil(pop*(AISTR.garFrac[A.persona]||.45))-aiGarrisoned(T);
  if(room<=0)return;
  const foes=G.flags.filter(f=>f.team!==T.id&&G.teams[f.team].alive),my=T.flag||{x:0,y:0};
  let ef=null,bs=1e9;for(const f of foes){const s=Math.hypot(f.x-my.x,f.y-my.y);if(s<bs){bs=s;ef=f;}}
  // 전방(적 깃발에 가까운) 구조물, 화력 구조물 먼저. 의무 막사는 마지막
  const pr=s=>(s.o.type==='medbay'?1e3:0)+(ef?Math.hypot(s.o.x-ef.x,s.o.y-ef.y):0)-(s.on>0?15:0);
  S.empty.sort((a,b)=>pr(a)-pr(b));
  const free=aiFreeUnits(T);if(!free.length)return;
  for(const s of S.empty){
    if(room<=0||!free.length)break;
    const o=s.o;let n=Math.min(s.need,room,free.length);
    free.sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y));
    const pick=free.splice(0,n);
    const got=orderGarrison(pick,o);
    room-=got;
    // 길이 없어 못 들어간 병사는 다시 후보에 돌려놓는다
    for(const u of pick)if(!u.garTarget&&!u.gar)free.push(u);
  }
}
// ---- 필요할 때만 짓는다 ----
{const _abn=aiBuildNear;aiBuildNear=function(T,free,take,focus,types){
  const S=aiStructSeats(T),pop=popOf?popOf(T.id):teamCount(T.id);
  const empty=S.empty.length,emptySeats=S.empty.reduce((a,s)=>a+s.need,0);
  // 주둔 구조물은 (1) 빈 자리가 남아 있지 않고 (2) 총 자리 수가 병력의 일정 비율 미만일 때만 새로 짓는다
  const cap=Math.max(4,Math.round(pop*(AISTR.garFrac[T.ai&&T.ai.persona]||.45)*1.25));
  const allowGun=emptySeats<=1&&S.seats<cap&&free.length>=2;
  const f=types.filter(t=>AISTR.gunTypes(t)?allowGun:(typeof vehUnlocked!=='function'||vehUnlocked(T.id,t)));
  if(!f.length)return;
  return _abn(T,free,take,focus,f);
};}
// ---- 배치 + 배치된 구조물부터 강화 ----
stAiUpgrade=function(T){
  aiStaffStructs(T);
  if(T.stAt&&G.time-T.stAt<AISTR.upEvery)return;
  const S=aiStructSeats(T),on=new Map(S.list.map(s=>[s.o,s.on]));
  let best=null,bsc=-1e9;
  for(const o of G.obSet){
    if(o.natural||o.team!==T.id||!UPT[o.type]||stUpgradeErr(o,T.id))continue;
    const c=UPT[o.type].cost[stLv(o)+1],cost=RK.reduce((a,k)=>a+(c[k]||0),0);
    if(T.res.money-(c.money||0)<AISTR.moneyKeep)continue;
    const gun=AISTR.gunTypes(o.type),n=on.get(o)||0;
    if(gun&&n===0)continue;                         // 병사가 없는 화력 구조물은 강화하지 않는다
    const sc=(gun?100+n*20:30)-stLv(o)*12-cost*.15+(o.hp<o.max*.6?15:0);
    if(sc>bsc){bsc=sc;best=o;}
  }
  if(!best)return;
  T.stAt=G.time;stUpgrade(best,T.id);
};

/* ---- 83_ai-hunt.js ---- */
// ================= AI 소탕: 적 기지 도달 후 남은 적 추격·사살 → 적이 없으면 적 구조물 철거 =================
// 이전: 원정 부대가 적 헬리패드 근처(깃발 5칸 앞)에 도착한 뒤, 11칸 안에 '보이는' 적이 없으면 제자리에서 맴돌았다.
// 지금: 도착하면 맵 전체의 적 병사·차량(덤불·건물 안·지하 포함)의 위치를 직접 인식해 추격하고,
//       더 쫓을 지상 목표가 없으면 적이 지은 장애물마다 병사를 하나씩 배정해 철거한다.
const HUNT={every:2.2,reach:12,bad:30,garSiege:20,maxCrews:12};
function aiHostile(T,t){return t!==T.id&&!isAllyT(t,T.id);}
function aiHuntTargets(T){
  const L=[];
  for(const e of G.units){
    if(e.dead||e.state==='crew'||!aiHostile(T,e.team))continue;
    L.push({k:'u:'+e.id,e,x:e.x,y:e.y,lay:e.lay|0,gar:e.gar&&G.obSet.has(e.gar)?e.gar:null});
  }
  for(const v of G.vehicles){
    if(v.dead||!aiHostile(T,v.team)||v.type==='drone')continue;
    if(VEH[v.type].air&&v.alt>.02)continue;            // 날고 있는 헬기는 지상 병력이 쫓을 수 없다
    L.push({k:'v:'+v.id,e:v,x:v.x,y:v.y,lay:0,gar:null});
  }
  return L;
}
function aiRazeList(T){
  const L=[];
  for(const o of G.obSet){
    const d=OB[o.type];
    if(!d||o.natural||o.team<0||!aiHostile(T,o.team)||d.nodemo)continue;
    L.push(o);
  }
  return L;
}
function aiHunt(T,A,sq,tf,sx,sy){
  if(HUNT.off)return false;
  if(Math.hypot(sx-tf.x,sy-tf.y)>HUNT.reach+G.w*.05&&!A.hunting)return false;
  if(A.hAt!==undefined&&G.time-A.hAt<HUNT.every)return !!A.hunting;
  A.hAt=G.time;A.hBad=A.hBad||{};A.hSeen=A.hSeen||{};
  const men=sq.filter(u=>u&&!u.dead&&!u.lay&&u.state!=='crew'&&!['med','medwait','medmove','medqueue'].includes(u.state));
  if(!men.length)return false;
  const tg=aiHuntTargets(T).filter(t=>!(A.hBad[t.k]&&G.time-A.hBad[t.k]<HUNT.bad));
  const surf=tg.filter(t=>!t.lay);
  // ── 1. 추격 · 사살 ──
  if(tg.length){
    A.hunting=true;A.mode='hunt';
    const idle=men.filter(u=>!(u.task&&u.state==='work')&&!u.queue.length);
    for(const u of idle){
      // 가까운 지상 목표부터. 이미 쫓는 목표가 살아 있고 이동 중이면 그대로 둔다
      if(u.state==='move'&&u.hT&&G.time-u.hT.at<9&&tg.some(t=>t.k===u.hT.k))continue;
      let best=null,bd=1e9;
      for(const t of surf){const d=Math.hypot(t.x-u.x,t.y-u.y)+(t.gar?4:0);if(d<bd){bd=d;best=t;}}
      if(!best){ // 지하에 있는 적만 남음 → 열린 통로로 내려가 추격
        for(const t of tg){const d=Math.hypot(t.x-u.x,t.y-u.y);if(d<bd){bd=d;best=t;}}
        if(!best)continue;
        const er=orderMoveL([u],Math.floor(best.x),Math.floor(best.y),best.lay);
        if(er||(u.state!=='move'&&!u.after))A.hBad[best.k]=G.time;
        u.hT={k:best.k,at:G.time};continue;
      }
      const near=Math.hypot(best.x-u.x,best.y-u.y);
      if(best.gar){ // 건물 안의 적: 사거리까지 접근해 사격, 오래 걸리면 건물을 부순다
        const f=A.hSeen[best.k]=A.hSeen[best.k]||G.time;
        if(G.time-f>HUNT.garSiege&&G.obSet.has(best.gar)){
          const e=getTask(T.id,'demo',best.gar.x,best.gar.y,null,true);
          if(e){orderTasks(men.slice(0,3).filter(m=>!m.task),[e]);continue;}
        }
        if(near>5)orderMove([u],Math.round(best.x),Math.round(best.y));
        u.hT={k:best.k,at:G.time};continue;
      }
      if(near>1.8){
        orderMove([u],Math.round(best.x),Math.round(best.y));
        if(u.state!=='move'&&!u.after)A.hBad[best.k]=G.time;       // 길이 없다 → 잠시 제외
      }
      u.hT={k:best.k,at:G.time};
    }
    return true;
  }
  // ── 2. 쫓을 적이 없다 → 적 구조물을 하나씩 맡아 철거 ──
  const list=aiRazeList(T);
  if(!list.length){A.hunting=false;return false;}
  A.hunting=true;A.mode='raze';
  const taken=new Set();
  for(const u of men)if(u.task&&u.task.kind==='demo')taken.add(u.task.idx);
  const crew=men.filter(u=>!(u.task&&u.state==='work')&&!u.queue.length&&u.state!=='move');
  if(!crew.length)return true;
  list.sort((a,b)=>Math.hypot(a.x-sx,a.y-sy)-Math.hypot(b.x-sx,b.y-sy));
  let n=0;
  for(const o of list){
    if(!crew.length||n>=HUNT.maxCrews)break;
    if(taken.has(o.idx)||G.tasks.has(tkey('demo',o.idx)))continue;
    const t=getTask(T.id,'demo',o.x,o.y,null,true);if(!t)continue;
    // 가까운 병사 한 명(큰 구조물은 두 명)을 배정
    crew.sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y));
    const k=(OB[o.type].size||1)>=2||OB[o.type].building?2:1;
    orderTasks(crew.splice(0,k),[t]);n++;
  }
  return true;
}

/* ---- 85_ai-motorpool.js ---- */
// ================= AI 차량 운용: 공방 건설·강화 + 전차 외 차량 전략 =================
// 성향별로 전략(plan) 하나를 고르고, 그 전략에 필요한 공방 단계까지 공방을 짓고 강화한 뒤 차량을 만들어 운용한다.
//  armor   (기갑 돌파)   : 전차 여러 대가 원정 부대와 함께 전진 (기존 진격 로직이 전차를 따라붙게 함)
//  raider  (오토바이 기습): 오토바이에 병사를 태워 적의 외톨이 병사·채굴 병사를 치고 빠진다
//  mech    (기계화 수송)  : 수송 트럭이 대기 병력을 싣고 원정 부대 곁으로 실어 나르고, 기관차량이 호위한다
//  support (기관차량 지원): 기관차량이 원정 부대를 따라가거나 본진 위협 지점으로 달려가 터렛으로 제압
// 군집형은 자기 드론 전략이 있으므로 제외한다.
const AIMP={
  on:true,prodEvery:4,opsEvery:1.5,
  weights:{aggressive:[['raider',.4],['armor',.35],['mech',.25]],defensive:[['support',.6],['armor',.25],['mech',.15]],tricky:[['raider',.55],['mech',.25],['support',.2]],balanced:[['armor',.3],['mech',.3],['raider',.2],['support',.2]]},
  want:{armor:{tank:3},raider:{bike:3},mech:{truck:1,gunv:1},support:{gunv:2,tank:1}},
  minTime:70,minPop:9
};
function aiMpPick(A){
  const w=AIMP.weights[A.persona];if(!w)return null;
  let r=Math.random(),s=0;for(const [k,p] of w){s+=p;if(r<=s)return k;}return w[0][0];
}
function aiMpCount(T,type){
  let n=0;for(const v of G.vehicles)if(!v.dead&&v.team===T.id&&v.type===type)n++;
  for(const q of G.tasks.values())if(q.kind==='build'&&q.type===type&&q.team===T.id)n++;
  return n;
}
function aiMpBuild(T,type,free){
  const d=OB[type],need=Math.max(1,VEH[type].crew||1);
  if(free.length<need||!canAfford(T,d.cost)||T.res.bullets<(d.cost.bullets||0)+60)return false;
  let best=null,bs=1e9;const tf=T.flag;
  for(let k=0;k<40;k++){
    const ti=T.trench[Math.floor(Math.random()*T.trench.length)];if(ti===undefined)return false;
    const x=(ti%G.w)+rint(Math.random,-1,1),y=((ti/G.w)|0)+rint(Math.random,-1,1);
    if(taskCheck(T.id,'build',x,y,type))continue;
    const dd=Math.hypot(x-tf.x,y-tf.y);if(dd<bs){bs=dd;best=[x,y];}
  }
  if(!best)return false;
  const t=getTask(T.id,'build',best[0],best[1],type,true);if(!t)return false;
  free.sort((a,b)=>Math.hypot(a.x-best[0],a.y-best[1])-Math.hypot(b.x-best[0],b.y-best[1]));
  orderTasks(free.splice(0,need+(need>1?1:0)),[t]);return true;
}
// 놀고 있는 병사가 없어도 공방·차량 제작은 해야 하므로, 원정 부대·주둔·치료 중이 아닌 병사(채집 중 포함)를 끌어다 쓴다
function aiMpPool(T,n){
  const L=aiFreeUnits(T);if(L.length>=n)return L;
  const sq=new Set((T.ai&&T.ai.squad)||[]);
  const ex=G.units.filter(u=>u.team===T.id&&!u.dead&&u.state!=='crew'&&!u.lay&&!u.gar&&!u.garTarget&&!sq.has(u.id)&&!u.medTarget&&!['med','medwait','medmove','medqueue'].includes(u.state)&&!(u.task&&u.task.kind==='build')&&!L.includes(u));
  return L.concat(ex);
}
function aiMotorProd(T,A){
  const mp=A.mp,want=AIMP.want[mp.plan];if(!want)return;
  const types=Object.keys(want),reqTier=Math.max(...types.map(t=>VUNL[t]));
  const pop=popOf(T.id),free=aiMpPool(T,3);
  const os=[...G.obSet].filter(o=>o.type==='workshop'&&!o.natural&&o.team===T.id);
  const wsPending=[...G.tasks.values()].some(q=>q.kind==='build'&&q.type==='workshop'&&q.team===T.id);
  if(!os.length){
    if(!wsPending&&G.time>=AIMP.minTime&&pop>=AIMP.minPop&&T.res.metal>=OB.workshop.cost.metal+20)wsAiBuild(T,free);
    return;
  }
  const o=os[0];
  if(wsTier(o)<reqTier&&T.res.metal>=(WS.upgrade[wsTier(o)+1].metal||0)+15){wsUpgrade(o,true);return;}
  if([...G.tasks.values()].some(q=>q.kind==='build'&&VEH[q.type]&&q.team===T.id))return;   // 한 번에 한 대
  const cap=Math.max(1,Math.ceil(pop/8));
  for(const ty of types){
    if(!vehUnlocked(T.id,ty))continue;
    if(aiMpCount(T,ty)>=Math.min(want[ty],cap))continue;
    if(aiMpBuild(T,ty,free))return;
    // 못 지은 이유가 자원이면: 달러가 모자라면 신병 구입을 잠시 미루고, 남는 금속을 달러로 바꾼다
    const c=OB[ty].cost;
    if(!canAfford(T,c)){
      for(const k of RK)if(T.res[k]<(c[k]||0)&&k==='money'){
        T.ai.mpHold=G.time+25;
        const sp=T.res.metal-(c.metal||0)-60;
        if(sp>=40&&T.order.lines.length<SHOP.maxLines-2&&!T.order.lines.some(l=>l.kind==='trade'))shopAddTrade(T.id,'metal','money',Math.min(sp,Math.ceil((c.money-T.res.money)*1.3)));
      }
    }
    return;
  }
}
// ---- 운용 ----
function aiMpMine(T){return G.vehicles.filter(v=>!v.dead&&v.team===T.id);}
function aiMpFill(T,v,pool,n){   // 탑승자 모집
  const have=vehPax(v).length+seatsPending(v),room=Math.min(n,vehSeats(v))-have;if(room<=0)return 0;
  const L=pool.filter(u=>u.gun!=='sniper'&&Math.hypot(u.x-v.x,u.y-v.y)<16).sort((a,b)=>Math.hypot(a.x-v.x,a.y-v.y)-Math.hypot(b.x-v.x,b.y-v.y)).slice(0,room);
  if(!L.length)return 0;
  tryBoard(L,v);for(const u of L){const i=pool.indexOf(u);if(i>=0)pool.splice(i,1);}return L.length;
}
function aiMpRaid(T,A,my,pool){
  const foes=G.units.filter(u=>!u.dead&&u.state!=='crew'&&!u.lay&&!u.gar&&aiHostile(T,u.team)&&!hiddenUnit(u));
  for(const b of aiMpMine(T).filter(v=>v.type==='bike')){
    b.keepPax=true;const m=b.mp=b.mp||{stage:'home'};
    const pax=vehPax(b).length;
    const danger=foesNear(T,b.x,b.y,6.5).n>3||b.hp<b.max*.45;
    if(m.stage==='home'){
      if(b.state!=='idle')continue;
      aiMpFill(T,b,pool,VEH.bike.seats);
      if(pax>=1&&seatsPending(b)===0){
        // 외톨이 · 채굴 병사 우선 목표
        let best=null,bs=-1e9;
        for(const e of foes){
          const nb=foes.reduce((a,o)=>a+(o!==e&&Math.hypot(o.x-e.x,o.y-e.y)<8?1:0),0);if(nb>2)continue;
          const d=Math.hypot(e.x-b.x,e.y-b.y);if(d>G.w*.8)continue;
          const sc=(e.task&&e.state==='work'?6:0)+(e.gun==='sniper'?5:0)+1-nb*2-d*.12;
          if(sc>bs){bs=sc;best=e;}
        }
        if(best){m.stage='raid';m.t=best.id;m.at=G.time;m.sx=-1;aiMpGo(b,best);}
      }
    }else if(m.stage==='raid'){
      const e=G.uid.get(m.t);
      if(danger||!e||e.dead||G.time-m.at>70||pax===0){m.stage='back';b.keepPax=false;orderVehicles([b],Math.round(my.x),Math.round(my.y));continue;}
      if(Math.hypot(e.x-m.sx,e.y-m.sy)>6||(b.state==='idle'&&Math.hypot(e.x-b.x,e.y-b.y)>9))aiMpGo(b,e);
    }else if(m.stage==='back'){
      if(b.state==='idle'){m.stage='home';b.keepPax=true;}
    }
  }
}
function aiMpGo(b,e){   // 목표에서 약 6칸 떨어진 곳(탑승자 사거리 안)으로 접근
  const d=Math.hypot(b.x-e.x,b.y-e.y)||1,px=e.x+(b.x-e.x)/d*6,py=e.y+(b.y-e.y)/d*6;
  b.mp.sx=e.x;b.mp.sy=e.y;
  orderVehicles([b],clamp(Math.round(px),1,G.w-2),clamp(Math.round(py),1,G.h-2));
}
function aiMpMech(T,A,my,pool){
  const sq=(A.squad||[]).map(id=>G.uid.get(id)).filter(u=>u&&!u.dead);
  let sx=0,sy=0;for(const u of sq){sx+=u.x;sy+=u.y;}if(sq.length){sx/=sq.length;sy/=sq.length;}
  for(const t of aiMpMine(T).filter(v=>v.type==='truck')){
    const m=t.mp=t.mp||{stage:'home'};t.keepPax=true;
    if(m.stage==='home'){
      if(t.state!=='idle'||!sq.length||Math.hypot(sx-my.x,sy-my.y)<22)continue;
      aiMpFill(T,t,pool,6);
      const pax=vehPax(t).length;
      if(!m.loadAt)m.loadAt=G.time;
      if(pax>=3&&seatsPending(t)===0||pax>=1&&G.time-m.loadAt>28){
        const f=Math.hypot(my.x-sx,my.y-sy)||1,dx=Math.round(sx+(my.x-sx)/f*5),dy=Math.round(sy+(my.y-sy)/f*5);
        m.cargo=vehPax(t).map(u=>u.id);m.stage='go';m.at=G.time;t.keepPax=false;
        orderVehicles([t],clamp(dx,1,G.w-2),clamp(dy,1,G.h-2));
      }else if(pax===0&&G.time-m.loadAt>40)m.loadAt=0;
    }else if(m.stage==='go'){
      if(t.state==='idle'||G.time-m.at>60){
        for(const id of m.cargo||[]){const u=G.uid.get(id);if(u&&!u.dead&&!A.squad.includes(id)&&u.state!=='crew'){A.squad.push(id);}}   // 내린 병사는 원정 부대에 합류
        if(vehPax(t).length)unloadVehicle(t);
        m.stage='back';m.cargo=null;orderVehicles([t],Math.round(my.x),Math.round(my.y));
      }
    }else if(m.stage==='back'){
      if(t.state==='idle'){m.stage='home';m.loadAt=0;}
    }
  }
}
function aiMpGunv(T,A,my,pool){
  const gs=aiMpMine(T).filter(v=>v.type==='gunv');if(!gs.length)return;
  const sq=(A.squad||[]).map(id=>G.uid.get(id)).filter(u=>u&&!u.dead);
  let sx=0,sy=0;for(const u of sq){sx+=u.x;sy+=u.y;}if(sq.length){sx/=sq.length;sy/=sq.length;}
  const home=foesNear(T,my.x,my.y,12+G.w*.05);
  const tf=G.flags.find(f=>f.team!==T.id&&G.teams[f.team].alive);
  gs.forEach((g,i)=>{
    g.keepPax=true;const m=g.mp=g.mp||{};
    if(g.state==='idle'&&vehPax(g).length<2)aiMpFill(T,g,pool,3);
    if(m.at&&G.time-m.at<5)return;
    let tx,ty;
    if(home.n>0){const f=Math.hypot(my.x-home.x,my.y-home.y)||1;tx=home.x+(my.x-home.x)/f*4;ty=home.y+(my.y-home.y)/f*4;}      // 본진 위협: 달려가 제압
    else if(sq.length){const f=Math.hypot(my.x-sx,my.y-sy)||1;tx=sx+(my.x-sx)/f*(3+i*2);ty=sy+(my.y-sy)/f*(3+i*2);}                   // 원정 부대 호위
    else if(tf){const f=Math.hypot(tf.x-my.x,tf.y-my.y)||1,r=Math.min(12,f*.35);tx=my.x+(tf.x-my.x)/f*r;ty=my.y+(tf.y-my.y)/f*r;}   // 평시: 전방 요충에 대기
    else return;
    if(Math.hypot(g.x-tx,g.y-ty)>5||g.state==='idle'&&Math.hypot(g.x-tx,g.y-ty)>3){orderVehicles([g],clamp(Math.round(tx),1,G.w-2),clamp(Math.round(ty),1,G.h-2));m.at=G.time;}
  });
}
function aiMotorPool(T){
  if(!AIMP.on||!T.ai||T.human||T.dead||!T.flag||G.phase!=='play')return;
  const A=T.ai;if(A.persona==='swarm'||!A.persona)return;
  if(!A.mp)A.mp={plan:aiMpPick(A),pt:0,ot:0};
  const mp=A.mp,dt=.1;
  if(G.time-mp.pt>=AIMP.prodEvery){mp.pt=G.time;aiMotorProd(T,A);}
  if(G.time-mp.ot>=AIMP.opsEvery){
    mp.ot=G.time;
    const pool=aiFreeUnits(T),my=T.flag;
    aiMpRaid(T,A,my,pool);aiMpMech(T,A,my,pool);aiMpGunv(T,A,my,pool);
  }
}
{const _sau2=stAiUpgrade;stAiUpgrade=function(T){_sau2(T);aiMotorPool(T);};}

/* ---- 87_ai-heli-mines.js ---- */
// ================= AI: 헬기 공수 + 지뢰 매설 =================
// 헬기(air 전략·또는 이미 가진 헬기): 대기 병사를 태워 적 깃발에서 떨어진 곳에 내려주고 돌아온다. 내린 병사는 원정 부대에 합류.
// 지뢰: 자원에 여유가 있으면 본진 진입로 · 참호 앞(전술가형은 중간 지점에도)에 지뢰를 묻고, 여유가 더 있으면 대전차/펄서/폭발물 상자로 개조한다.
AIMP.weights.aggressive.push(['air',.2]);AIMP.weights.tricky.push(['air',.2]);AIMP.weights.balanced.push(['air',.2]);
AIMP.want.air={heli:1,bike:1};
const AIMN={on:true,every:7,minTime:55,minPop:8,reserve:80};
function aiEnemyFlag(T){
  let best=null,bd=1e9;
  for(const f of G.flags)if(f.team!==T.id&&G.teams[f.team].alive&&aiHostile(T,f.team)){const d=Math.hypot(f.x-T.flag.x,f.y-T.flag.y);if(d<bd){bd=d;best=f;}}
  return best;
}
function aiMpAir(T,A,my,pool){
  const hs=aiMpMine(T).filter(v=>v.type==='heli'),tf=aiEnemyFlag(T);
  if(!hs.length||!tf)return;
  for(const h of hs){
    h.keepPax=true;const m=h.mp=h.mp||{stage:'home'};
    if(m.stage==='home'){
      if(h.state!=='idle'||h.alt>.02)continue;
      if(h.hp<h.max*.5)continue;
      aiMpFill(T,h,pool,VEH.heli.seats);
      const pax=vehPax(h).length;
      if(!m.loadAt)m.loadAt=G.time;
      if(pax>=3&&seatsPending(h)===0||pax>=1&&G.time-m.loadAt>25){
        const f=Math.hypot(my.x-tf.x,my.y-tf.y)||1;let dx=0,dy=0,ok=false;
        for(let k=0;k<8&&!ok;k++){   // 적 깃발에서 9~13칸, 적이 적은 쪽
          const a=Math.atan2(my.y-tf.y,my.x-tf.x)+(k?(Math.random()-.5)*2.4:0),r=9+Math.random()*4;
          dx=clamp(Math.round(tf.x+Math.cos(a)*r),2,G.w-3);dy=clamp(Math.round(tf.y+Math.sin(a)*r),2,G.h-3);
          if(foesNear(T,dx,dy,7).n<=3)ok=true;
        }
        m.cargo=vehPax(h).map(u=>u.id);m.stage='go';m.at=G.time;m.dx=dx;m.dy=dy;h.keepPax=false;
        orderVehicles([h],dx,dy);
      }else if(pax===0&&G.time-m.loadAt>40)m.loadAt=0;
    }else if(m.stage==='go'){
      const near=Math.hypot(h.x-m.dx,h.y-m.dy)<6,landed=h.state==='idle'&&h.alt<=.02;
      if(G.time-m.at>5&&landed&&near||G.time-m.at>70||h.hp<h.max*.35){
        for(const id of m.cargo||[]){const u=G.uid.get(id);if(u&&!u.dead&&u.state!=='crew'&&!A.squad.includes(id))A.squad.push(id);}
        if(vehPax(h).length&&landed)unloadVehicle(h);
        m.stage='back';m.cargo=null;orderVehicles([h],Math.round(my.x),Math.round(my.y));
      }
    }else if(m.stage==='back'){
      if(h.state==='idle'&&h.alt<=.02){m.stage='home';m.loadAt=0;h.keepPax=true;}
      else if(h.state==='idle')orderVehicles([h],Math.round(my.x),Math.round(my.y));
    }
  }
}
function aiMineIsKind(o){return OB[o.type]&&OB[o.type].mine&&!o.natural;}
function aiMineCount(T){
  let n=0;for(const o of G.obSet)if(aiMineIsKind(o)&&o.team===T.id)n++;
  for(const q of G.tasks.values())if(q.kind==='build'&&OB[q.type]&&OB[q.type].mine&&q.team===T.id)n++;
  return n;
}
function aiMinePlace(T,A){
  const pop=popOf(T.id),cap=Math.min(10,2+Math.floor(pop/5));
  if(aiMineCount(T)>=cap)return false;
  const d=OB.mine,tf=aiEnemyFlag(T);if(!tf)return false;
  if(T.res.money<(d.cost.money||0)+AIMN.reserve||T.res.metal<(d.cost.metal||0)+20)return false;
  const free=aiFreeUnits(T);if(!free.length)return false;
  const f=T.flag,L=Math.hypot(tf.x-f.x,tf.y-f.y)||1,ux=(tf.x-f.x)/L,uy=(tf.y-f.y)/L;
  const mine=[...G.obSet].filter(aiMineIsKind).filter(o=>o.team===T.id);
  let best=null,bs=-1e9;
  for(let k=0;k<40;k++){
    let x,y;
    if(A.persona==='tricky'&&Math.random()<.35){const r=L*(.35+Math.random()*.15),a=(Math.random()-.5)*.7;x=f.x+(ux*Math.cos(a)-uy*Math.sin(a))*r;y=f.y+(uy*Math.cos(a)+ux*Math.sin(a))*r;}
    else{const ti=T.trench[Math.floor(Math.random()*T.trench.length)];if(ti===undefined)return false;const r=3+Math.random()*5;x=(ti%G.w)+ux*r+(Math.random()-.5)*4;y=((ti/G.w)|0)+uy*r+(Math.random()-.5)*4;}
    x=clamp(Math.round(x),2,G.w-4);y=clamp(Math.round(y),2,G.h-4);
    if(taskCheck(T.id,'build',x,y,'mine'))continue;
    if(mine.some(o=>Math.hypot(o.x-x,o.y-y)<4))continue;
    if(foesNear(T,x,y,9).n>0)continue;
    const sc=Math.hypot(x-f.x,y-f.y)*.3+Math.random()*3;
    if(sc>bs){bs=sc;best=[x,y];}
  }
  if(!best)return false;
  const t=getTask(T.id,'build',best[0],best[1],'mine',true);if(!t)return false;
  free.sort((a,b)=>Math.hypot(a.x-best[0],a.y-best[1])-Math.hypot(b.x-best[0],b.y-best[1]));
  orderTasks([free[0]],[t]);return true;
}
function aiMineBranch(T,A){
  const foeVeh=G.vehicles.some(v=>!v.dead&&aiHostile(T,v.team)&&!VEH[v.type].air);
  const w={mineAT:foeVeh?3:.7,minePulse:A.persona==='defensive'?3:1.6,minebox:A.persona==='tricky'?3:1};
  const cands=[...G.obSet].filter(o=>o.type==='mine'&&!o.natural&&o.team===T.id);
  for(const o of cands.sort(()=>Math.random()-.5)){
    const opts=Object.keys(w).filter(k=>!stBranchErr(o,T.id,k)&&T.res.money>=UPT.mine.bcost[k].money+AIMN.reserve);
    if(!opts.length)continue;
    let r=Math.random()*opts.reduce((a,k)=>a+w[k],0);
    for(const k of opts){r-=w[k];if(r<=0){stBranch(o,T.id,k);return true;}}
  }
  return false;
}
function aiMines(T){
  if(!AIMN.on||!T.ai||T.human||T.dead||!T.flag||G.phase!=='play')return;
  const A=T.ai;if(G.time<AIMN.minTime||popOf(T.id)<AIMN.minPop)return;
  if(G.time-(A.mnT||0)<AIMN.every)return;A.mnT=G.time;
  if(T.ai.wantMetal||(T.ai.mpHold&&T.ai.mpHold>G.time))return;
  if(!aiMineBranch(T,A))aiMinePlace(T,A);
}
// 헬기 운용을 motorPool 운용 루프에 끼운다(비군집형 전부)
{const _mp=aiMotorPool;aiMotorPool=function(T){
  _mp(T);
  if(!T.ai||T.human||T.dead||!T.flag||G.phase!=='play'||T.ai.persona==='swarm'||!T.ai.mp)return;
  const A=T.ai;if(G.time-(A.mp.at2||0)<AIMP.opsEvery)return;A.mp.at2=G.time;
  aiMpAir(T,A,T.flag,aiFreeUnits(T));
};}
{const _su=stAiUpgrade;stAiUpgrade=function(T){_su(T);aiMines(T);};}
