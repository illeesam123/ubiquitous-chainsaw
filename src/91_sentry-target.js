// ================= 병사의 감시포 자동 공격 =================
// 사거리 안에 적 병사·차량이 없으면, 보이는 적 감시포(박격포 진지·소이포·SAM 터렛)를 자동으로 사격한다.
// 적 병사가 있으면 기존대로 병사가 우선. 구조물은 엄폐 없이 명중률만 적용되고, 피해는 구조물 체력에서 깎인다.
const SENTRY_DMG=.85;
function sentryList(){
  const sec=Math.floor(G.time*2);
  if(G._sentryAt===sec&&G._sentry)return G._sentry;
  const L=[];for(const o of G.obSet)if(o.type==='mortar'&&!o.natural&&o.team>=0)L.push(o);
  G._sentry=L;G._sentryAt=sec;return L;
}
function fireAtSentry(u,gun,origin){
  if(!G.obSet||u.lay||G.teams[u.team].res.bullets<gun.cost)return false;
  const list=sentryList();if(!list.length)return false;
  const rg=gun.range*weatherSight();let best=null,bd=rg*rg;
  for(const o of list){
    if(isAllyT(o.team,u.team)||!G.obSet.has(o))continue;
    const dx=o.x+o.size/2-u.x,dy=o.y+o.size/2-u.y,d=dx*dx+dy*dy;
    if(d>=bd)continue;
    if(!losOk(u,{x:o.x+o.size/2,y:o.y+o.size/2}))continue;
    bd=d;best=o;
  }
  if(!best)return false;
  const tx=best.x+best.size/2,ty=best.y+best.size/2,dist=Math.sqrt(bd);
  G.teams[u.team].res.bullets-=gun.cost;
  u.face=Math.atan2(ty-u.y,tx-u.x);u.muz=.08;u.reveal=3;
  fxPush({k:'trace',x1:origin.x,y1:origin.y,x2:tx,y2:ty,t:0,d:.08});
  sfx(gun.int<.35?'mg':'rifle',origin.x,origin.y);
  let acc=gun.acc*(1-.35*dist/gun.range)*Math.pow(weatherAccuracy(),gun.wx===undefined?1:gun.wx);if(u.state==='move')acc*=.7;
  if(Math.random()<=acc){damageOb(best,gun.dmg*(.85+Math.random()*.3)*SENTRY_DMG);fxPush({k:'spark',x:tx,y:ty,t:0,d:.18});}
  return true;
}
{const _fireS=fire;fire=function(u,g,o){
  if(_fireS(u,g,o))return true;
  if(u.stun>0||(g.mag&&o===u&&u.rl>0))return false;   // 기절·재장전 중에는 쏘지 못한다
  const ok=fireAtSentry(u,g,o);
  if(ok&&g.mag&&o===u){u.mag--;if(u.mag<=0){u.rl=g.reload;u.mag=g.mag;}}   // 탄창 소모는 일반 사격과 동일
  return ok;
};}
