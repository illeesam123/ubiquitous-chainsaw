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
