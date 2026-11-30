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
