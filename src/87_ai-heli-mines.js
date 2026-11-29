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
