// ================================================================
// 시뮬: 작업·참호 확장·건물 해체
// 합쳐진 모듈(원래 파일): 11_tasks.js, 17_trench-ext.js, 38_demolition.js
// ================================================================

/* ---- 11_tasks.js ---- */
// ================= 작업(Task) 시스템 =================
function tkey(kind,idx){return kind+':'+idx;}
function canAfford(T,cost){for(const k in cost)if(T.res[k]<cost[k])return false;return true;}
function pay(T,cost){for(const k in cost)T.res[k]-=cost[k];}
function refund(T,cost){for(const k in cost)T.res[k]+=cost[k];}
function chebToTrench(team,x,y){
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(inb(nx,ny)&&G.trench[ny*G.w+nx]===team+1)return true;}
  return false;
}
// 작업 생성 가능 여부. 문자열(사유) 또는 null
function taskCheck(team,kind,x,y,type){
  if(!inb(x,y))return '맵 밖입니다';
  const i=y*G.w+x,o=G.obst[i];
  if(kind!=='demo'&&kind!=='build'&&padAt(x,y)>=0)return '헬리패드 위에는 팔 수 없습니다';
  if(G.hill&&G.sl[i]&&(kind==='dig'||kind==='build'))return '경사면 위에는 '+(kind==='dig'?'팔':'지을')+' 수 없습니다';
  if(kind==='dig'&&G.tt[i]===2)return '물이 차 있어 팔 수 없습니다';
  if(kind==='dig'&&G.tt[i]===4)return '얼음 위에는 팔 수 없습니다';
  if(kind==='dig'){
    if(o)return '장애물이 있어 팔 수 없습니다';
    if(G.trench[i]===team+1)return null_if_dup('이미 참호입니다');
    if(G.trench[i]===255)return '포탄 구덩이입니다 (이미 파여 있음)';
    if(G.trench[i]&&G.trench[i]!==team+1)return '적 참호입니다';
    if(!chebToTrench(team,x,y)&&!G.tkey.get('near:'+team+':'+i))return null;
    return null;
  }
  if(kind==='demo'){
    if(!o)return '철거할 대상이 없습니다';
    const od=OB[o.type];
    if(od.nodemo)return '무너진 잔해는 해체할 수 없습니다 (엄폐물로 사용 가능)';
    if(od.building&&!G.tasks.has(tkey('demo',o.idx))&&!canAfford(G.teams[team],{bullets:od.ammo||10}))return `해체용 폭약에 총알 ${od.ammo||10}발이 필요합니다`;
    return null;
  }
  if(kind==='build'){
    const d=OB[type],cells=footprint(type,x,y),isVehicle=!!VEH[type];
    let near=false;
    for(const [ax,ay] of cells){
      if(!inb(ax,ay))return '맵 밖입니다';
      const j=ay*G.w+ax;
      if(G.hill&&G.sl[j])return '경사면 위에는 지을 수 없습니다';
      if(padAt(ax,ay)>=0)return '헬리패드 위에는 지을 수 없습니다';
      if(G.tt[j]===2)return '물 위에는 지을 수 없습니다';
      if(G.obst[j])return '이미 무언가 있습니다';
      if(G.trench[j]===255)return '포탄 구덩이 위에는 지을 수 없습니다';
      if(G.trench[j]&&G.trench[j]!==team+1)return '적 참호 위에는 지을 수 없습니다';
      if(isVehicle&&G.trench[j]>0&&G.trench[j]!==255)return '차량은 참호 위에서 제작할 수 없습니다';
      if(chebToTrench(team,ax,ay))near=true;
    }
    if(G.hill&&cells.length>1&&!flatArea(x,y,d.size||1))return '평평하지 않은 곳에는 지을 수 없습니다';
    if(isVehicle&&G.vehicles.some(v=>!v.dead&&!(v.alt>.02)&&Math.hypot(v.x-(x+.5),v.y-(y+.5))<.85))return '차량이 지나갈 공간이 없습니다';
    if(!near)return '참호 및 1칸 주변에만 제작할 수 있습니다';
    for(const t of G.tasks.values()){
      if(t.kind!=='build')continue;
      const tc=footprint(t.type,t.x,t.y);
      if(tc.some(([a,b])=>cells.some(([c,e])=>a===c&&b===e)))return '이미 다른 제작이 예약되어 있습니다';
    }
    if(!canAfford(G.teams[team],d.cost))return '자원이 부족합니다';
    return null;
  }
  return '알 수 없는 작업';
}
function null_if_dup(m){return m;}
function getTask(team,kind,x,y,type,create){
  if(kind==='demo'){const oo=G.obst[y*G.w+x];if(oo){x=oo.x;y=oo.y;}}
  const i=y*G.w+x,k=tkey(kind,i);let t=G.tasks.get(k);
  if(t||!create)return t||null;
  const T=G.teams[team];
  let work,cost=null,bomb=false;
  if(kind==='dig')work=DIG_WORK;
  else if(kind==='demo'){const oo=G.obst[i],od=OB[oo.type];if(od.nodemo)return null;work=oo.fun?.5:od.demo*((oo.natural||oo.team===team)?1:ENEMY_DEMO_MULT);   // 소품(전등·울타리)은 순식간에 철거
    if(od.building){cost={bullets:od.ammo||10};if(!canAfford(T,cost))return null;pay(T,cost);bomb=true;if(team===0)toast(`폭약 설치 준비 · 총알 −${cost.bullets}`);}}
  else{const d=OB[type];work=d.build;cost=d.cost;if(!canAfford(T,cost))return null;pay(T,cost);}
  t={key:k,kind,x,y,idx:i,type,team,prog:0,work,cost,bomb,workers:new Set(),res:new Set()};
  G.tasks.set(k,t);return t;
}
function taskSize(t){
  if(t.kind==='build')return OB[t.type].size||1;
  if(t.kind==='demo'){const o=G.obst[t.idx];return o?o.size:1;}
  return 1;
}
function taskAlive(t){return G.tasks.get(t.key)===t;}
function dropTask(t,doRefund){
  G.tasks.delete(t.key);
  for(const id of [...t.res,...t.workers]){const u=G.uid.get(id);if(u&&u.task===t){u.task=null;if(u.state==='work'||u.state==='move'){u.state='idle';u.path=[];}}}
  if(doRefund&&t.cost)refund(G.teams[t.team],t.cost);
}
// 명령: 유닛에게 작업 큐를 부여
function orderTasks(units,tasks,append){
  for(const u of units){
    if(!append){releaseUnit(u);u.queue=[];}
    for(const t of tasks)if(!u.queue.includes(t))u.queue.push(t);
    if(!u.task&&u.state!=='gar')pickTask(u);
  }
}
function releaseUnit(u){
  u.after=null;
  if(u.medTarget)clearMedical(u);
  if(u.task){u.task.res.delete(u.id);u.task.workers.delete(u.id);u.task=null;}
  if(u.gar){leaveGar(u);}
  u.garTarget=null;
  if(u.state==='work'||u.state==='move')u.state='idle';
  u.path=[];
}
function leaveGar(u){
  const o=u.gar;if(!o)return;
  const k=o.occ.indexOf(u.id);if(k>=0)o.occ.splice(k,1);
  if(!o.occ.length&&o.natural)o.occTeam=-1;
  u.gar=null;
  if(u.state==='gar'){
    u.state='idle';
    // 장애물 밖으로 나오기: 바깥 한 칸 중 통행 가능한 곳
    let best=null,bd=1e9;
    for(let dy=-1;dy<=o.size;dy++)for(let dx=-1;dx<=o.size;dx++){
      if(dx>=0&&dx<o.size&&dy>=0&&dy<o.size)continue;
      const x=o.x+dx,y=o.y+dy;
      if(!inb(x,y)||G.obst[y*G.w+x])continue;
      const d=Math.hypot(x+.5-u.sx,y+.5-u.sy)+Math.random()*.3;
      if(d<bd){bd=d;best=[x,y];}
    }
    if(best){u.x=best[0]+.5;u.y=best[1]+.5;}
  }
}
function pickTask(u){
  u.queue=u.queue.filter(taskAlive);
  for(const t of u.queue){
    if(t.workers.size+t.res.size>=MAXW&&!t.res.has(u.id))continue;
    const adj=t.kind!=='dig';
    const ux=Math.floor(u.x),uy=Math.floor(u.y);
    const tl=t.lay|0;let p;u.after=null;
    if(tl===(u.lay|0))p=findPathL(tl,u.team,ux,uy,t.x,t.y,adj,taskSize(t));
    else{const tr=pathToTransit(u,tl);if(tr){p=tr.path;u.after={lay:tl,task:true,at:tr.tile};}else p=null;}
    if(p===null){u.queue.splice(u.queue.indexOf(t),1);if(t.res.size+t.workers.size===0)dropTask(t,true);continue;}
    u.task=t;t.res.add(u.id);u.path=p;u.wait=0;
    if(!p.length){if(u.after)afterTransit(u);else startWork(u);}else u.state='move';
    return true;
  }
  u.state='idle';u.wait=.6;return false;
}
function startWork(u){
  const t=u.task;if(!t)return;
  if(t.workers.size>=MAXW||t.phase){t.res.delete(u.id);u.task=null;u.state='idle';u.wait=.5;return;}
  t.res.delete(u.id);t.workers.add(u.id);u.state='work';
  const tx=t.x+.5,ty=t.y+.5;u.face=Math.atan2(ty-u.y,tx-u.x);
}
function finishTask(t){
  if(t.kind==='build'&&VEH[t.type]&&(t.workers.size<VEH[t.type].crew))return;
  G.tasks.delete(t.key);
  const T=G.teams[t.team];
  let crewIds=[];
  if(t.kind==='dig'){G.trench[t.idx]=t.team+1;G.trenchHP[t.idx]=160;T.trench.push(t.idx);fxPush({k:'dust',x:t.x+.5,y:t.y+.5,t:0,d:.5});}
  else if(t.kind==='build'){
    let ok;
    if(VEH[t.type]){const v=addVehicle(t.type,t.x+.5,t.y+.5,t.team);ok=!!v;if(v){crewIds=[...t.workers].slice(0,VEH[t.type].crew);v.crew=crewIds.slice();for(const id of crewIds){const u=G.uid.get(id);if(u){u.task=null;u.queue=[];u.path=[];u.x=v.x;u.y=v.y;u.state='crew';u.vehicleId=v.id;u.sel=false;}}}}
    else ok=addOb(t.type,t.x,t.y,t.team);
    if(!ok&&t.cost)refund(T,t.cost);
    const sz=OB[t.type].size||1;
    fxPush({k:'dust',x:t.x+sz/2,y:t.y+sz/2,t:0,d:.5});
  }else if(t.kind==='demo'){
    const o=G.obst[t.idx];
    if(o){
      for(const id of [...o.occ]){const u=G.uid.get(id);if(u)leaveGar(u);}
      const g=o.fun?{}:OB[o.type].gain;   // 소품은 자원을 주지 않는다
      const enemy=!o.natural&&o.team!==t.team&&!o.fun;
      if(enemy){const c0=OB[o.type].cost||{};const m=Math.round((c0.money||0)*.6)+rint(Math.random,8,20);T.res.money+=m;const got=[`+${m}달러`];
        for(const k of ['wood','metal','bullets']){if(c0[k]){const v=Math.max(1,Math.round(c0[k]*.5));T.res[k]+=v;got.push(`+${v}${RN[k]}`);}}
        if(t.team===0){G.lastGain='적 시설 해체 '+got.join(' ');G.gainShow=4;}}
      else if(g==='crate'){const m=rint(Math.random,70,210),b=rint(Math.random,70,210);T.res.money+=m;T.res.bullets+=b;if(t.team===0)G.lastGain=`+${m}달러 +${b}총알`;}
      else{const got=[];for(const k in g){const v=Math.max(1,Math.round(rint(Math.random,g[k][0],g[k][1])*(OB[o.type].building?.45:1)));T.res[k]+=v;got.push(`+${v}${RN[k]}`);}if(t.team===0)G.lastGain=got.join(' ')+(OB[o.type].building?' (일부 회수 · 잔해 남음)':'');}
      removeOb(o);if(OB[o.type].building)spawnRubble(o);fxPush({k:'dust',x:t.x+.5,y:t.y+.5,t:0,d:.6});
      if(t.team===0&&G.lastGain){G.gainShow=2;}
    }
  }
  const members=[...t.workers,...t.res];
  for(const id of members){const u=G.uid.get(id);if(!u||crewIds.includes(id))continue;u.task=null;u.state='idle';u.path=[];pickTask(u);}
}

/* ---- 17_trench-ext.js ---- */
// ================= 참호 확장: 개량 · 지하 · 포탄구덩이 · 범위 드래그 =================
const UPG={
  bridge:{n:'다리',cost:{wood:14,metal:4},work:5,desc:'참호·얕은 물 위에 놓아 전차가 건넙니다'},
  roof:{n:'금속 천장',cost:{metal:8},work:6,desc:'포격 면역 · 사격 대부분 차단 · 사다리로만 출입'},
  ladder:{n:'사다리 출구',cost:{metal:4,wood:4},work:4,desc:'천장 구간의 출입구(천장 먼저)'},
  climb:{n:'절벽 사다리',cost:{wood:10,metal:2},work:5,desc:'높이 차가 큰 절벽(걸어서 못 넘는 곳) 위아래를 잇는다 · 절벽 옆 칸에 클릭'},
  shaft:{n:'수직갱',cost:{metal:6,wood:10},work:8,desc:'지하로 내려가는 입구 · 지하 땅굴 끝에서는 지상 출구'}
};
const UPCODE={bridge:1,roof:2,ladder:3,shaft:4};
const CAVE=250, TUN_WORK=DIG_WORK*2.4, FILL_WORK=DIG_WORK*.45, CRATER_DIG=.35;
let viewLay=0,areaMode=true,pfLay=0,pfTeam=0;

function roofedI(i){const v=G.up[i];return v===2||v===3;}
function inRoof(u){return !u.lay&&roofedI(Math.floor(u.y)*G.w+Math.floor(u.x));}
function stepOK(a,b){if(G.hill&&!stepH(a,b)&&!ladderLink(a,b))return false;const ra=roofedI(a),rb=roofedI(b);if(ra===rb)return true;return ra?G.up[a]===3:G.up[b]===3;}
function underOK(i,team){return G.under[i]!==0&&G.open[team][i]===1;}
function transitOK(team,i){return (G.mouth[i]===1&&G.under[i]!==0)||(G.up[i]===4&&G.under[i]!==0&&G.open[team][i]===1);}
function findPathL(lay,team,sx,sy,gx,gy,adj,size,vehicle){
  pfLay=lay;pfTeam=team;
  try{return findPath(sx,sy,gx,gy,adj,size,vehicle);}finally{pfLay=0;}
}

// ---- 지하 연결 / 시야 ----
function compOf(i0){
  const w=G.w,seen=new Set([i0]),st=[i0];
  while(st.length){
    const c=st.pop(),x=c%w,y=(c/w)|0;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(!inb(nx,ny))continue;
      const n=ny*w+nx;if(G.under[n]&&!seen.has(n)){seen.add(n);st.push(n);}
    }
  }
  return seen;
}
// 새 지하 타일 또는 동굴 입장 시: 연결된 덩어리에 서로 다른 팀/동굴이 있으면 서로의 지도가 열린다.
function linkCheck(i0,forceTeam){
  const comp=compOf(i0),teams=new Set();let cave=false,enemyIn=false;
  for(const i of comp){const o=G.under[i];if(o===CAVE)cave=true;else teams.add(o-1);}
  if(forceTeam!==undefined&&cave)teams.add(forceTeam);
  if(!cave&&teams.size<2)return;
  for(const t of teams){
    const op=G.open[t];let add=0;
    for(const i of comp)if(!op[i]){op[i]=1;add++;}
    if(add&&t===0){
      if(teams.size>1)toast('지하 통로가 적의 땅굴과 연결되었습니다!');
      else toast('동굴을 발견했습니다 — 지하 지도가 열렸습니다');
    }
  }
}
function setUnder(i,team){
  G.under[i]=team+1;G.open[team][i]=1;linkCheck(i);
}

// ---- 층 이동 ----
function pathToTransit(u,lay){
  const w=G.w,ux=Math.floor(u.x),uy=Math.floor(u.y),cands=[];
  for(const i of G.trans){if(transitOK(u.team,i))cands.push([Math.hypot(i%w-ux,((i/w)|0)-uy),i]);}
  cands.sort((a,b)=>a[0]-b[0]);
  for(const [,i] of cands.slice(0,5)){
    const p=findPathL(u.lay|0,u.team,ux,uy,i%w,(i/w)|0,false);
    if(p!==null)return {path:p,tile:i};
  }
  return null;
}
function orderMoveL(units,tx,ty,lay){
  if(lay===1&&!underOK(ty*G.w+tx,0)&&!G.mouth[ty*G.w+tx])return '열려 있는 지하 통로를 선택하세요';
  let err=null;
  for(const u of units){
    releaseUnit(u);u.queue=[];u.after=null;
    if((u.lay|0)===lay){
      const p=findPathL(lay,u.team,Math.floor(u.x),Math.floor(u.y),tx,ty,false);
      if(p&&p.length){u.path=p;u.state='move';}
    }else{
      const tr=pathToTransit(u,lay);
      if(!tr){err='이동 가능한 입구(수직갱·동굴 입구)가 없습니다';continue;}
      u.path=tr.path;u.after={lay,tx,ty,at:tr.tile};
      if(tr.path.length)u.state='move';else arrive(u);
    }
  }
  return err;
}
function afterTransit(u){
  const a=u.after;u.after=null;
  const ix=Math.floor(u.x),iy=Math.floor(u.y),i=iy*G.w+ix;
  if(!transitOK(u.team,i)){u.state='idle';u.wait=.3;return;}
  u.lay=a.lay;u.path=[];
  if(a.lay===1&&G.mouth[i])linkCheck(i,u.team);
  fxPush({k:'dust',x:u.x,y:u.y,t:0,d:.4});
  if(a.gar){const o=a.gar;const gp=G.obSet.has(o)?findPath(ix,iy,o.x,o.y,true,o.size):null;if(gp===null){u.garTarget=null;u.state='idle';u.wait=.3;return;}u.path=gp;if(gp.length)u.state='move';else arrive(u);return;}
  if(a.task&&u.task){
    const t=u.task,adj=t.kind!=='dig';
    const p=findPathL(a.lay,u.team,ix,iy,t.x,t.y,adj,taskSize(t));
    if(p===null){t.res.delete(u.id);u.task=null;u.state='idle';u.wait=.3;return;}
    u.path=p;if(p.length)u.state='move';else startWork(u);return;
  }
  const p=findPathL(a.lay,u.team,ix,iy,a.tx,a.ty,false);
  if(p&&p.length){u.path=p;u.state='move';}else u.state='idle';
}

// ---- 작업 확장: upg / fill / tun / 구덩이 개조 ----
function taskCheckX(team,kind,x,y,type){
  if(!inb(x,y))return '맵 밖입니다';
  const i=y*G.w+x,T=G.teams[team];
  if(kind==='upg'){
    const U=UPG[type];if(!U)return '알 수 없는 개량';
    if(G.obst[i])return '장애물이 있어 불가합니다';
    if(G.hill&&G.sl[i])return '경사면 위에는 불가합니다';
    if(padAt(x,y)>=0)return '헬리패드 위에는 불가합니다';
    if(G.mouth[i])return '동굴 입구입니다';
    if(G.tasks.has(tkey('upg',i)))return '이미 예약된 작업입니다';
    if(type==='climb'){const r=climbCheck(i);if(r)return r;if(!canAfford(T,U.cost))return '자원이 부족합니다';return null;}
    const own=G.trench[i]===team+1,water=G.tt[i]===2,up=G.up[i];
    if(type==='bridge'){
      if(!own&&!water)return '내 참호나 얕은 물 위에만 놓을 수 있습니다';
      if(up===1)return '이미 다리입니다';if(up)return '이미 개량된 칸입니다';
      if(!own&&water){
        let link=false;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(!inb(nx,ny))continue;const n=ny*G.w+nx;if(G.up[n]===1||(G.tt[n]!==2&&!G.obst[n]))link=true;}
        if(!link)return '육지나 다른 다리와 이어져야 합니다';
      }
    }else if(type==='roof'){
      if(!own)return '내 참호 위에만 지을 수 있습니다';
      if(up===2||up===3)return '이미 천장이 있습니다';if(up)return '이미 개량된 칸입니다';
    }else if(type==='ladder'){
      if(!own||up!==2)return '천장이 있는 내 참호 위에만 달 수 있습니다';
    }else if(type==='shaft'){
      if(up)return '이미 개량된 칸입니다';
      const exitOk=G.under[i]===team+1&&G.tt[i]!==2;
      if(!own&&!exitOk)return '내 참호나 내 지하 땅굴 위에만 지을 수 있습니다';
      if(own&&G.under[i]&&G.under[i]!==team+1)return '이미 다른 지하 구조가 있습니다';
    }
    if(!canAfford(T,U.cost))return '자원이 부족합니다';
    return null;
  }
  if(kind==='build'&&G.mouth[i])return '동굴 입구 위에는 지을 수 없습니다';
  if(kind==='fill'){
    if(G.trench[i]!==255)return '메울 포탄 구덩이가 없습니다';
    if(G.obst[i])return '장애물이 있습니다';
    return null;
  }
  if(kind==='tun'){
    if(G.tt[i]===2)return '물 아래는 팔 수 없습니다';
    if(G.under[i])return '이미 지하 통로입니다';
    if(G.tasks.has(tkey('tun',i)))return '이미 예약된 작업입니다';
    let near=false;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(!inb(nx,ny))continue;const n=ny*G.w+nx;
      if((G.under[n]&&G.open[team][n])||G.tasks.has(tkey('tun',n)))near=true;
    }
    if(!near)return '내 지하 통로(수직갱)에서 이어서 파야 합니다';
    return null;
  }
  if(kind==='dig'){
    if(G.mouth[i])return '동굴 입구입니다';
    if(G.trench[i]===255){
      if(G.obst[i])return '장애물이 있어 팔 수 없습니다';
      if(G.tasks.has(tkey('dig',i)))return '이미 예약된 작업입니다';
      return null; // 포탄 구덩이는 참호로 빠르게 개조할 수 있다
    }
  }
  return undefined;
}
const taskCheckBase=taskCheck;
taskCheck=function(team,kind,x,y,type){
  const r=taskCheckX(team,kind,x,y,type);
  return r===undefined?taskCheckBase(team,kind,x,y,type):r;
};
const getTaskBase=getTask;
function mkTaskX(team,kind,x,y,type,work,cost,lay){
  const i=y*G.w+x,k=tkey(kind,i);
  const t={key:k,kind,x,y,idx:i,type,team,prog:0,work,cost,workers:new Set(),res:new Set(),lay:lay|0};
  G.tasks.set(k,t);return t;
}
getTask=function(team,kind,x,y,type,create){
  const i=y*G.w+x;
  if(kind==='upg'||kind==='fill'||kind==='tun'||(kind==='dig'&&G.trench[i]===255)){
    const k=tkey(kind,i),ex=G.tasks.get(k);
    if(ex||!create)return ex||null;
    const T=G.teams[team];
    if(kind==='upg'){const U=UPG[type];if(!canAfford(T,U.cost))return null;pay(T,U.cost);return mkTaskX(team,kind,x,y,type,U.work,U.cost,type==='shaft'&&G.under[i]?1:0);}
    if(kind==='fill')return mkTaskX(team,kind,x,y,null,FILL_WORK,null,0);
    if(kind==='tun')return mkTaskX(team,kind,x,y,null,TUN_WORK,null,1);
    return mkTaskX(team,'dig',x,y,null,DIG_WORK*CRATER_DIG,null,0);
  }
  return getTaskBase(team,kind,x,y,type,create);
};
const finishTaskBase=finishTask;
finishTask=function(t){
  if(t.kind!=='upg'&&t.kind!=='fill'&&t.kind!=='tun')return finishTaskBase(t);
  G.tasks.delete(t.key);
  const T=G.teams[t.team],i=t.idx;
  if(t.kind==='upg'){
    if(t.type==='climb')addLadder(i);else G.up[i]=UPCODE[t.type];
    if(t.type==='shaft'){
      if(!G.under[i])setUnder(i,t.team);else G.open[t.team][i]=1;
      if(!G.trans.includes(i))G.trans.push(i);
    }
    fxPush({k:'dust',x:t.x+.5,y:t.y+.5,t:0,d:.5});
  }else if(t.kind==='fill'){
    G.trench[i]=0;G.trenchHP[i]=0;G.dec[i]=0;fxPush({k:'dust',x:t.x+.5,y:t.y+.5,t:0,d:.6});
  }else{
    setUnder(i,t.team);
    if(t.team===0&&!t.lay)fxPush({k:'dust',x:t.x+.5,y:t.y+.5,t:0,d:.3});
  }
  for(const id of [...t.workers,...t.res]){const u=G.uid.get(id);if(!u)continue;u.task=null;u.state='idle';u.path=[];pickTask(u);}
};

// ---- 명령 헬퍼 ----
function isAreaTool(){return tool==='dig'||tool==='demo'||tool==='sandbag'||tool==='wire'||tool==='u:bridge'||tool==='u:roof'||tool==='u:ladder'||tool.startsWith('r:');}
function rectTiles(a,b){
  const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);
  const out=[];
  for(let y=y0;y<=y1&&out.length<500;y++)for(let x=x0;x<=x1&&out.length<500;x++)out.push([x,y]);
  out.sort((p,q)=>(Math.abs(p[0]-a[0])+Math.abs(p[1]-a[1]))-(Math.abs(q[0]-a[0])+Math.abs(q[1]-a[1])));
  return out;
}
function toggleArea(){areaMode=!areaMode;const b=$('bArea');if(b)b.textContent=`드래그: ${areaMode?'영역':'선'} [T]`;toast(areaMode?'드래그 방식: 영역(사각형)':'드래그 방식: 선(경로)');}
function toggleLayer(){
  if(!G||G.phase==='setup')return;
  viewLay=viewLay?0:1;for(const u of G.units)if((u.lay|0)!==viewLay)u.sel=false;
  const b=$('bLayer');if(b){b.classList.toggle('on',viewLay===1);b.textContent=viewLay?'지상으로 [U]':'지하 보기 [U]';}
  toast(viewLay?'지하 층 — 내 땅굴과 연결된 곳만 보입니다':'지상 층');
}
const _finishTask=finishTask;
finishTask=function(t){_finishTask(t);if(!G.tasks.has(t.key))sfx('done',t.x+.5,t.y+.5);};
function demoOrFill(tiles,sel){
  const dm=tiles.filter(([x,y])=>inb(x,y)&&G.obst[y*G.w+x]&&!OB[G.obst[y*G.w+x].type].nodemo);
  const fl=tiles.filter(([x,y])=>inb(x,y)&&!G.obst[y*G.w+x]&&G.trench[y*G.w+x]===255);
  const br=tiles.filter(([x,y])=>inb(x,y)&&!G.obst[y*G.w+x]&&G.brush[y*G.w+x]&&G.trench[y*G.w+x]!==255);
  if(!dm.length&&!fl.length&&!br.length)return '철거할 시설·덤불이나 메울 구덩이가 없습니다';
  let err=null,first=true;
  if(dm.length){err=issueWork(0,'demo',dm,null,assignN,sel);first=false;}
  if(fl.length){const e=issueWork(0,'fill',fl,null,assignN,sel);if(first)err=e;first=false;}
  if(br.length){const e=issueWork(0,'clr',br,null,assignN,sel);if(first)err=e;}
  return err;
}
function commandTiles(tiles,sel,vsel,t){
  if(tool==='u:shaft'||tool==='u:climb')tiles=[tiles[0]];
  if(tool==='dig'){
    if(viewLay===1)return issueWork(0,'tun',tiles,null,assignN,sel);
    if(vsel.length){orderVehicles(vsel,t[0],t[1]);return null;}
    return issueWork(0,'dig',tiles,null,assignN,sel);
  }
  if(tool==='demo')return demoOrFill(tiles,sel);
  if(tool.startsWith('r:'))return issueWork(0,'road',tiles,tool.slice(2),assignN,sel);
  if(tool.startsWith('u:'))return issueWork(0,'upg',tiles,tool.slice(2),assignN,sel);
  if(tool==='sandbag'||tool==='wire')return issueWork(0,'build',tiles,tool,assignN,sel);
  return issueWork(0,'build',[tiles[0]],tool,assignN,sel);
}
function underClick(t,sel){
  const i=t[1]*G.w+t[0];
  if(tool==='dig'){
    if(G.under[i]&&G.open[0][i]){
      if(!sel.length)return '병사를 선택하세요';
      if(G.up[i]===4||G.mouth[i])return orderMoveL(sel,t[0],t[1],0);
      return orderMoveL(sel,t[0],t[1],1);
    }
    return issueWork(0,'tun',[t],null,assignN,sel);
  }
  return commandTiles([t],sel,[],t);
}

// ---- 동굴 생성 ----
function genCaves(r){
  if(G.special==='superflat'||G.special==='urbanwar'||G.special==='fortress')return;
  const w=G.w,h=G.h,mafia=G.special==='mafia',n=Math.max(mafia?4:3,Math.round(w*h/(mafia?1450:1700))),starts=[];
  for(let k=0;k<n;k++){
    let x0,y0,mi,ok=false;
    for(let t=0;t<60&&!ok;t++){
      x0=rint(r,8,w-9);y0=rint(r,8,h-9);mi=y0*w+x0;
      const center=G.mafia&&Math.hypot(x0-G.mafia.x,y0-G.mafia.y)<17;
      ok=G.tt[mi]!==2&&!center&&starts.every(p=>Math.hypot(p[0]-x0,p[1]-y0)>(mafia?13:0));
    }
    if(!ok)continue;starts.push([x0,y0]);
    const o=G.obst[mi];if(o)removeOb(o);
    G.trench[mi]=0;G.mouth[mi]=1;G.under[mi]=CAVE;G.trans.push(mi);
    let x=x0,y=y0;const len=rint(r,mafia?42:28,mafia?88:64),rail=k%3!==2;
    if(mafia){const R=rint(r,7,11);for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(Math.hypot(dx,dy)<R*(.72+.28*r())&&inb(x0+dx,y0+dy)&&G.tt[(y0+dy)*w+x0+dx]!==2)G.under[(y0+dy)*w+x0+dx]=CAVE;}
    for(let s=0;s<len;s++){
      const d=[[1,0],[-1,0],[0,1],[0,-1]][Math.floor(r()*4)];
      const nx=clamp(x+d[0],3,w-4),ny=clamp(y+d[1],3,h-4);
      G.under[ny*w+nx]=CAVE;if(s<len*.7&&rail)G.urail[ny*w+nx]=1;x=nx;y=ny;
      if(s%11===10&&r()<.55){const R=rint(r,mafia?4:2,mafia?7:3);for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const ax=x+dx,ay=y+dy;if(Math.hypot(dx,dy)<=R+.3&&ax>=3&&ay>=3&&ax<w-3&&ay<h-3&&!G.mouth[ay*w+ax]&&G.tt[ay*w+ax]!==2)G.under[ay*w+ax]=CAVE;}}   // 넓은 공동
      if(r()<.08){x=x0;y=y0;}
    }
  }
}

// ---- 그리기: 지상 개량 ----
function drawMouth(x,y){
  const z=cam.z,[sx,sy]=toS(x+.5,y+.5);
  cx.fillStyle='rgba(0,0,0,.35)';cx.beginPath();cx.ellipse(sx,sy+2*z,24*z,12.5*z,0,0,6.3);cx.fill();
  let g='#0e0b08';if(!REC){g=cx.createRadialGradient(sx,sy,2*z,sx,sy,20*z);g.addColorStop(0,'#050403');g.addColorStop(.75,'#14100c');g.addColorStop(1,'#3c352b');}
  cx.fillStyle=g;cx.beginPath();cx.ellipse(sx,sy,19*z,9.5*z,0,0,6.3);cx.fill();
  for(let k=0;k<7;k++){const a=k/7*6.283+hsh(x,y)*2,rx=Math.cos(a)*20*z,ry=Math.sin(a)*10*z;
    poly([[sx+rx-4*z,sy+ry],[sx+rx-1*z,sy+ry-6*z],[sx+rx+4*z,sy+ry-2*z],[sx+rx+3*z,sy+ry+2*z]],k%2?'#6b6559':'#7b7568','#2a2620',1);}
  cx.strokeStyle='rgba(120,170,200,.35)';cx.lineWidth=1.2;cx.beginPath();cx.ellipse(sx,sy,15*z,7*z,0,0,6.3);cx.stroke();
}
function drawBridge(x,y){
  const z=cam.z,h=5,[X,Y]=VT(x,y),P=toSV,c0=P(X,Y,h),c1=P(X+1,Y,h),c2=P(X+1,Y+1,h),c3=P(X,Y+1,h);
  if(G.tt[y*G.w+x]===2){ // 말뚝
    for(const [a,b] of [[.12,.12],[.88,.12],[.12,.88],[.88,.88]]){const p=P(X+a,Y+b,h),q=P(X+a,Y+b,-6);wline(p,q,'#3e2e1a',3);}
  }
  poly([P(X,Y+1,0),P(X+1,Y+1,0),P(X+1,Y+1,h),P(X,Y+1,h)],'#5b4630');
  poly([P(X+1,Y,0),P(X+1,Y+1,0),P(X+1,Y+1,h),P(X+1,Y,h)],'#6a5238');
  poly([c0,c1,c2,c3],'#8d7449','#3f3120',1);
  const fl=hsh(x*1.9,y*2.7)>.5?1:0;   // 좌우반전 변형: 널 명암·말뚝 높이 순서를 뒤집는다
  for(let k=1;k<6;k++){const f=k/6,a=[c0[0]+(c3[0]-c0[0])*f,c0[1]+(c3[1]-c0[1])*f],b=[c1[0]+(c2[0]-c1[0])*f,c1[1]+(c2[1]-c1[1])*f];wline(a,b,(k+fl)%2?'#6f5a38':'#a38a5a',1);}
  wline(c0,c1,'#3f3120',2.2);wline(c3,c2,'#3f3120',2.2);
  for(const f of [.1,.5,.9]){const hh=5+(((f*10|0)+fl)%2?1.6:0),a=P(X+f,Y,h),b=P(X+f,Y,h+hh),c=P(X+f,Y+1,h),d=P(X+f,Y+1,h+hh);wline(a,b,'#4a3a22',2);wline(c,d,'#4a3a22',2);}
}
function drawShaftHatch(x,y){
  const z=cam.z,[sx,sy]=toS(x+.5,y+.5),sink=3*z;
  cx.fillStyle='#2e3238';cx.beginPath();cx.ellipse(sx,sy-sink+2*z,15*z,7.5*z,0,0,6.3);cx.fill();
  cx.fillStyle='#69727a';cx.beginPath();cx.ellipse(sx,sy-sink,13*z,6.5*z,0,0,6.3);cx.fill();
  cx.strokeStyle='#3b4147';cx.lineWidth=Math.max(1,1.5*z);cx.beginPath();cx.ellipse(sx,sy-sink,9*z,4.5*z,0,0,6.3);cx.stroke();
  cx.beginPath();cx.moveTo(sx-9*z,sy-sink);cx.lineTo(sx+9*z,sy-sink);cx.moveTo(sx,sy-sink-4.5*z);cx.lineTo(sx,sy-sink+4.5*z);cx.stroke();
  cx.fillStyle='#d9ad4e';cx.beginPath();cx.arc(sx,sy-sink,2*z,0,6.3);cx.fill();
}
function drawRoof(i){
  const w=G.w,x=i%w,y=(i/w)|0,lad=G.up[i]===3;
  const top='#7c858e',left='#4c535a',right='#5f676f',H=13;
  wbox(x+.02,y+.02,x+.98,y+.98,0,H,top,left,right,'#2c3135');
  // 판금 이음선과 리벳
  const a=pt(x+.5,y+.02,H),b=pt(x+.5,y+.98,H);wline(a,b,'#5a6269',1);
  const c=pt(x+.02,y+.5,H),d=pt(x+.98,y+.5,H);wline(c,d,'#5a6269',1);
  cx.fillStyle='#9aa3ab';
  for(const [px,py] of [[.14,.14],[.86,.14],[.14,.86],[.86,.86]]){const p=pt(x+px,y+py,H);cx.beginPath();cx.arc(p[0],p[1],Math.max(.8,1.1*cam.z),0,6.3);cx.fill();}
  if(lad){
    const o=[pt(x+.3,y+.3,H),pt(x+.7,y+.3,H),pt(x+.7,y+.7,H),pt(x+.3,y+.7,H)];
    poly(o,'#0b0d0f','#2c3135',1);
    const p1=pt(x+.38,y+.5,H),q1=pt(x+.38,y+.5,H+11),p2=pt(x+.62,y+.5,H),q2=pt(x+.62,y+.5,H+11);
    wline(p1,q1,'#d9ad4e',2);wline(p2,q2,'#d9ad4e',2);
    for(let k=0;k<4;k++){const hgt=H+2+k*3;wline(pt(x+.38,y+.5,hgt),pt(x+.62,y+.5,hgt),'#e6c36a',1.4);}
  }
}

// ---- 그리기: 지하 층 ----
function drawTunnelTile(x,y,i){
  const z=cam.z,w=G.w,o=G.under[i],[sx,sy]=toS(x,y),hz=9*z,W2=32*z,H2=16*z;
  const own=o===1,cave=o===CAVE;
  const floor=cave?'#586471':own?'#8a6a45':'#8a4b3d';
  tileDia(x,y,-.01);cx.fillStyle=floor;cx.fill();
  if(G.urail[i])drawUndRail(x,y,i);
  const k=hsh(x,y);
  cx.fillStyle='rgba(0,0,0,.12)';cx.beginPath();cx.ellipse(sx+(k-.5)*20*z,sy+H2+(hsh(y,x)-.5)*8*z,6*z,2.5*z,0,0,6.3);cx.fill();
  const solid=(dx,dy)=>{const nx=x+dx,ny=y+dy;if(!inb(nx,ny))return true;const n=ny*w+nx;return !(G.under[n]&&G.open[0][n]);};
  const T=[sx,sy],R=[sx+W2,sy+H2],B=[sx,sy+2*H2],L=[sx-W2,sy+H2];
  const up=(p,h)=>[p[0],p[1]-h];
  const wall=cave?['#38414b','#2e363f','#434d59']:['#4a3827','#3a2b1e','#56402b'];
  if(solid(-1,0))poly([L,T,up(T,hz),up(L,hz)],wall[2]);
  if(solid(0,-1))poly([T,R,up(R,hz),up(T,hz)],wall[2]);
  if(solid(1,0)){poly([R,B,up(B,hz),up(R,hz)],wall[0]);if(!cave)wline(up(R,hz),up(B,hz),'#6b4a2a',2);}
  if(solid(0,1)){poly([B,L,up(L,hz),up(B,hz)],wall[1]);if(!cave)wline(up(B,hz),up(L,hz),'#6b4a2a',2);}
  if(!cave&&G.up[i]!==4){ // 지지 기둥
    if(solid(1,0)&&solid(0,1)){wline(B,up(B,hz),'#7a5a34',2.4);}
  }
  const tx=sx,ty=sy+H2;
  if(G.up[i]===4){ // 사다리 / 수직갱
    cx.strokeStyle='#e6c36a';cx.lineWidth=Math.max(1,1.8*z);
    cx.beginPath();cx.moveTo(tx-5*z,ty+4*z);cx.lineTo(tx-5*z,ty-20*z);cx.moveTo(tx+5*z,ty+4*z);cx.lineTo(tx+5*z,ty-20*z);cx.stroke();
    for(let r=0;r<5;r++){cx.beginPath();cx.moveTo(tx-5*z,ty-r*5*z);cx.lineTo(tx+5*z,ty-r*5*z);cx.stroke();}
    cx.fillStyle='rgba(255,240,180,.25)';cx.beginPath();cx.ellipse(tx,ty,11*z,5.5*z,0,0,6.3);cx.fill();
  }
  if(G.mouth[i]){cx.fillStyle='rgba(140,200,235,.3)';cx.beginPath();cx.ellipse(tx,ty,14*z,7*z,0,0,6.3);cx.fill();}
  if(cave&&k>.82){cx.fillStyle='#8fd4ff';poly([[tx-2*z,ty],[tx,ty-9*z],[tx+2*z,ty]],'#8fd4ff');}
}
function renderUnder(x0,y0,x1,y1){
  const z=cam.z,w=G.w,op=G.open[0];
  cx.fillStyle='#0c0907';cx.fillRect(0,0,W,H);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*w+x;
    if(G.under[i]&&op[i])continue;
    if(z<.62){tileDia(x,y,-.04);const g=(19+hsh(x,y)*9)|0;cx.fillStyle=`rgb(${g+9},${g+3},${g-3})`;cx.fill();continue;}
    tileDia(x,y,-.01);const g=(19+hsh(x,y)*9)|0;cx.fillStyle=`rgb(${g+9},${g+3},${g-3})`;cx.fill();
    if(hsh(y,x*3)>.9){const [sx,sy]=toS(x+.5,y+.5);cx.fillStyle='rgba(255,255,255,.05)';cx.beginPath();cx.ellipse(sx,sy,5*z,2.5*z,0,0,6.3);cx.fill();}
  }
  // 지상 표식: 내 깃발·참호(희미하게)
  cx.globalAlpha=.22;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*w+x;if(G.trench[i]===1&&!(G.under[i]&&op[i])){tileDia(x,y,.12);cx.fillStyle='#6fa0d8';cx.fill();}}
  cx.globalAlpha=1;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*w+x;if(G.under[i]&&op[i])drawTunnelTile(x,y,i);}
  // 작업 표시
  for(const t of G.tasks.values()){
    if(!t.lay||t.x<x0||t.x>x1||t.y<y0||t.y>y1)continue;
    tileDia(t.x,t.y,.1);cx.fillStyle='rgba(217,173,78,.28)';cx.fill();
    cx.strokeStyle='#d9ad4e';cx.setLineDash([4,3]);cx.lineWidth=1.2;cx.stroke();cx.setLineDash([]);
    if(t.prog>0){const [sx,sy]=toS(t.x+.5,t.y+.5);cx.fillStyle='rgba(0,0,0,.6)';cx.fillRect(sx-12*z,sy-3,24*z,5);cx.fillStyle='#d9ad4e';cx.fillRect(sx-12*z,sy-3,24*z*(t.prog/t.work),5);}
  }
  uiGround(x0,y0,x1,y1);drawMarks(x0,y0,x1,y1);
  const list=[];
  for(const u of G.units){
    if(u.dead||u.state==='crew'||u.x<x0-1||u.x>x1+2||u.y<y0-1||u.y>y1+2)continue;
    if(u.lay){const i=Math.floor(u.y)*w+Math.floor(u.x);if(u.team===0||op[i])list.push({d:u.x+u.y+.2,u});}
    else if(u.team===0&&u.state!=='gar'){const [sx,sy]=toS(u.x,u.y);cx.fillStyle=u.sel?'#7dff7d':'rgba(95,165,232,.7)';cx.beginPath();cx.arc(sx,sy-3*z,Math.max(2,2.6*z),0,6.3);cx.fill();}
  }
  list.sort((a,b)=>a.d-b.d);for(const e of list)drawUnit(e.u);
  for(const f of G.fx){if(f.k==='dead'&&f.lay){}}
  // 어둠 비네팅
  const g=cx.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.75);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.6)');cx.fillStyle=g;cx.fillRect(0,0,W,H);
  cx.fillStyle='#e6c36a';cx.font='600 13px system-ui, sans-serif';cx.fillText('지하 층 · [U] 지상으로',14,H-14);
  uiTop();drawMini();
}

// 지하의 부상병은 벽을 뚫지 않고 먼저 지상 출구로 나간 뒤 의무 막사로 후송된다.
const _reqMedU=requestMedical;
requestMedical=function(u){
  if(u&&!u.dead&&(u.lay|0)===1){
    if(u.after&&u.after.med)return false;
    if(![...G.obSet].some(o=>o.type==='medbay'&&o.team===u.team))return false;
    const tr=pathToTransit(u,0);
    if(!tr){u.medCooldown=3;return false;}
    releaseUnit(u);u.queue=[];u.sel=false;
    u.path=tr.path;u.after={lay:0,tx:Math.floor(u.x),ty:Math.floor(u.y),at:tr.tile,med:true};
    if(tr.path.length)u.state='move';else arrive(u);
    return false;
  }
  return _reqMedU(u);
};

/* ---- 38_demolition.js ---- */
// ================= 건물 해체: 폭약 설치 → 대피 → 폭파 · 잔해 =================
function spawnRubble(o){
  const ty=o.size>=3?'rubble3':o.size===2?'rubble2':'rubble';
  const r=addOb(ty,o.x,o.y);if(r)r.from=o.type==='ruin'?(o.from||'apartment'):o.type;
  return r;
}
function startFuse(t){
  const o=G.obst[t.idx];if(!o){return;}
  t.phase=1;t.fuseMax=t.fuse=3.2+o.size*.45;t.beep=0;t.prog=t.work*.72;
  for(const id of [...o.occ]){const u=G.uid.get(id);if(u)leaveGar(u);}
  const cxw=o.x+o.size/2,cyw=o.y+o.size/2,R=o.size/2+5.8;
  for(const id of [...t.workers]){
    const u=G.uid.get(id);if(!u||u.dead)continue;
    let a0=Math.atan2(u.y-cyw,u.x-cxw);if(Math.hypot(u.x-cxw,u.y-cyw)<.3)a0=Math.random()*6.28;
    let done=false;
    for(const da of [0,.45,-.45,.9,-.9,1.4,-1.4,2.0,-2.0]){
      const a=a0+da,tx=Math.round(cxw+Math.cos(a)*R-.5),ty=Math.round(cyw+Math.sin(a)*R-.5);
      if(!inb(tx,ty)||G.obst[ty*G.w+tx]||G.tt[ty*G.w+tx]===2||G.trench[ty*G.w+tx]===255)continue;
      const p=findPath(Math.floor(u.x),Math.floor(u.y),tx,ty,false,1);
      if(p!==null){u.path=p;u.state='flee';u.face=a;done=true;break;}
    }
    if(!done){u.state='fuse';u.path=[];}
  }
  sfx('alarm',cxw,cyw);
}
function stepBomb(t,dt){
  if(!t.phase){
    const n=t.workers.size;
    if(n>0){
      t.prog+=n*dt*weatherWork();
      if(Math.random()<dt*3){fxPush({k:'chip',x:t.x+.5,y:t.y+.5,t:0,d:.3,kind:'demo'});sfx('plant',t.x+.5,t.y+.5);}
      if(t.prog>=t.work*.72)startFuse(t);
    }
    return;
  }
  t.fuse-=dt;
  const o=G.obst[t.idx];
  t.prog=t.work*(.72+.28*(1-Math.max(0,t.fuse)/t.fuseMax));
  t.beep-=dt;
  if(t.beep<=0){t.beep=Math.max(.16,t.fuse/7);sfx('beep',t.x+.5,t.y+.5);if(o)o.fl=.09;}
  if(t.fuse<=0)detonate(t);
}
function detonate(t){
  const o=G.obst[t.idx];
  if(!o){G.tasks.delete(t.key);return;}
  const cxw=o.x+o.size/2,cyw=o.y+o.size/2,R=o.size/2+2.6,d=OB[o.type];
  for(const u of G.units){
    if(u.dead||u.lay)continue;
    const dd=Math.hypot(u.x-cxw,u.y-cyw);
    if(dd<R)hurt(u,Math.max(14,95*(1-dd/R)),null);
  }
  for(const v of G.vehicles)if(!v.dead&&Math.hypot(v.x-cxw,v.y-cyw)<R)damageVehicle(v,60,null);
  for(let k=0;k<4+o.size*2;k++){
    const a=Math.random()*6.28,r=Math.random()*o.size*.55;
    fxPush({k:'boom',x:cxw+Math.cos(a)*r,y:cyw+Math.sin(a)*r,t:0,d:.5+Math.random()*.4});
    fxPush({k:'dust',x:cxw+Math.cos(a)*r*1.3,y:cyw+Math.sin(a)*r*1.3,t:0,d:.9+Math.random()*.7});
  }
  fxPush({k:'smoke',x:cxw,y:cyw,t:0,d:2.6});
  sfx('boom',cxw,cyw);setTimeout(()=>sfx('boom',cxw,cyw),130);
  finishTask(t);
}
function drawCharges(o){
  const d=OB[o.type];if(!d||!d.building)return;
  const t=G.tasks.get(tkey('demo',o.idx));if(!t||!t.bomb||(!t.phase&&t.prog<=0))return;
  const K=2*o.size+2,frac=t.phase?1:Math.min(1,t.prog/(t.work*.72));
  const n=Math.max(1,Math.ceil(K*frac-1e-6)),z=cam.z;
  const x0=o.x+.06,y0=o.y+.06,x1=o.x+o.size-.06,y1=o.y+o.size-.06;
  const hh1=5,hh2=o.type==='apartment'?26:o.type==='shed'?7:13;
  const blink=t.phase?Math.sin(G.time*(10+(1-t.fuse/t.fuseMax)*26))>0:Math.sin(G.time*4)>0;
  const prev=[null,null],per=Math.ceil(K/2);
  for(let k=0;k<n;k++){
    const face=k%2,a=k>>1,f=(a%per+.5)/per,h=(a%2)?hh2:hh1;
    const p=face?pt(x1+.03,y0+(y1-y0)*f,h):pt(x0+(x1-x0)*f,y1+.03,h);
    if(prev[face])wline(prev[face],[p[0],p[1]-2*z],'rgba(15,15,15,.85)',Math.max(1,1.1*z));
    prev[face]=[p[0],p[1]-2*z];
    drawChargeSpr(p[0],p[1],blink,blink&&t.phase);
  }
}
function drawRubble(o,L,occ){
  const z=cam.z,s=o.size,from=o.from||'house';
  const PAL={apartment:['#a39f94','#8d897f','#706c63'],house:['#a8654c','#8a5240','#6d3f31'],warehouse:['#7d8a92','#667078','#4f585e'],shed:['#9a784c','#7a5c3a','#5d4429']};
  const pal=PAL[from]||PAL.apartment;
  shadowAt(o.x+s/2+.1,o.y+s/2+.1,26*s,10*s);
  for(let k=0;k<s*s*9;k++){
    const px=o.x+.08+hsh(o.idx+k,k*3)*(s-.16),py=o.y+.08+hsh(k*5,o.idx+k)*(s-.16),p=pt(px,py,0);
    cx.fillStyle=hsh(k,o.idx)>.55?'#8d897f':'#6a665d';cx.beginPath();cx.ellipse(p[0],p[1],(1.8+hsh(k,7)*3)*z,(1+hsh(k,9)*1.5)*z,0,0,6.3);cx.fill();
  }
  const pcs=[];
  for(let k=0;k<s*s*4+2;k++){
    const w=.22+hsh(o.idx+k,11)*.34,dd=.22+hsh(o.idx+k,13)*.34;
    const px=o.x+.05+hsh(o.idx+k,17)*(s-w-.1),py=o.y+.05+hsh(o.idx+k,19)*(s-dd-.1);
    pcs.push({px,py,w,dd,h:3+hsh(o.idx+k,23)*(5+s*1.6),c:k%3});
  }
  for(let k=0;k<s;k++){ // 서 있는 벽 조각 (엄폐)
    const horiz=hsh(o.idx+k,29)>.5,len=.7+hsh(o.idx+k,31)*.8,px=o.x+.05+hsh(o.idx+k,37)*(s-.3-(horiz?len:0)),py=o.y+.05+hsh(o.idx+k,41)*(s-.3-(horiz?0:len));
    pcs.push({px,py,w:horiz?len:.14,dd:horiz?.14:len,h:11+hsh(o.idx+k,43)*8,c:0,wall:1});
  }
  pcs.sort((a,b)=>(a.px+a.py+a.w/2+a.dd/2)-(b.px+b.py+b.w/2+b.dd/2));
  for(const c of pcs){
    wbox(c.px,c.py,c.px+c.w,c.py+c.dd,0,c.h,L(pal[0]),L(pal[c.c===1?1:0]),L(pal[c.c===2?2:1]),'rgba(25,22,18,.55)');
    if(c.wall&&from==='apartment'){wline(pt(c.px+c.w*.3,c.py+c.dd*.5,c.h),pt(c.px+c.w*.3,c.py+c.dd*.5,c.h+6),'#4b3f35',1.1);}
  }
  const q=[[.5,.5],[1.3,1.3],[.8,1.6],[2,.8]];
  for(let k=0;k<Math.min(occ.length,q.length);k++){const pp=q[k];peek(pt(o.x+Math.min(pp[0],s-.3),o.y+Math.min(pp[1],s-.3),12),occ[k],.85,true);}
}
