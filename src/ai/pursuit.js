// ================================================================
// AI 추격전: 적 병력이 충분히 적다고 판단되면, 그 무리를 전부 제거할 때까지 포위·추격한다.
//  · 대상: 지상에 드러난 적 보병 무리(차량이 섞였거나 건물 안·지하에 있는 적은 제외). 아군이 무리 수 × ratio 이상일 때만 시작.
//  · 몰이: 무리 둘레 16방향을 평가해 '함정 방향'을 정한다 — 느려지는 지형(덤불·물·참호), 막힌 지형, 적 건물이 멀어 지원이 없는 사각,
//    그리고 우리 쪽에서 밀어붙이는 방향일수록 점수가 높다. 정면조는 반대편에서 밀어붙이고, 좌·우 측면조와 그물조가 나머지 길목을 막는다.
//  · 끝: 무리가 전멸하거나, 본진이 위협받거나, 추격대가 너무 줄거나, 적이 불어나거나, 시간이 너무 길어지면 해제한다.
// ================================================================
const PUR={every:2,maxFoe:6,ratio:2.2,minMine:4,link:7,ring:7,reorder:3.6,timeout:160,lost:16,push:.42};
function purSeen(e,mine){for(const o of mine)if(Math.hypot(o.x-e.x,o.y-e.y)<=10&&!hiddenUnit(e,o.x,o.y))return true;return false;}
function purFoes(T,mine){
  const L=[];
  for(const e of G.units){
    if(e.dead||e.state==='crew'||e.lay||e.gar||inRoof(e)||isAllyT(e.team,T.id)||!(e.team>=0))continue;
    if(purSeen(e,mine))L.push(e);
  }
  return L;
}
function purClusters(L){
  const seen=new Set(),out=[];
  for(const a of L){
    if(seen.has(a))continue;seen.add(a);const c=[a],q=[a];
    while(q.length){const p=q.pop();for(const b of L)if(!seen.has(b)&&Math.hypot(b.x-p.x,b.y-p.y)<=PUR.link){seen.add(b);c.push(b);q.push(b);}}
    out.push(c);
  }
  return out;
}
function purMen(T){
  const A=T.ai,bad=new Set(A.purge?A.purge.ids:[]);
  return G.units.filter(u=>u.team===T.id&&!u.dead&&!u.gar&&!u.lay&&!u.garTarget&&u.state!=='crew'&&!['med','medwait','medmove','medqueue','fuse'].includes(u.state)&&!(u.task&&u.state==='work')&&!bad.has(u.id)&&u.aiRole!=='snipe'&&u.aiRole!=='lmg'&&u.gun!=='sniper'&&u.gun!=='lmg');
}
function purEnd(T,A,why){
  for(const u of G.units)if(u.team===T.id&&u.aiRole==='hunt'){u.aiRole=null;u.hOrd=0;}
  A.purWhy=why;A.pur=null;A.purCool=G.time+(why==='done'?6:14);
}
function purNearestFoeBuilding(T){
  const L=[];for(const o of G.obSet){if(o.natural||o.team<0||isAllyT(o.team,T.id)||o.team===T.id)continue;const d=OB[o.type];if(d&&(d.building||o.type==='mg'||o.type==='bunker'||o.type==='tower'))L.push(o);}
  for(const t of G.teams)if(t&&!t.dead&&t.flag&&t.id!==T.id&&!isAllyT(t.id,T.id))L.push({x:t.flag.x,y:t.flag.y});
  return L;
}
// 함정 방향: 무리가 몰려 도망칠수록 속도가 죽거나 막혀 있고, 지원이 없는 쪽
function purTrapDir(T,c,mine,bld){
  let mx=0,my=0;for(const u of mine){mx+=u.x;my+=u.y;}mx/=mine.length;my/=mine.length;
  const ax=c.x-mx,ay=c.y-my,al=Math.hypot(ax,ay)||1,bsp=BIOME[G.biome].speed||1;
  let best=null,bs=-1e9;
  for(let k=0;k<16;k++){
    const a=k/16*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a);let sc=0,steps=0,blocked=0;
    for(let r=3;r<=11;r+=2){
      const x=c.x+dx*r,y=c.y+dy*r,tx=Math.floor(x),ty=Math.floor(y);steps++;
      if(!inb(tx,ty)||!passable(tx,ty)){sc+=1.4;blocked++;continue;}
      sc+=Math.max(0,1-terrainSpeed(x,y)/bsp)*1.6;
    }
    sc/=steps;
    const px=c.x+dx*9,py=c.y+dy*9;let md=40;for(const o of bld)md=Math.min(md,Math.hypot(o.x-px,o.y-py));
    sc+=.5*Math.min(1,md/16);                       // 적 건물과 멀수록 사각
    sc+=(dx*ax+dy*ay)/al*.9;                        // 우리가 밀어붙이는 방향
    if(blocked>=steps)sc-=.8;                       // 완전히 막힌 쪽은 병력이 갈 길이 없음
    if(sc>bs){bs=sc;best={a,dx,dy,sc};}
  }
  return best;
}
function purSnap(x,y){
  x=clamp(Math.round(x),1,G.w-2);y=clamp(Math.round(y),1,G.h-2);
  for(let r=0;r<=4;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const tx=x+dx,ty=y+dy;if(inb(tx,ty)&&passable(tx,ty)&&G.tt[ty*G.w+tx]!==2&&G.trench[ty*G.w+tx]!==255)return [tx,ty];
  }
  return null;
}
function aiPartPursuit(T){
  const A=T.ai;if(!A||T.dead||G.phase!=='play'||!T.flag||(typeof isDef==='function'&&isDef()))return;
  if(A.purge||(A.purCool||0)>G.time)return;
  if(A.mode==='defend'){if(A.pur)purEnd(T,A,'home');return;}
  const men=purMen(T),pool=new Set(men.map(u=>u.id));
  let foes=null;
  // ── 시작 판단 ──
  if(!A.pur){
    if(men.length<PUR.minMine)return;
    foes=purFoes(T,men);if(!foes.length)return;
    const cl=purClusters(foes).filter(c=>c.length<=PUR.maxFoe&&men.length>=Math.max(PUR.minMine,Math.ceil(c.length*PUR.ratio)));
    if(!cl.length)return;
    // 아군 중심에서 가장 가깝고 작은 무리
    let mx=0,my=0;for(const u of men){mx+=u.x;my+=u.y;}mx/=men.length;my/=men.length;
    let best=null,bd=1e9;
    for(const c of cl){
      if(G.vehicles.some(v=>!v.dead&&!isAllyT(v.team,T.id)&&v.team>=0&&VEH[v.type]&&!VEH[v.type].air&&c.some(e=>Math.hypot(e.x-v.x,e.y-v.y)<9)))continue;
      let cx=0,cy=0;for(const e of c){cx+=e.x;cy+=e.y;}cx/=c.length;cy/=c.length;
      const d=Math.hypot(cx-mx,cy-my)+c.length*3;if(d<bd){bd=d;best=c;}
    }
    if(!best)return;
    A.pur={ids:best.map(e=>e.id),t0:G.time,seen:G.time,n0:Math.min(men.length,Math.max(PUR.minMine,Math.ceil(best.length*3.2))),men:[],c:null,pc:null,plan:null,po:0};
    if(typeof aiCallNote==='function'&&G.time-(T.purNote||-99)>40){T.purNote=G.time;aiCallNote(T,'적이 잔존 병력을 포위해 추격합니다!');}
  }
  const P=A.pur;
  // ── 추적 대상 갱신 ──
  if(!foes)foes=purFoes(T,men);
  const tracked=new Set(P.ids);
  let alive=G.units.filter(e=>tracked.has(e.id)&&!e.dead&&e.state!=='crew');
  if(alive.length){
    // 근처에서 합류한 적도 같은 무리로 본다
    let cx=0,cy=0;for(const e of alive){cx+=e.x;cy+=e.y;}cx/=alive.length;cy/=alive.length;
    for(const e of foes)if(!tracked.has(e.id)&&Math.hypot(e.x-cx,e.y-cy)<=9){tracked.add(e.id);alive.push(e);}
    P.ids=[...tracked];
  }
  if(!alive.length){purEnd(T,A,'done');return;}
  const vis=alive.filter(e=>foes.includes(e));
  if(vis.length){P.seen=G.time;let cx=0,cy=0;for(const e of vis){cx+=e.x;cy+=e.y;}P.c={x:cx/vis.length,y:cy/vis.length,n:vis.length};}
  else if(G.time-P.seen>PUR.lost){purEnd(T,A,'lost');return;}
  if(!P.c){purEnd(T,A,'lost');return;}
  // ── 중단 조건 ──
  P.men=P.men.filter(id=>pool.has(id)||(G.uid.get(id)&&G.uid.get(id).aiRole==='hunt'&&!G.uid.get(id).dead));
  // 추격대 편성(부족하면 놀고 있는 병사·원정대에서 보충)
  const cur=P.men.map(id=>G.uid.get(id)).filter(u=>u&&!u.dead&&u.team===T.id);
  const want=Math.min(men.length+cur.length,Math.max(P.n0,Math.ceil(P.c.n*3.2)));
  if(cur.length<want){
    const have=new Set(cur.map(u=>u.id));
    const add=men.filter(u=>!have.has(u.id)&&u.aiRole!=='hunt').sort((a,b)=>Math.hypot(a.x-P.c.x,a.y-P.c.y)-Math.hypot(b.x-P.c.x,b.y-P.c.y)).slice(0,want-cur.length);
    for(const u of add){u.aiRole='hunt';u.hOrd=0;cur.push(u);if(A.squad)A.squad=A.squad.filter(i=>i!==u.id);}
    P.men=cur.map(u=>u.id);
  }
  if(cur.length<Math.max(2,P.n0*.4)||P.c.n>cur.length*.8||G.time-P.t0>PUR.timeout){purEnd(T,A,'quit');return;}
  // ── 몰이 계획 ──
  const c=P.c;
  if(!P.plan||G.time-P.po>PUR.reorder*1.6||(P.pc&&Math.hypot(P.pc.x-c.x,P.pc.y-c.y)>4)){
    const dir=purTrapDir(T,c,cur,purNearestFoeBuilding(T));
    P.plan=dir;P.po=G.time;P.pc={x:c.x,y:c.y};
  }
  const d=P.plan,perp=[-d.dy,d.dx];
  const R=PUR.ring;
  const spots={
    left:purSnap(c.x+perp[0]*R+d.dx*2,c.y+perp[1]*R+d.dy*2),
    right:purSnap(c.x-perp[0]*R+d.dx*2,c.y-perp[1]*R+d.dy*2),
    net:purSnap(c.x+d.dx*(R+3),c.y+d.dy*(R+3))
  };
  // 역할 배정: 가까운 병력이 정면(몰이), 나머지는 좌·우·그물 순환
  const sorted=cur.slice().sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y));
  const nPush=Math.max(2,Math.round(sorted.length*PUR.push));
  const grp={push:sorted.slice(0,nPush),left:[],right:[],net:[]},ord=['net','left','right'];
  sorted.slice(nPush).forEach((u,i)=>grp[ord[i%3]].push(u));
  for(const k of ['left','right','net'])if(!spots[k]){grp.push.push(...grp[k]);grp[k]=[];}
  for(const u of grp.push){
    // 정면조: 가장 가까운 적을 직접 쫓는다
    if(u.state==='move'&&G.time-(u.hOrd||0)<PUR.reorder)continue;
    let tg=null,bd=1e9;for(const e of alive){const dd=Math.hypot(e.x-u.x,e.y-u.y);if(dd<bd){bd=dd;tg=e;}}
    if(!tg)continue;u.hOrd=G.time;
    if(bd>1.8)orderMove([u],Math.round(tg.x),Math.round(tg.y));
  }
  for(const k of ['left','right','net']){
    const g=grp[k].filter(u=>!(u.state==='move'&&G.time-(u.hOrd||0)<PUR.reorder*2));
    if(!g.length||!spots[k])continue;
    // 이미 자리를 잡았으면 가만히 있는다(사격)
    const mv=g.filter(u=>Math.hypot(u.x-spots[k][0],u.y-spots[k][1])>3);
    if(mv.length){for(const u of mv)u.hOrd=G.time;orderMove(mv,spots[k][0],spots[k][1]);}
  }
  A.mode='pursuit';
}
aiPart('pursuit',{name:'잔당 추격',desc:'적 병력이 충분히 적으면 무리를 전부 제거할 때까지 쫓는다 — 느린 지형·사각·막힌 쪽으로 몰고 측면·그물조로 포위한다.',run:aiPartPursuit,every:PUR.every});
{const _ids3=aiPartIds;aiPartIds=function(T){const r=_ids3.apply(this,arguments);return (r.length&&!r.includes('pursuit'))?r.concat('pursuit'):r;};}
