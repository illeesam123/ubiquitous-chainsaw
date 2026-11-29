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
