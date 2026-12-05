// ================================================================
// AI: 지휘·고급 전술·파츠 시스템
// 합쳐진 모듈(원래 파일): 18_ai-brain.js, 64_ai-advanced.js, 70_ai-parts.js
// ================================================================

/* ---- 18_ai-brain.js ---- */
// ================= AI: 실시간 상황 대응 지휘 =================
function foesNear(T,x,y,r){
  let n=0,sx=0,sy=0,veh=0;
  for(const e of G.units){
    if(e.dead||e.state==='crew'||isAllyT(e.team,T.id)||e.lay||inRoof(e)||hiddenUnit(e))continue;
    if(Math.hypot(e.x-x,e.y-y)<=r){n++;sx+=e.x;sy+=e.y;}
  }
  for(const v of G.vehicles){
    if(v.dead||v.team===T.id)continue;
    if(Math.hypot(v.x-x,v.y-y)<=r){n+=3;veh++;sx+=v.x*3;sy+=v.y*3;}
  }
  return {n,veh,x:n?sx/n:x,y:n?sy/n:y};
}
function friendsNear(T,x,y,r){
  let n=0;
  for(const u of G.units)if(!u.dead&&u.team===T.id&&u.state!=='crew'&&!u.lay&&Math.hypot(u.x-x,u.y-y)<=r)n++;
  for(const v of G.vehicles)if(!v.dead&&v.team===T.id&&Math.hypot(v.x-x,v.y-y)<=r)n+=3;
  return n;
}
function nearestOwnTrench(T,x,y,maxd){
  let best=null,bd=maxd*maxd;
  for(const ti of T.trench){
    if(G.trench[ti]!==T.id+1||G.up[ti]===2||G.up[ti]===3)continue;
    const tx=ti%G.w,ty=(ti/G.w)|0,d=(tx-x)*(tx-x)+(ty-y)*(ty-y);
    if(d<bd){bd=d;best=[tx,ty];}
  }
  return best;
}
function aiBuildNear(T,free,take,focus,types){
  if(free.length<2||T.trench.length<=8)return;
  const type=types[Math.floor(Math.random()*types.length)];
  if(!OB[type]||!canAfford(T,OB[type].cost))return;
  let best=null,bs=1e9;
  for(let k=0;k<36;k++){
    const ti=T.trench[Math.floor(Math.random()*T.trench.length)],x=ti%G.w,y=(ti/G.w)|0;
    const nx=x+rint(Math.random,-1,1),ny=y+rint(Math.random,-1,1);
    if(taskCheck(T.id,'build',nx,ny,type))continue;
    const d=Math.hypot(nx-focus.x,ny-focus.y);if(d<bs){bs=d;best=[nx,ny];}
  }
  if(best){const t=getTask(T.id,'build',best[0],best[1],type,true);if(t)orderTasks(take(Math.min(3,free.length)),[t]);}
}
function aiTunnel(T,A,tf,free,take){
  if(G.time<140||free.length<2)return;
  if(A.shaft===undefined){
    if(Math.random()>.35||T.trench.length<12)return;
    let bi=-1,bd=1e9;
    for(const ti of T.trench){
      if(G.trench[ti]!==T.id+1||G.up[ti])continue;
      const d=Math.hypot(ti%G.w-tf.x,((ti/G.w)|0)-tf.y);if(d<bd){bd=d;bi=ti;}
    }
    if(bi<0)return;
    const x=bi%G.w,y=(bi/G.w)|0;
    if(taskCheck(T.id,'upg',x,y,'shaft'))return;
    const t=getTask(T.id,'upg',x,y,'shaft',true);
    if(t){orderTasks(take(2),[t]);A.shaft=bi;A.shaftAt=G.time;}
    return;
  }
  if(G.up[A.shaft]!==4){if(G.time-A.shaftAt>90)A.shaft=undefined;return;}
  if(A.tunHead===undefined)A.tunHead=A.shaft;
  if(G.under[A.tunHead]!==T.id+1)return; // 마지막 칸이 아직 파이는 중
  if((A.tunLen||0)>=Math.min(46,10+G.w*.35))return;
  let cx=A.tunHead%G.w,cy=(A.tunHead/G.w)|0;const tiles=[];
  for(let s=0;s<4;s++){
    const dx=tf.x-cx,dy=tf.y-cy;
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
}

// ---- AI 성향 · 전술 ----
// 성향(persona)은 팀마다 한 번 정해지고, 원정 부대를 보낼 때마다 전술(tactic)을 새로 고른다.
//  frontal 정면 진격 · rush 전력 돌격(후퇴 없음) · flank 측면 우회 · ambush 덤불 매복 후 기습
const AIP={
  aggressive:{delay:.55,frac:.8,ready:.6,ret:2.6,dig:.8,w:{rush:.35,frontal:.25,flank:.25,ambush:.15}},
  defensive:{delay:1.45,frac:.5,ready:1.3,ret:1.2,dig:1.5,w:{frontal:.4,flank:.2,ambush:.4,rush:0}},
  tricky:{delay:1,frac:.55,ready:.95,ret:1.5,dig:1,w:{ambush:.4,flank:.45,frontal:.1,rush:.05}},
  balanced:{delay:1,frac:.6,ready:1,ret:1.6,dig:1,w:{frontal:.4,flank:.3,ambush:.2,rush:.1}}
};
function aiPickTactic(P,strengthRatio,hasBush,A){
  const w=Object.assign({},P.w);
  if(A&&A.tw)for(const k in w)w[k]*=A.tw[k]||1;   // 지난 원정 성과로 보정
  if(!hasBush)w.ambush=0;
  if(strengthRatio>1.5)w.rush=(w.rush||0)+.25;
  if(strengthRatio<.9){w.rush=0;w.flank=(w.flank||0)+.15;}
  let tot=0;for(const k in w)tot+=w[k];let r=Math.random()*tot;
  for(const k in w){r-=w[k];if(r<=0)return k;}
  return 'frontal';
}
function aiFindBush(px,py,r){
  let best=null,bd=1e9;
  for(let dy=-r;dy<=r;dy+=1)for(let dx=-r;dx<=r;dx+=1){
    const x=Math.round(px+dx),y=Math.round(py+dy);
    if(!inb(x,y))continue;const i=y*G.w+x;
    if(!G.brush[i]||G.obst[i]||G.tt[i]===2||G.trench[i])continue;
    const d=Math.hypot(dx,dy);if(d<bd){bd=d;best=[x,y];}
  }
  return best;
}
// 기본 AI 본체(방어·원정·확장·건설). 실행은 70_ai-parts.js 의 파츠 디스패처(aiTick)가 맡는다.
function aiCoreTick(T,dt){
  const A=T.ai;
  T.apT=(T.apT||0)-dt;
  if(T.apT<=0&&G.phase==='play'){T.apT=AIX.every*(.9+Math.random()*.2);try{aiPlus(T);}catch(e){console.error('[AI+]',e);}}
  A.next-=dt;if(A.next>0)return;
  A.next=1.3+Math.random()*.5;
  aiShop(T);
  const mine=G.units.filter(u=>u.team===T.id&&!u.dead&&u.state!=='crew');if(!mine.length)return;
  const foes=G.flags.filter(f=>f.team!==T.id&&G.teams[f.team].alive);if(!foes.length)return;
  const my=T.flag,W2=G.w;
  const mineStr=teamCount(T.id);
  // 목표 선택: 가깝고 약한 상대를 우선
  let tf=foes[0],bs=1e9;
  for(const f of foes){const s=Math.hypot(f.x-my.x,f.y-my.y)*.6+teamCount(f.team)*1.8-Math.min(30,aiUnderAttack(T,f)*2.5);if(s<bs){bs=s;tf=f;}}
  const enemyStr=Math.max(1,teamCount(tf.team));
  // 지하 작업이 끝나 노는 병사는 지상으로 복귀
  {
    const ug=mine.filter(u=>u.lay&&!u.dead&&!u.task&&!u.queue.length&&u.state==='idle'&&!u.after&&!u.medTarget);
    for(const u of ug){
      u.ugIdle=(u.ugIdle||0)+1;
      if(u.ugIdle<2)continue;u.ugIdle=0;
      const sh=A.shaft!==undefined&&G.up[A.shaft]===4?A.shaft:null;
      orderMoveL([u],sh!==null?sh%W2:Math.floor(u.x),sh!==null?(sh/W2)|0:Math.floor(u.y),0);
    }
  }
  const fighters=mine.filter(u=>!u.gar&&!u.lay&&!['med','medwait','medmove','medqueue'].includes(u.state));
  A.squad=(A.squad||[]).filter(id=>{const u=G.uid.get(id);return u&&!u.dead&&u.team===T.id;});
  const inSquad=new Set(A.squad);
  let free=mine.filter(u=>!u.gar&&!u.lay&&!u.garTarget&&!u.task&&u.state!=='move'&&u.state!=='work'&&!u.queue.length&&!inSquad.has(u.id)&&!u.aiRole);
  const take=(n)=>free.splice(0,n);
  const tanks=G.vehicles.filter(v=>v.team===T.id&&!v.dead&&v.type==='tank');
  const homeR=12+G.w*.05;
  const home=foesNear(T,my.x,my.y,homeR);
  if(!A.persona)aiRollPersona(A);
  const P=AIP[A.persona];
  if(A.attackAt===undefined)A.attackAt=(40+G.w*.6+Math.random()*25)*P.delay;

  // ── 1. 본진 방어: 가까운 적이 있으면 즉시 대응 ──
  if(home.n>0){
    A.mode='defend';
    const rally=nearestOwnTrench(T,home.x,home.y,homeR+4)||[my.x,my.y];
    // 원정 부대가 열세인데 본진이 위험하면 복귀
    const homeFr=friendsNear(T,my.x,my.y,homeR);
    let react=fighters.filter(u=>!u.task||u.state!=='work');
    if(home.n>homeFr*1.2){
      react=fighters; // 위급: 작업 중인 병사까지 전원 투입
      if(A.squad.length){A.f=Math.max(0,(A.f||0)-.4);A.attackAt=G.time+18;}
    }
    const mv=react.filter(u=>Math.hypot(u.x-rally[0],u.y-rally[1])>3.5).slice(0,Math.max(3,Math.ceil(fighters.length*.8)));
    if(mv.length)orderMove(mv,rally[0],rally[1]);
    if(tanks.length)orderVehicles(tanks.filter(v=>Math.hypot(v.x-home.x,v.y-home.y)>6),Math.round(home.x+(my.x-home.x)*.35),Math.round(home.y+(my.y-home.y)*.35));
    const enemyVeh=home.veh>0;
    aiBuildNear(T,free,take,home,enemyVeh?['mortar','bunker','mg','tank','sandbag']:['mg','sandbag','sandbag','tower','bunker']);
    A.squad=[]; // 방어 중에는 원정 부대를 해체해 전력을 본진에 집중
    return;
  }
  A.mode='macro';

  // ── 2. 원정 부대 운용: 집결 → 진격(단계별 전진) → 접촉 판단 → 후퇴 ──
  const dxl=tf.x-my.x,dyl=tf.y-my.y,L=Math.hypot(dxl,dyl)||1;
  const lat=A.tactic==='flank'?A.side*L*.3:0,px0=-dyl/L,py0=dxl/L;   // 우회 전술: 진격선에서 옆으로 호를 그리며 접근
  const wpAt=(f)=>{const o=lat*Math.sin(Math.PI*Math.min(1,f));return [clamp(Math.round(my.x+dxl*f+px0*o),1,G.w-2),clamp(Math.round(my.y+dyl*f+py0*o),1,G.h-2)];};
  const strengthRatio=mineStr/enemyStr;
  const prepared=fighters.length>=8&&strengthRatio>.9;
  const ready=G.time>A.attackAt*(prepared?.5:1)&&(strengthRatio>.6*P.ready||prepared||G.time>A.attackAt+35);
  if(!A.squad.length&&ready&&fighters.length>=4){
    const pool=fighters.filter(u=>(!u.task||u.state!=='work')&&!u.aiRole).sort((a,b)=>aiRoleRank(a)-aiRoleRank(b)||Math.hypot(a.x-tf.x,a.y-tf.y)-Math.hypot(b.x-tf.x,b.y-tf.y));   // 돌격소총·소총수 우선, 저격·경기관총은 진지 역할
    // 전술 선택: 매복 후보 덤불을 진격선 60% 지점 근처에서 찾는다
    const bushSpot=aiFindBush(my.x+dxl*.6+(-dyl/L)*A.side*L*.1,my.y+dyl*.6+(dxl/L)*A.side*L*.1,12);
    A.tactic=aiPickTactic(P,strengthRatio,!!bushSpot,A);
    if(A.tactic==='flank')A.side=aiPickSide(T,my,tf,dxl,dyl,L);   // 위협이 약한 쪽으로 우회
    A.ambush=A.tactic==='ambush'?bushSpot:null;A.ambushGo=false;A.ambushT=0;
    const frac=A.tactic==='rush'?.9:(strengthRatio>1.3?P.frac+.15:P.frac);
    const take2=pool.slice(0,Math.max(4,Math.floor(fighters.length*frac)));
    A.squad=take2.map(u=>u.id);A.f=A.tactic==='rush'?.3:.12;A.hold=0;A.mode='gather';
    const wp=A.ambush?A.ambush:wpAt(A.f);orderMove(take2,wp[0],wp[1]);
    if(tanks.length)orderVehicles(tanks,wp[0],wp[1]);
  }else if(A.squad.length&&A.tactic==='ambush'&&A.ambush&&!A.ambushGo){
    // 매복: 덤불에 모여 숨어 있다가, 적이 접근하거나 시간이 지나면 기습으로 전환
    A.mode='ambush';
    const sq=A.squad.map(id=>G.uid.get(id)).filter(Boolean),sp=A.ambush;
    const there=sq.filter(u=>Math.hypot(u.x-sp[0],u.y-sp[1])<4.5);
    if(there.length<sq.length*.6){const far=sq.filter(u=>!there.includes(u)&&u.state!=='move');if(far.length)orderMove(far,sp[0],sp[1]);}
    else{
      A.ambushT++;
      const trig=foesNear(T,sp[0],sp[1],11);
      if(trig.n>0||A.ambushT>20){A.ambushGo=true;A.f=Math.max(A.f||0,.65);A.tactic='frontal';}
    }
  }else if(A.squad.length){
    const sq=A.squad.map(id=>G.uid.get(id));
    let sx=0,sy=0;for(const u of sq){sx+=u.x;sy+=u.y;}sx/=sq.length;sy/=sq.length;
    const local=foesNear(T,sx,sy,11),mineLocal=friendsNear(T,sx,sy,9);
    const tight=sq.filter(u=>Math.hypot(u.x-sx,u.y-sy)<6).length/sq.length;
    if(A.tactic!=='rush'&&local.n>mineLocal*P.ret+1&&local.n>=3){
      // 후퇴: 가까운 아군 참호/의무막사로 물러나 재편성
      A.mode='retreat';
      const back=nearestOwnTrench(T,sx+(my.x-sx)*.4,sy+(my.y-sy)*.4,18)||[my.x,my.y];
      orderMove(sq,back[0],back[1]);
      if(tanks.length)orderVehicles(tanks,back[0],back[1]);
      A.f=Math.max(.05,(A.f||0)-.25);A.attackAt=G.time+12+Math.random()*10;A.squad=[];
    }else if(local.n>0){
      A.mode='fight'; // 교전 중에는 전진하지 않고 진지 유지 · 전차는 화력 지원
      if(tanks.length)orderVehicles(tanks.filter(v=>Math.hypot(v.x-sx,v.y-sy)>5),Math.round(sx),Math.round(sy));
      A.hold=(A.hold||0)+1;
      if(A.hold>8&&mineLocal>local.n*1.15){const wp=wpAt(Math.min(1,(A.f||0)+.06));orderMove(sq,wp[0],wp[1]);A.hold=0;}
    }else if(A.f>=.85&&typeof aiHunt==='function'&&aiHunt(T,A,sq,tf,sx,sy)){
      // 적 기지에 도달: 남은 적 추격·사살 → 적이 없으면 적 구조물 철거 (src/83_ai-hunt.js)
    }else if(tight>=.65||(A.hold||0)>6){
      A.mode='advance';A.hold=0;
      A.f=Math.min(1,(A.f||0)+(10/L));
      const stop=Math.max(0,1-5/L),f=Math.min(A.f,stop),wp=wpAt(f);
      orderMove(sq,wp[0],wp[1]);
      if(tanks.length)orderVehicles(tanks,wpAt(Math.max(0,f-2/L))[0],wpAt(Math.max(0,f-2/L))[1]);
      if(A.f>=1){A.f=.9;}
    }else{A.hold=(A.hold||0)+1;A.mode='gather';} // 뒤처진 병력을 기다림
    // 증원: 놀고 있는 병사를 합류시킴
    if(A.squad.length&&free.length>=3&&mineStr>enemyStr){
      const add=take(2);for(const u of add)A.squad.push(u.id);
      const wp=wpAt(Math.max(.1,(A.f||.1)-.08));orderMove(add,wp[0],wp[1]);
    }
  }

  // ── 3. 후방 운영: 철거·건설·굴착·주둔 ──
  if(free.length>=2&&(T.res.wood<25||T.res.metal<8||T.res.money<30)){
    let best=null,b2=1e9;
    for(const o of G.obSet){
      if(!o.natural||OB[o.type].nodemo||G.tasks.has(tkey('demo',o.idx)))continue;
      const d=Math.hypot(o.x-my.x,o.y-my.y);
      if(d<16&&d<b2){b2=d;best=o;}
    }
    if(best){const t=getTask(T.id,'demo',best.x,best.y,null,true);if(t)orderTasks(take(Math.min(3,free.length)),[t]);}
  }
  const enemyNearAll=foesNear(T,my.x,my.y,26);
  let types;
  if(enemyNearAll.veh>0)types=['mortar','bunker','mg','tank','mg'];
  else if(mineStr<8)types=['medbay','mg','tower'];
  else if(mineStr>enemyStr*1.3)types=['tank','truck','mortar','mg','sandbag'];
  else types=['mg','tower','bunker','mortar','medbay','tank','truck','sandbag','sandbag'];
  if(A.persona==='defensive')types=types.concat(['mg','bunker','mortar','tower']);
  if(A.persona==='aggressive')types=types.concat(['tank','truck']);
  types=types.concat(aiTuneTypes(T,types));
  aiBuildNear(T,free,take,tf,types);
  // 참호 굴착 / 포탄 구덩이 개조 / 개량
  if(free.length>=2&&T.trench.length<Math.round((40+G.w*1.1)*P.dig)){
    let fi=T.trench[0],fd=1e9;
    for(const ti of T.trench){const d=Math.hypot(ti%G.w-tf.x,((ti/G.w)|0)-tf.y);if(d<fd){fd=d;fi=ti;}}
    let cx2=fi%G.w,cy2=(fi/G.w)|0;const tiles=[];
    for(let s=0;s<5;s++){
      const dx=tf.x-cx2,dy=tf.y-cy2;
      const opts=Math.abs(dx)>=Math.abs(dy)?[[Math.sign(dx),0],[0,Math.sign(dy)||1],[0,-(Math.sign(dy)||1)]]:[[0,Math.sign(dy)],[Math.sign(dx)||1,0],[-(Math.sign(dx)||1),0]];
      let moved=false;
      for(const [ox,oy] of opts){
        if(!ox&&!oy)continue;const nx=cx2+ox,ny=cy2+oy;
        if(!inb(nx,ny)||G.obst[ny*G.w+nx]||(G.trench[ny*G.w+nx]&&G.trench[ny*G.w+nx]!==255))continue;
        tiles.push([nx,ny]);cx2=nx;cy2=ny;moved=true;break;
      }
      if(!moved)break;
    }
    if(tiles.length)issueTiles(T.id,take(Math.min(5,free.length)),'dig',tiles);
  }
  if(free.length>=2&&Math.random()<.22){
    // 최전방 참호에 천장+사다리, 또는 물가에 다리
    let fi=-1,fd=1e9;
    for(const ti of T.trench){if(G.trench[ti]!==T.id+1||G.up[ti])continue;const d=Math.hypot(ti%G.w-tf.x,((ti/G.w)|0)-tf.y);if(d<fd){fd=d;fi=ti;}}
    if(fi>=0){
      const x=fi%G.w,y=(fi/G.w)|0;
      if(!taskCheck(T.id,'upg',x,y,'roof')){const t=getTask(T.id,'upg',x,y,'roof',true);if(t)orderTasks(take(2),[t]);A.roofIdx=fi;}
    }
  }
  if(A.roofIdx!==undefined&&G.up[A.roofIdx]===2&&free.length>=1){
    const x=A.roofIdx%G.w,y=(A.roofIdx/G.w)|0;
    if(!taskCheck(T.id,'upg',x,y,'ladder')){const t=getTask(T.id,'upg',x,y,'ladder',true);if(t)orderTasks(take(1),[t]);}
    A.roofIdx=undefined;
  }
  aiTunnel(T,A,tf,free,take);
  if(free.length&&Math.random()<.5){ // 가까운 포탄 구덩이를 메워 길을 정리
    let c=null;
    for(let k=0;k<12&&!c;k++){const ti=T.trench[Math.floor(Math.random()*T.trench.length)];if(ti===undefined)break;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=ti+dy*G.w+dx;if(G.trench[n]===255&&!G.obst[n]&&!G.tasks.has(tkey('fill',n))){c=n;break;}}}
    if(c!==null){const t=getTask(T.id,'dig',c%G.w,(c/G.w)|0,null,true);if(t)orderTasks(take(1),[t]);} // 구덩이를 참호로 개조
  }
  if(free.length){
    let garN=mine.filter(u=>u.gar||u.garTarget).length;
    const garCap=Math.ceil(mine.length*(A.persona==='aggressive'?.12:A.persona==='defensive'?.38:.22));
    for(const o of G.obSet){
      if(!free.length||garN>=garCap)break;
      const d=OB[o.type];
      if(!d.slots||(!d.gun&&o.type!=='mortar'&&o.type!=='medbay')||o.occ.length>=d.slots)continue;
      if(!(o.natural||o.team===T.id)||(o.occTeam!==-1&&o.occTeam!==T.id&&o.occ.length))continue;
      if(Math.hypot(o.x-my.x,o.y-my.y)>11)continue;
      orderGarrison(take(1),o);garN++;
    }
  }
}

// ================= AI 강화 (구 58_ai-plus.js, 지휘 AI 에 통합): 플레이어가 쓸 수 있는 수단을 AI 도 쓴다 =================
//  1) 무기고를 짓고, 성향에 맞는 총기·수류탄을 헬기로 사서 병사에게 바꿔 준다
//  2) 지형에 막히면(절벽·물) 사다리/다리를 놓아 적 본진까지 길을 낸다
//  3) 동굴을 탐사하고 광석을 캔다
// 기본 지휘(18_ai-brain.js)는 그대로 두고, 이 모듈은 몇 초마다 한 번 '보조 판단'만 한다.
const AIX={every:4.5,linkEvery:14};
const AI_WPREF={   // 성향별 총기 선호 (가중치)
  aggressive:{assault:4,at:2,pistol:2,lmg:2,sniper:1},
  defensive:{lmg:4,sniper:3,assault:2,at:2,pistol:1},
  tricky:{sniper:4,pistol:3,assault:2,lmg:1,at:1},
  balanced:{assault:4,lmg:2,sniper:2,pistol:1,at:2}
};
function aiPick(w){let t=0;for(const k in w)t+=w[k];let r=Math.random()*t;for(const k in w){r-=w[k];if(r<=0)return k;}return Object.keys(w)[0];}
function aiUnderAttack(T,f){
  let n=0;
  for(const u of G.units){if(u.dead||u.lay||u.team===f.team||u.team===T.id||u.team<0)continue;if(Math.hypot(u.x-f.x,u.y-f.y)<26)n++;}
  return n;
}
function aiFreeUnits(T){
  const sq=new Set((T.ai&&T.ai.squad)||[]);
  return G.units.filter(u=>u.team===T.id&&!u.dead&&u.state==='idle'&&!u.gar&&!u.garTarget&&!u.lay&&!u.task&&!u.queue.length&&!u.fetch&&!u.wf&&!u.item&&!sq.has(u.id));
}
// ---- 1. 무기고 · 총기 · 수류탄 ----
function aiArms(T,free){
  const A=T.ai,P=AIP[A.persona||'balanced']||AIP.balanced,mineN=popOf(T.id);
  if(!armories(T.id).length){
    A.saving=mineN>=10&&G.time>100&&T.trench.length>10;   // 무기고 값을 모으는 동안 충원을 잠시 미룬다
    if(mineN>=8&&T.trench.length>10&&free.length>=2&&canAfford(T,OB.armory.cost))
      aiBuildNear(T,free,(n)=>free.splice(0,n),T.flag,['armory']);
    return;
  }
  A.saving=false;
  // 입고된 총기를 병사에게 (소총 → 새 무기)
  const rifles=wCount(T.id,'rifle');
  for(const k of WEAPBUY){
    const have=wst(T)[k]|0;if(have<1||rifles<1)continue;
    if((T.swaps||[]).some(s=>s.to===k&&(s.left>0||s.fly>0)))continue;
    swapAdd(T.id,'rifle',k,Math.min(have,Math.max(1,Math.floor(rifles*.7))));
  }
}
// 헬기 구매 한 건(총기 또는 수류탄). 샀으면 true
function aiArmsBuy(T){
  const A=T.ai;if(!A||!T.pad||!armories(T.id).length||T.order.lines.length>=5)return false;
  const mineN=popOf(T.id),enemyVeh=G.vehicles.some(v=>!v.dead&&v.team!==T.id);
  const w=Object.assign({},AI_WPREF[A.persona||'balanced']);
  if(enemyVeh)w.at=(w.at||0)+4;else w.at=Math.min(w.at||0,1);
  aiTuneW(T,w);
  const held=WEAPBUY.reduce((a,k)=>a+wCount(T.id,k)+(wst(T)[k]|0)+pendingWk(T,k),0);
  if(held<Math.ceil(mineN*.7)){
    const k=aiPick(w),want=WEAP[k].price<=60?4:WEAP[k].price<=100?3:2,n=Math.min(want,Math.floor((T.res.money-20)/WEAP[k].price));
    if(n>=1&&!shopAddWeapon(T.id,k,n))return true;
  }
  if(armFree(T.id)>=3&&pendingExp(T)<6&&T.res.money>=90){
    const k=aiPick(aiTuneExp(T,{frag:4,molotov:2,flash:2,smoke:1}));
    if(!shopAddExp(T.id,k,3))return true;
  }
  return false;
}
function pendingWk(T,k){let n=0;for(const l of T.order.lines)if(l.kind==='wpn'&&l.item===k)n+=l.n;return n;}
const _aiShopP=aiShop;
aiShop=function(T){
  if(T.ai&&T.ai.saving)return;
  if(T.ai&&aiTrade(T))return;
  if(T.ai&&popOf(T.id)>=10&&Math.random()<.8&&aiArmsBuy(T))return;
  return _aiShopP(T);
};
// ---- 2. 지형 연결 (사다리 · 다리) ----
function aiReach(T){
  const w=G.w,N=G.N,seen=new Uint8Array(N),q=[];
  const s=T.flag.y*w+T.flag.x;seen[s]=1;q.push(s);
  const walk=(i)=>{const o=G.obst[i];if(o&&(OB[o.type].block||o.blk))return false;if(G.tt[i]===2&&G.up[i]!==1)return false;return true;};
  for(let h=0;h<q.length;h++){
    const a=q[h],x=a%w,y=(a/w)|0;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=G.h)continue;const b=ny*w+nx;
      if(seen[b]||!walk(b)||!stepOK(a,b))continue;
      seen[b]=1;q.push(b);
    }
  }
  return {seen,q};
}
function aiLink(T,free,tf){
  const A=T.ai;if(free.length<1)return;
  if(A.linkAt&&G.time-A.linkAt<22)return;   // 직전 연결 공사가 끝나길 기다린다
  const w=G.w,R=aiReach(T),t0=tf.y*w+tf.x;
  if(R.seen[t0])return;                      // 이미 닿는다
  let best=null,bs=1e9;
  const dist=(i)=>Math.hypot(i%w-tf.x,((i/w)|0)-tf.y);
  for(const a of R.q){
    const x=a%w,y=(a/w)|0;
    if(G.obst[a]||G.trench[a]&&G.trench[a]!==T.id+1)continue;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=G.h)continue;const b=ny*w+nx;
      if(R.seen[b])continue;
      const d=dist(b);if(d>=bs)continue;
      if(G.tt[b]===2&&G.up[b]!==1){   // 물: 다리
        if(taskCheck(T.id,'upg',nx,ny,'bridge')===null){bs=d;best=['bridge',nx,ny];}
      }else if(G.hill&&Math.abs(G.lv[b]-G.lv[a])>=CLIMB_MIN){   // 절벽: 사다리
        const p=ladderPair(a);
        if(p&&((p.lo===a&&p.hi===b)||(p.hi===a&&p.lo===b))&&taskCheck(T.id,'upg',x,y,'climb')===null){bs=d;best=['climb',x,y];}
      }
    }
  }
  if(!best)return;
  const t=getTask(T.id,'upg',best[1],best[2],best[0],true);
  if(t){orderTasks(free.splice(0,2),[t]);A.linkAt=G.time;}
}
// ---- 3. 동굴 탐사 · 채굴 ----
function aiMine(T,free){
  if(!G.ore||free.length<2)return;
  const A=T.ai,w=G.w;
  // 열린 광석부터
  let best=null,bd=1e9;
  for(let i=0;i<G.N;i++){
    if(!G.ore[i]||!G.open[T.id][i]||G.tasks.has(tkey('mine',i)))continue;
    if(typeof avSafe==='function'&&!avSafe(i%w,(i/w)|0,AV.mineGap))continue;
    const d=Math.hypot(i%w-T.flag.x,((i/w)|0)-T.flag.y);if(d<bd){bd=d;best=i;}
  }
  if(best!==null){
    const e=issueWork(T.id,'mine',[[best%w,(best/w)|0]],null,2,free);if(!e)return;
  }
  // 아직 못 찾았으면 가까운 동굴 입구로 정찰 병사를 보낸다
  if(best===null&&(!A.scoutAt||G.time-A.scoutAt>60)&&G.time>120){
    let m=-1,md=1e9;
    for(const i of G.trans){if(!G.mouth[i]||G.open[T.id][i])continue; if(typeof avSafe==='function'&&!avSafe(i%w,(i/w)|0,AV.mineGap))continue;const d=Math.hypot(i%w-T.flag.x,((i/w)|0)-T.flag.y);if(d<md&&d<G.w*.6){md=d;m=i;}}
    if(m>=0){const u=free.splice(0,2);orderMoveL(u,m%w,(m/w)|0,1);A.scoutAt=G.time;}
  }
}
// ---- 수입: 돈이 마르면 자연 건물을 '범위'로 철거해 달러·자재를 번다 ----
function aiIncome(T,free){
  if(free.length<3)return;   // 돈이 남아도 계속 번다(자원 상한 없음)
  const A=T.ai;if(A.incAt&&G.time-A.incAt<10)return;
  let best=null,b2=1e9;
  for(const o of G.obSet){
    const d=OB[o.type];if(!o.natural||d.nodemo||!d.gain||!d.gain.money||G.tasks.has(tkey('demo',o.idx)))continue;
    const dd=Math.hypot(o.x-T.flag.x,o.y-T.flag.y);
    if(dd<b2&&dd<40){b2=dd;best=o;}
  }
  if(!best)return;
  // 가까운 같은 구역(반경 5)의 자연 건물을 한꺼번에 묶어 범위 해체
  const tiles=[];
  for(const o of G.obSet){
    const d=OB[o.type];if(!o.natural||d.nodemo||G.tasks.has(tkey('demo',o.idx)))continue;
    if(d.building&&!canAfford(T,{bullets:(d.ammo||10)*(tiles.length+1)}))continue;
    if(Math.hypot(o.x-best.x,o.y-best.y)<=5&&tiles.length<6)tiles.push([o.x,o.y]);
  }
  if(!tiles.length)return;
  const e=issueWork(T.id,'demo',tiles,null,Math.min(4,free.length),free);
  if(!e)A.incAt=G.time;
}
// ---- 적 구조물 해체: 아군이 닿는 곳의 적 방어 시설을 범위로 허문다 ----
function aiRaze(T,free,tf){
  const A=T.ai;if(free.length<3||(A.razeAt&&G.time-A.razeAt<18))return;
  if(G.time<90)return;
  // 가장 가까운 적 구조물(타깃 팀 우선) 하나를 고른다
  let best=null,b2=1e9;
  for(const o of G.obSet){
    const d=OB[o.type];if(o.natural||o.team===T.id||o.team<0||d.nodemo||G.tasks.has(tkey('demo',o.idx)))continue;
    if(!(d.gun||o.type==='mortar'||o.type==='sandbag'||o.type==='wire'||o.type==='tower'||o.type==='bunker'))continue;
    const dd=Math.hypot(o.x-T.flag.x,o.y-T.flag.y)+(o.team===tf.team?0:12);
    if(dd<b2){b2=dd;best=o;}
  }
  if(!best||b2>G.w*.9)return;
  if(foesNear(T,best.x,best.y,7).n>2)return;   // 수비병이 많으면 병력 전투가 먼저
  const tiles=[];
  for(const o of G.obSet){
    const d=OB[o.type];if(o.natural||o.team===T.id||o.team<0||d.nodemo||G.tasks.has(tkey('demo',o.idx)))continue;
    if(d.building&&!canAfford(T,{bullets:(d.ammo||10)*(tiles.length+1)}))continue;
    if(Math.hypot(o.x-best.x,o.y-best.y)<=4&&tiles.length<6)tiles.push([o.x,o.y]);
  }
  if(!tiles.length)return;
  const e=issueWork(T.id,'demo',tiles,null,Math.min(4,free.length),free);
  if(!e)A.razeAt=G.time;
}
// ---- 물자 교환: 남는 자원을 모자란 자원으로 바꾼다 ----
function aiTrade(T){
  if(T.order.lines.length>=SHOP.maxLines-2||T.order.lines.some(l=>l.kind==='trade'))return false;
  const r=T.res,need=[],spare=[];
  if(r.bullets<130)need.push(['bullets',130-r.bullets]);
  if(r.metal<30)need.push(['metal',30-r.metal]);
  if(r.wood<40)need.push(['wood',40-r.wood]);
  if(r.money<140)need.push(['money',140-r.money]);
  if(!need.length)return false;
  const sp={wood:r.wood-130,metal:r.metal-90,bullets:r.bullets-320,money:r.money-420};
  for(const k in sp)if(sp[k]>=40)spare.push([k,sp[k]]);
  if(!spare.length)return false;
  spare.sort((a,b)=>b[1]-a[1]);
  const [from,amt]=spare[0],[to]=need.find(n=>n[0]!==from)||[];
  if(!to)return false;
  return !shopAddTrade(T.id,from,to,Math.floor(amt*.8));
}
function aiPlus(T){
  if(!T.ai||!T.flag||isDef())return;
  const free=aiFreeUnits(T);
  const foes=G.flags.filter(f=>f.team!==T.id&&G.teams[f.team].alive);if(!foes.length)return;
  let tf=foes[0],bs=1e9;for(const f of foes){const s=Math.hypot(f.x-T.flag.x,f.y-T.flag.y);if(s<bs){bs=s;tf=f;}}
  aiArms(T,free);
  {T.ai.lk=(T.ai.lk||0)-AIX.every;if(T.ai.lk<=0){T.ai.lk=AIX.linkEvery;aiLink(T,free,tf);}}
  aiMine(T,free);
  aiIncome(T,free);
  aiRaze(T,free,tf);
  if(typeof stAiUpgrade==='function')stAiUpgrade(T);
}

/* ---- 64_ai-advanced.js ---- */
// ================= AI vs 자경단: 우회 + 총동원 소탕 후 복귀 =================
// 1) 우회: AI 의 이동 명령은 자경단 활동 구역(도시 반경+여유)을 지나는 경로 비용이 크게 올라가 되도록 피해서 간다.
// 2) 소탕: 본진이 안전하고 병력이 충분하면 가까운 자경단 무리를 향해 통솔 가능한 병력 전체를 보내 전멸시킨 뒤 본진으로 복귀한다.
const PURGE={avoid:6,pad:7,every:6,cool:70,minN:6,ratio:1.1,maxDist:80,timeout:110};
function milGroups(){const m=typeof isReclaim==='function'&&isReclaim()?1:2;return (G.militia||[]).filter(g=>milAlive(g).length>=m);}
function milAlive(g){return G.civs.filter(c=>c.mil&&!c.dead&&c.grp===g);}
function milDangerBuild(){
  if(G.milDT===G.time)return;G.milDT=G.time;
  const gs=milGroups();if(!gs.length){MILD=null;return;}
  if(!MILD||MILD.length!==G.N)MILD=new Float32Array(G.N);else MILD.fill(0);
  for(const g of gs){
    const R=g.R+PURGE.pad,x0=Math.max(0,Math.floor(g.cx-R)),x1=Math.min(G.w-1,Math.ceil(g.cx+R)),y0=Math.max(0,Math.floor(g.cy-R)),y1=Math.min(G.h-1,Math.ceil(g.cy+R));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const d=Math.hypot(x+.5-g.cx,y+.5-g.cy);if(d<=R){const k=1+(PURGE.avoid-1)*(1-d/R*.5);if(k>MILD[y*G.w+x])MILD[y*G.w+x]=k;}}
  }
}
function aiPathWrap(f){
  return function(us,...a){
    const ai=us&&us.length&&G.teams[us[0].team]&&G.teams[us[0].team].ai;
    if(!ai||(typeof isReclaim==='function'&&isReclaim()))return f(us,...a);   // 탈환전: 자경단을 피하지 않고 찾아간다
    const T=G.teams[us[0].team],g=typeof aiDangerGrid==='function'?aiDangerGrid(T,us):(milDangerBuild(),MILD),sv=MILD;
    MILD=g;MILD_ON=!!g;
    try{return f(us,...a);}finally{MILD_ON=false;MILD=sv;}
  };
}
orderMove=aiPathWrap(orderMove);orderMoveL=aiPathWrap(orderMoveL);
function aiHomeThreat(T){if(typeof isReclaim==='function'&&isReclaim())return false;const my=T.flag,r=12+G.w*.05;return foesNear(T,my.x,my.y,r).n>0;}
function aiPurgeStart(T,A,fighters){
  const rc=typeof isReclaim==='function'&&isReclaim();
  // 탈환전: 이미 다른 동맹이 가는 무리는 피하고, 가까운 무리부터 (병력이 충분할 때만)
  const my=T.flag,gs=milGroups().map(g=>({g,d:Math.hypot(g.cx-my.x,g.cy-my.y)+(rc&&g.purge?Object.keys(g.purge).length*30:0),n:milAlive(g).length})).filter(o=>rc||o.d<=PURGE.maxDist).sort((a,b)=>a.d-b.d);
  for(const o of gs){
    if(fighters.length<(rc?Math.max(5,Math.ceil(o.n*1.2)+4):Math.max(PURGE.minN,Math.ceil(o.n*PURGE.ratio)+2)))continue;
    const eligible=fighters.filter(u=>!u.task&&!u.queue.length&&!u.fetch&&!u.gar&&!u.lay&&!u.medTarget&&u.state!=='work');
    if(eligible.length<(rc?Math.max(5,Math.ceil(o.n*1.2)+4):Math.max(PURGE.minN,Math.ceil(o.n*PURGE.ratio)+2)))continue;
    const ids=eligible.map(u=>u.id);
    const gx=o.g.cx,gy=o.g.cy,dd=Math.hypot(my.x-gx,my.y-gy)||1,rr=Math.min(dd,o.g.R+17),rally=[clamp(Math.round(gx+(my.x-gx)/dd*rr),1,G.w-2),clamp(Math.round(gy+(my.y-gy)/dd*rr),1,G.h-2)];
    A.purge={g:o.g,ids,t:0,phase:'gather',rally};A.squad=[];   // 먼저 사정권 밖에 집결 → 한꺼번에 돌입
    o.g.purge=o.g.purge||{};o.g.purge[T.id]=true;
    if(T.id===0)return true;
    return true;
  }
  return false;
}
function aiPurgeEnd(T,A,why){
  const p=A.purge;A.purge=null;A.purgeCd=G.time+(typeof isReclaim==='function'&&isReclaim()?18:PURGE.cool);
  if(p&&p.g.purge){delete p.g.purge[T.id];if(!Object.keys(p.g.purge).length)p.g.purge=null;}
  const my=T.flag,back=(typeof nearestOwnTrench==='function'&&nearestOwnTrench(T,my.x,my.y,10))||[my.x,my.y];
  const us=(p?p.ids:[]).map(id=>G.uid.get(id)).filter(u=>u&&!u.dead&&u.team===T.id&&!u.lay);
  if(us.length)orderMove(us,Math.round(back[0]),Math.round(back[1]));   // 복귀
}
function aiPurgeStep(T,dt){
  const A=T.ai;if(!A||G.phase!=='play'||!T.flag||isDef())return false;
  A.pn=(A.pn||0)-dt;
  if(A.purge){
    if(aiHomeThreat(T)){aiPurgeEnd(T,A,'home');return false;}   // 본진이 위험하면 소탕 중단 → 통상 방어
    if(A.pn>0)return true;A.pn=1.4;
    const p=A.purge;p.t+=1.4;
    const sq=p.ids.map(id=>G.uid.get(id)).filter(u=>u&&!u.dead&&u.team===T.id);
    const M=milAlive(p.g);
    if(!M.length||sq.length<Math.max(2,p.ids.length*.25)||p.t>PURGE.timeout*(typeof isReclaim==='function'&&isReclaim()?2.5:1)){aiPurgeEnd(T,A);return false;}
    if(p.phase==='gather'){
      if(!p.sent){
        p.sent=true;orderMove(sq.filter(u=>!u.lay),p.rally[0],p.rally[1]);
        if(typeof isReclaim==='function'&&isReclaim()){
          const pr={frag:0,molotov:1,flash:2};
          const gren=sq.filter(u=>u.item&&pr[u.item]!==undefined&&!u.task&&!u.fetch).sort((a,b)=>pr[a.item]-pr[b.item])[0];
          if(gren&&Math.random()<.78){p.phase='throwApproach';p.thrower=gren.id;p.throwItem=gren.item;p.t=0;const dx=p.g.cx-p.rally[0],dy=p.g.cy-p.rally[1],d=Math.hypot(dx,dy)||1;orderMove([gren],Math.round(p.g.cx-dx/d*5.8),Math.round(p.g.cy-dy/d*5.8));}
          else if(sq.length>=12&&M.length>=7&&Math.random()<.28){const bait=sq.filter(u=>!u.item&&!u.task&&!u.fetch).sort((a,b)=>a.hp-b.hp)[0];if(bait){p.phase='bait';p.bait=bait.id;p.t=0;orderMove([bait],Math.floor(p.g.cx),Math.floor(p.g.cy));}}
        }
      }
      if(p.phase==='throwApproach'){
        const u=G.uid.get(p.thrower);if(!u||u.dead||!u.item||u.item!==p.throwItem||p.t>28){p.phase='throwReturn';p.t=0;if(u&&!u.dead)orderMove([u],p.rally[0],p.rally[1]);}
        aiShop(T);return true;
      }
      if(p.phase==='throwReturn'){
        const u=G.uid.get(p.thrower);if(!u||u.dead||Math.hypot(u.x-p.rally[0],u.y-p.rally[1])<6||p.t>24){p.phase='go';p.t=0;}else{aiShop(T);return true;}
      }
      if(p.phase==='bait'){
        const u=G.uid.get(p.bait);if(!u||u.dead||p.t>16){p.phase='go';p.t=0;}else{aiShop(T);return true;}
      }
      const near=sq.filter(u=>Math.hypot(u.x-p.rally[0],u.y-p.rally[1])<=7).length;
      if(p.phase==='gather'){if(near>=sq.length*.75||p.t>45){p.phase='go';p.t=0;}else{aiShop(T);return true;}}
    }
    // 가장 가까운 자경단원 쪽으로 밀고 들어간다. 사거리 안에서는 제자리 사격
    const work=sq.filter(u=>!u.lay&&u.state!=='med'&&u.state!=='medmove'&&u.state!=='medwait'&&u.state!=='medqueue');
    const go=[];
    for(const u of work){
      let bd=1e9,bm=null;for(const m of M){const d=Math.hypot(m.x-u.x,m.y-u.y);if(d<bd){bd=d;bm=m;}}
      if(bm&&(bd>6.5&&u.state!=='move'||bd>14&&u.state==='move'&&!u.path.length)){go.push([u,bm]);}
    }
    if(p.phase==='go'||go.length){
      // 한 번에 같은 목표로 묶어서 이동시킨다
      const first=M[0];
      const grouped=go.map(o=>o[0]);if(grouped.length)orderMove(grouped,Math.floor(first.x),Math.floor(first.y));
      p.phase='fight';
    }
    aiShop(T);
    return true;
  }
  // 시작 판단
  const rc=typeof isReclaim==='function'&&isReclaim();
  if((A.purgeCd||0)>G.time||G.time<(rc?30:75))return false;
  if(A.pchk===undefined)A.pchk=0;A.pchk-=dt;if(A.pchk>0)return false;A.pchk=rc?3:PURGE.every;
  if(!G.militia||!G.militia.length||aiHomeThreat(T)||(!rc&&Math.random()<.35))return false;
  const mine=G.units.filter(u=>u.team===T.id&&!u.dead&&u.state!=='crew'&&!u.gar&&!u.lay&&!['med','medwait','medmove','medqueue'].includes(u.state));
  return aiPurgeStart(T,A,mine);
}
// 파츠 'purge': 소탕 작전 중이면 true(기본 AI 본체는 건너뜀)
function aiPartPurge(T,dt){return !!(T.ai&&aiPurgeStep(T,dt));}


// ================= AI 고도화: 위협 지도 · 병과별 역할 · 수송 · 결과 학습 · 적 구성에 따른 구매 =================
const AIS={cell:4,decay:.965,roleEvery:4.5};
// ---- 1. 위협 지도: 본 적의 위치를 기억(시간이 지나면 흐려짐). 경로 비용·우회 방향·방어 배치에 쓴다 ----
function thrW(){return Math.ceil(G.w/AIS.cell);}
function aiThrGrid(A){const n=thrW()*Math.ceil(G.h/AIS.cell);if(!A.thr||A.thr.length!==n)A.thr=new Float32Array(n);return A.thr;}
function aiThrAt(A,x,y){const g=aiThrGrid(A),W=thrW();return g[((y/AIS.cell)|0)*W+((x/AIS.cell)|0)]||0;}
function aiThrUpdate(T,A,mine){
  const g=aiThrGrid(A),W=thrW();
  for(let i=0;i<g.length;i++)g[i]*=AIS.decay;
  const add=(x,y,w)=>{if(!inb(x|0,y|0))return;const i=((y/AIS.cell)|0)*W+((x/AIS.cell)|0);g[i]=Math.min(12,g[i]+w);};
  for(const e of G.units){
    if(e.dead||e.team===T.id||e.state==='crew'||e.lay||!(e.team>=0&&e.team<=4))continue;
    let seen=false;for(const o of mine){if(Math.hypot(o.x-e.x,o.y-e.y)<=10&&!hiddenUnit(e,o.x,o.y)){seen=true;break;}}
    if(seen)add(e.x,e.y,1);
  }
  for(const v of G.vehicles){
    if(v.dead||v.team===T.id)continue;
    for(const o of mine){if(Math.hypot(o.x-v.x,o.y-v.y)<=12){add(v.x,v.y,3);break;}}
  }
  for(const c of G.civs||[]){if(c.mil&&!c.dead&&c.tg&&c.tg.team===T.id)add(c.x,c.y,.7);}
}
function aiThrCentroid(A,cx,cy,r){
  const g=aiThrGrid(A),W=thrW();let s=0,sx=0,sy=0;
  for(let y=Math.max(0,((cy-r)/AIS.cell)|0);y<=Math.min(Math.ceil(G.h/AIS.cell)-1,((cy+r)/AIS.cell)|0);y++)for(let x=Math.max(0,((cx-r)/AIS.cell)|0);x<=Math.min(W-1,((cx+r)/AIS.cell)|0);x++){
    const v=g[y*W+x];if(v<.5)continue;s+=v;sx+=(x+.5)*AIS.cell*v;sy+=(y+.5)*AIS.cell*v;
  }
  return s?{s,x:sx/s,y:sy/s}:{s:0,x:cx,y:cy};
}
// 경로 비용 격자(자경단 구역 + 팀이 기억하는 위협). 같은 초 안에서는 재사용
function aiDangerGrid(T,us){
  const A=T.ai;if(A.dgT===G.time)return A.dg;A.dgT=G.time;
  if(typeof milDangerBuild==='function')milDangerBuild();
  const rush=A.tactic==='rush'&&us&&us.length&&(A.squad||[]).includes(us[0].id);
  const g=aiThrGrid(A),W=thrW();let any=false;
  if(!rush)for(let i=0;i<g.length;i++)if(g[i]>=1.5){any=true;break;}
  if(!any){A.dg=MILD||null;return A.dg;}
  const out=new Float32Array(G.N);if(MILD)out.set(MILD);
  for(let cy=0;cy<Math.ceil(G.h/AIS.cell);cy++)for(let cx=0;cx<W;cx++){
    const v=g[cy*W+cx];if(v<1.5)continue;const k=1+Math.min(2.2,v*.35);
    for(let y=cy*AIS.cell;y<Math.min(G.h,(cy+1)*AIS.cell);y++)for(let x=cx*AIS.cell;x<Math.min(G.w,(cx+1)*AIS.cell);x++){const i=y*G.w+x;if(k>out[i])out[i]=k;}
  }
  return A.dg=out;
}
function aiPickSide(T,my,tf,dxl,dyl,L){
  const A=T.ai,px=-dyl/L,py=dxl/L;let best=A.side||1,bs=1e9;
  for(const side of [-1,1]){
    let s=0;for(const f of [.2,.35,.5,.65,.8]){const o=side*L*.3*Math.sin(Math.PI*f);s+=aiThrAt(A,clamp(my.x+dxl*f+px*o,1,G.w-2),clamp(my.y+dyl*f+py*o,1,G.h-2));}
    s+=Math.random()*.3;if(s<bs){bs=s;best=side;}
  }
  return best;
}
// ---- 2. 병과별 역할 ----
function aiRoleRank(u){const k=u.gun||'rifle';return k==='assault'?0:k==='pistol'||k==='rifle'||k==='at'?1:k==='sling'?2:k==='lmg'?3:4;}
function aiRoles(T,A,mine){
  A.rt=(A.rt||0)-1;if(A.rt>0)return;A.rt=AIS.roleEvery;
  const my=T.flag,sq=new Set(A.squad||[]),taken=new Set();
  for(const u of mine)if(u.aiRole&&u.aiTo)taken.add(u.aiTo[1]*G.w+u.aiTo[0]);
  const tf=G.flags.find(f=>f.team!==T.id&&G.teams[f.team].alive)||my;
  const thr=aiThrCentroid(A,my.x,my.y,26),face=thr.s>0?thr:tf;
  let nS=0,nL=0;
  for(const u of mine){
    const k=u.gun;if(k!=='sniper'&&k!=='lmg'){if(u.aiRole&&u.aiRole!=='hunt'){u.aiRole=null;u.aiTo=null;}continue;}
    if(sq.has(u.id)||u.gar||u.garTarget||u.task||u.queue.length||u.fetch||u.lay||u.medTarget||u.state==='work')continue;if((u.snT||0)>G.time)continue;   // 저격수 전술(69_ai-sniper.js)이 조종 중
    if(u.aiRole&&u.aiTo){
      const d=Math.hypot(u.x-u.aiTo[0]-.5,u.y-u.aiTo[1]-.5);
      if(d<=3||u.state==='move')continue;
    }
    if(k==='sniper'){
      // 1순위: 빈 감시탑/저격진지 주둔, 2순위: 본진 근처 고지 · 참호
      let tw=null,td=1e9;
      for(const o of G.obSet){if(o.type!=='tower'||o.natural||o.team!==T.id||o.occ.length>=(OB.tower.slots||0))continue;const d=Math.hypot(o.x-my.x,o.y-my.y);if(d<24&&d<td){td=d;tw=o;}}
      if(tw){orderGarrison([u],tw);u.aiRole='snipe';u.aiTo=[tw.x,tw.y];nS++;continue;}
      let best=null,bs=-1e9;
      for(let t=0;t<50;t++){
        const a=Math.random()*6.283,r=3+Math.random()*13,x=Math.floor(my.x+Math.cos(a)*r+(face.x-my.x)/Math.max(8,Math.hypot(face.x-my.x,face.y-my.y))*4),y=Math.floor(my.y+Math.sin(a)*r+(face.y-my.y)/Math.max(8,Math.hypot(face.x-my.x,face.y-my.y))*4);
        if(!inb(x,y))continue;const i=y*G.w+x;if(G.obst[i]||G.tt[i]===2||G.trench[i]===255||taken.has(i))continue;
        const s=(G.hill?G.lv[i]*3:0)+(G.trench[i]===T.id+1?2.5:0)+(G.brush[i]?1.5:0)-Math.hypot(x-my.x,y-my.y)*.12-Math.hypot(x-face.x,y-face.y)*.03;
        if(s>bs){bs=s;best=[x,y];}
      }
      if(best){orderMove([u],best[0],best[1]);u.aiRole='snipe';u.aiTo=best;taken.add(best[1]*G.w+best[0]);nS++;}
    }else{
      // 경기관총: 적 쪽에 가장 가까운 아군 참호 칸
      let best=null,bd=1e9;
      for(const ti of T.trench){if(G.trench[ti]!==T.id+1||taken.has(ti)||G.obst[ti])continue;const x=ti%G.w,y=(ti/G.w)|0,d=Math.hypot(x-face.x,y-face.y);if(d<bd&&Math.hypot(x-my.x,y-my.y)<26){bd=d;best=[x,y];}}
      if(best){orderMove([u],best[0],best[1]);u.aiRole='lmg';u.aiTo=best;taken.add(best[1]*G.w+best[0]);nL++;}
    }
  }
}
// 위협이 본진 쪽으로 몰리면 놀고 있는 병사 일부를 그쪽 참호로 미리 배치
function aiThreatRally(T,A,free){
  A.tr=(A.tr||0)-1;if(A.tr>0)return;A.tr=10;
  if(A.purge||A.squad.length||free.length<3)return;
  const my=T.flag,R=14+G.w*.1,c=aiThrCentroid(A,my.x,my.y,R*1.6);
  if(c.s<4)return;
  const rally=nearestOwnTrench(T,my.x+(c.x-my.x)*.5,my.y+(c.y-my.y)*.5,10);if(!rally)return;
  const mv=free.filter(u=>!u.aiRole&&Math.hypot(u.x-rally[0],u.y-rally[1])>4).slice(0,Math.max(2,Math.floor(free.length*.3)));
  if(mv.length)orderMove(mv,rally[0],rally[1]);
}
// ---- 3. 수송: 원정 부대 일부를 트럭/헬기로 목표 앞까지 실어 나른다 ----
function aiTransport(T,A,mine){
  const C=A.cargo;
  if(C){
    const v=C.v;C.t+=1;
    const us=C.ids.map(id=>G.uid.get(id)).filter(u=>u&&!u.dead&&u.team===T.id);
    const back=()=>{for(const u of us)if(u.state!=='crew'){u.boardV=undefined;if(!A.squad.includes(u.id))A.squad.push(u.id);}A.cargo=null;};
    if(v.dead||!us.length){A.cargo=null;return;}
    if(C.phase==='pick'){
      const pax=vehPax(v).length,pend=seatsPending(v);
      if(pax>0&&(pend===0||C.t>25)||C.t>40){
        if(!pax){back();return;}
        for(const u of us)if(u.state!=='crew'){u.boardV=undefined;u.path=[];if(!A.squad.includes(u.id))A.squad.push(u.id);}   // 못 탄 병사는 걸어서 합류
        C.ids=us.filter(u=>u.state==='crew').map(u=>u.id);
        orderVehicles([v],C.drop[0],C.drop[1]);C.phase='ride';C.t=0;
      }
    }else{
      const stopped=v.state==='idle'&&!v.dest&&!(v.alt>.02);
      if(stopped&&Math.hypot(v.x-C.drop[0],v.y-C.drop[1])<8||C.t>70&&stopped){
        if(vehPax(v).length)unloadVehicle(v);
        for(const u of us)if(u.state!=='crew'&&!A.squad.includes(u.id))A.squad.push(u.id);
        A.f=Math.max(A.f||0,C.f);A.cargo=null;
      }else if(C.t>110){if(stopped&&vehPax(v).length)unloadVehicle(v);back();}
    }
    return;
  }
  if(A.squad.length<4||A.purge||(A.mode!=='gather'&&A.mode!=='macro')||(A.f||0)>.3)return;
  if((A.cargoCd||0)>G.time)return;
  const v=G.vehicles.find(q=>q.team===T.id&&!q.dead&&vehSeats(q)>0&&q.state==='idle'&&!q.dest&&!(q.alt>.02)&&!vehPax(q).length);
  if(!v)return;
  const tf=G.flags.find(f=>f.team!==T.id&&G.teams[f.team].alive);if(!tf)return;
  const my=T.flag,L=Math.hypot(tf.x-my.x,tf.y-my.y);if(L<32)return;
  // 하차 지점: 적 본진 앞 62% 지점 근처에서 위협이 약한 곳
  let drop=null,bs=1e9;
  for(let t=0;t<14;t++){
    const f=.5+Math.random()*.2,x=Math.round(my.x+(tf.x-my.x)*f+(Math.random()-.5)*8),y=Math.round(my.y+(tf.y-my.y)*f+(Math.random()-.5)*8);
    if(!inb(x,y)||!vehiclePass(x+.5,y+.5,v))continue;const s=aiThrAt(A,x,y)*3-f*4;if(s<bs){bs=s;drop=[x,y,f];}
  }
  if(!drop)return;
  const sq=A.squad.map(id=>G.uid.get(id)).filter(u=>u&&!u.dead&&u.state!=='crew');
  const seats=vehSeats(v),ids=sq.sort((a,b)=>Math.hypot(a.x-v.x,a.y-v.y)-Math.hypot(b.x-v.x,b.y-v.y)).slice(0,seats);
  if(ids.length<3||Math.hypot(ids[0].x-v.x,ids[0].y-v.y)>22){A.cargoCd=G.time+20;return;}
  if(!tryBoard(ids,v)){A.cargoCd=G.time+20;return;}
  A.squad=A.squad.filter(id=>!ids.some(u=>u.id===id));
  A.cargo={v,ids:ids.map(u=>u.id),phase:'pick',t:0,drop:[drop[0],drop[1]],f:Math.max(.35,drop[2]-.05)};
  A.cargoCd=G.time+45;
}
// ---- 4. 결과 학습: 원정 전술별 성과로 선택 확률 보정 ----
function aiLearn(T,A){
  if(A.purge){A.rec=null;return;}
  if(A.squad.length&&!A.rec){A.rec={tac:A.tactic||'frontal',t0:G.time,k0:T.kills||0,l0:T.lost||0,n0:A.squad.length};return;}
  if(!A.squad.length&&A.rec&&!A.cargo){
    const r=A.rec;A.rec=null;
    if(G.time-r.t0<10||A.mode==='defend')return;
    const kills=(T.kills||0)-r.k0,loss=(T.lost||0)-r.l0,ratio=(kills+1)/(loss+1);
    A.tw=A.tw||{};const cur=A.tw[r.tac]||1;
    A.tw[r.tac]=Math.max(.35,Math.min(2.5,ratio>=1.3?cur*1.25:ratio<.8?cur*.7:cur));
    A.log=(A.log||[]);A.log.push({tac:r.tac,kills,loss,t:G.time|0});if(A.log.length>12)A.log.shift();
  }
}
// ---- 5. 적 구성 분석 → 구매·건설 가중치 ----
function aiProfile(T,A){
  if(A.prof&&G.time-A.prof.t<5)return A.prof;
  let n=0,ent=0,snip=0,lmg=0,hp=0,mh=0;
  for(const e of G.units){
    if(e.dead||e.team===T.id||e.state==='crew'||!(e.team>=0&&e.team<=4))continue;
    n++;if(e.gar||sameTeamTrench(e))ent++;if(e.gun==='sniper')snip++;if(e.gun==='lmg')lmg++;
  }
  let veh=0,air=0;for(const v of G.vehicles){if(v.dead||v.team===T.id)continue;if(VEH[v.type].air)air++;else if(v.type==='tank')veh++;}
  return A.prof={t:G.time,n,ent:n?ent/n:0,snip,lmg,veh,air};
}
function aiTuneW(T,w){
  const p=aiProfile(T,T.ai);
  if(p.n>=4&&p.ent>.35){w.sniper=(w.sniper||0)+3;w.assault=(w.assault||0)+1;}     // 참호 속 적에겐 정밀·저격
  if(p.n>=4&&p.ent<.15){w.lmg=(w.lmg||0)+3;w.assault=(w.assault||0)+2;}           // 노출된 적에겐 제압 화력
  if(p.snip>=2||p.lmg>=3){w.pistol=Math.max(0,(w.pistol||0)-1);}
  return w;
}
function aiTuneExp(T,w){
  const p=aiProfile(T,T.ai);
  if(p.n>=4&&p.ent>.35){w.frag=(w.frag||0)+4;w.molotov=(w.molotov||0)+2;}
  if(p.snip>=2||p.lmg>=3)w.smoke=(w.smoke||0)+3;
  if(p.n>=4&&p.ent<.15)w.flash=(w.flash||0)+1;
  return w;
}
function aiTuneTypes(T,types){
  const A=T.ai,p=aiProfile(T,A),out=[];
  if(p.air>0)out.push('mortar','mortar','mortar');                  // 적 헬기 → 감시포(대공 단계)
  if(p.n>=4&&p.ent>.4)out.push('mortar','mortar');                  // 참호전 → 포
  if(p.veh>0)out.push('mg','mg');
  if(!G.vehicles.some(v=>v.team===T.id&&!v.dead&&vehSeats(v)>0)&&T.res.money>=160)out.push('truck','truck');
  if(T.res.money>=520&&!G.vehicles.some(v=>v.team===T.id&&!v.dead&&v.type==='heli'))out.push('heli');
  return out;
}
// ---- 통합 ----
// 파츠 'smart': 위협 지도 · 병과별 역할 · 수송 · 결과 학습
function aiPartSmart(T,dt){
  const A=T.ai;if(!A||G.phase!=='play'||!T.flag)return;
  A.smT=(A.smT||0)-dt;if(A.smT>0)return;A.smT=1;
  if(!A.squad)A.squad=[];
  const mine=G.units.filter(u=>u.team===T.id&&!u.dead&&u.state!=='crew');if(!mine.length)return;
  try{
    aiThrUpdate(T,A,mine);aiLearn(T,A);
    if(!A.purge){
      aiRoles(T,A,mine);
      aiTransport(T,A,mine);
      aiThreatRally(T,A,mine.filter(u=>u.state==='idle'&&!u.gar&&!u.lay&&!u.task&&!u.queue.length&&!(A.squad||[]).includes(u.id)));
    }
  }catch(e){console.error('[AI-smart]',e);}
}
orderVehicles=aiPathWrap(orderVehicles);

/* ---- 70_ai-parts.js ---- */
// ================= AI 파츠 시스템 — AI 의 모든 행동을 이 파일 하나에서 조립한다 =================
// AI 는 '파츠' 여러 개를 매 틱 순서대로 실행하는 구조다. 파츠를 켜고 끄거나 새로 붙이는 것은 이 파일만 고치면 된다.
//
//  새 파츠 추가(3단계)
//   1) 어디든(보통 새 src/7x_*.js) 파츠 함수를 만든다:  function aiPartMine(T,dt){ ... }      // T: 팀, dt: 경과 초
//   2) 이 파일 아래 '파츠 카탈로그'에서 등록:             aiPart('myPart',{name:'이름',desc:'설명',run:aiPartMine,every:2});
//   3) 같은 파일 'AILOAD' 의 원하는 모드 배열에 id 를 추가(성향별로만 쓰려면 AIPERSONA 에).
//  끄기: AIOFF.add('sniper')  (콘솔에서도 가능) · 한 팀만 다르게: T.ai.parts=['core','economy']  · 현황: aiPartsInfo()
//
//  등록 옵션: run(T,dt) 필수 · every(초, 생략하면 매 틱 — 내부에서 자체 타이머를 쓰는 기존 파츠는 생략) ·
//             gate:true 이면 run 이 true 를 돌려줄 때 뒤쪽의 blockable 파츠를 이번 틱에 건너뛰게 한다 · blockable:true 면 앞의 gate 에 막힌다.
const AIPARTS={};
function aiPart(id,def){AIPARTS[id]=Object.assign({id,name:id,desc:'',every:0,gate:false,blockable:false},def);}
const AIOFF=new Set();

// ---------- 파츠 카탈로그 ----------
aiPart('purge',   {name:'자경단 소탕 개시',desc:'자경단을 소탕하는 작전 중이면 기본 본체를 멈춘다(통솔 병력 전체 동원 → 복귀).',run:aiPartPurge,gate:true});
aiPart('core',    {name:'기본 본체',desc:'구매 · 본진 방어 · 원정 · 기지 확장 · 건설 · 강화 · 채굴/수입 등 기존 AI 의 핵심.',run:aiCoreTick,blockable:true});
aiPart('smart',   {name:'고도화',desc:'위협 지도 · 저격수/기관총 역할 배치 · 수송(트럭/헬기) · 결과 학습.',run:aiPartSmart});
aiPart('economy', {name:'경제',desc:'채굴조 상시 운영 · 잉여 자원 환전 · 달러로 대량 증원.',run:aiPartEconomy});
aiPart('sniper',  {name:'저격수 운용',desc:'덤불 매복 · 사거리 끝 사격 · 쏘고 이동 · 접근 시 후퇴.',run:aiPartSniper});
aiPart('rcEconomy',{name:'탈환전 경제',desc:'탈환전용: 구매·시설·채굴·수입·강화만 하고 확장·원정은 하지 않는다.',run:aiPartRcEconomy});
aiPart('surface', {name:'지상 복귀',desc:'지하 작업이 끝난 병사를 지상으로 올려보낸다.',run:aiPartSurface});
aiPart('rcPurge', {name:'소탕 작전',desc:'탈환전용: 병력을 집결시켜 자경단 무리를 한꺼번에 돌입해 소탕한다.',run:aiPartRcPurge});

// ---------- 모드별 기본 구성(위에서 아래로 실행) ----------
const AILOAD={
  normal:['purge','core','smart','economy','sniper'],
  reclaim:['rcEconomy','surface','rcPurge','economy','sniper'],
  defense:[]                                   // 수비전: AI 는 웨이브 스크립트가 움직이므로 파츠 없음
};
// ---------- 성향별 추가 파츠(없으면 빈 배열) ----------
const AIPERSONA={aggressive:[],defensive:[],tricky:[],balanced:[]};

function aiPartIds(T){
  const A=T.ai;if(A&&A.parts)return A.parts;
  const mode=(G.cfg&&G.cfg.mode)||'normal';
  return (AILOAD[mode]||AILOAD.normal).concat(AIPERSONA[(A&&A.persona)||'balanced']||[],(A&&A.extraParts)||[]);
}
function aiTick(T,dt){
  if(!T.ai)return;
  const A=T.ai,tm=A.pt||(A.pt={});let blocked=false;
  for(const id of aiPartIds(T)){
    const p=AIPARTS[id];if(!p||AIOFF.has(id))continue;
    if(p.blockable&&blocked)continue;
    if(p.every){tm[id]=(tm[id]||0)-dt;if(tm[id]>0)continue;tm[id]=p.every*(.9+Math.random()*.2);}
    let r;try{r=p.run(T,p.every?Math.max(dt,p.every):dt);}catch(e){console.error('[AI파츠:'+id+']',e);}
    if(p.gate&&r)blocked=true;
  }
}
function aiPartsInfo(){return Object.values(AIPARTS).map(p=>({id:p.id,이름:p.name,설명:p.desc,모드:Object.keys(AILOAD).filter(m=>AILOAD[m].includes(p.id)).join('/'),꺼짐:AIOFF.has(p.id)}));}
