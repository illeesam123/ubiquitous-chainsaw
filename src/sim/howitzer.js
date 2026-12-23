// ================================================================
// 시뮬: 견인곡사포 — 전차보다 싸고 사거리가 길지만 근거리는 공격하지 못하는 광역 포격 차량
// ================================================================
// 조종수 2명 필수(제작에 2명 소모, 승무원으로 함께 움직임) · 추가 탑승 불가.
// 최소 사거리(minRange) 안의 적은 쏠 수 없고, 사거리 안에서 적이 가장 밀집한 곳을 골라 넓은 폭발탄을 쏜다.
const HOW={n:'견인곡사포',hp:420,speed:SPEED*.5,range:26,minRange:8,interval:6,damage:32,ammo:6,blast:2.5,trenchDmg:70,armor:.15,crew:2,seats:0,cluster:2.6};
OB.howitzer={n:HOW.n,size:1,build:40,cost:{money:100,metal:40,bullets:50},desc:'조종수 2명 소모, 추가 탑승 불가. 전차(사거리 12)보다 싸고 사거리 26으로 멀리 쏘지만, 8칸 안의 적은 공격하지 못합니다. 적이 밀집한 곳에 반경 2.5칸 광역탄을 6초마다 발사(탄당 총알 6). 이동은 느립니다.'};
VEH.howitzer={hp:HOW.hp,speed:HOW.speed,range:HOW.range,minRange:HOW.minRange,interval:HOW.interval,damage:HOW.damage,ammo:HOW.ammo,blast:HOW.blast,trenchDmg:HOW.trenchDmg,armor:HOW.armor,crew:HOW.crew,seats:0,cargo:0,paxRange:0};
OBDESC.howitzer=OB.howitzer.desc;
VBOOM.howitzer={r:2.4,u:80,v:100,tr:70,ob:55,cr:1};
BUILDS.splice(BUILDS.indexOf('tank')+1,0,'howitzer');
VUNL.howitzer=1;
{const _fi=facilityIcon;facilityIcon=function(type){
  if(type!=='howitzer')return _fi(type);
  return `<svg viewBox="0 0 96 50" role="img" aria-label="견인곡사포"><rect x="1" y="1" width="94" height="48" rx="3" fill="#171a12"/><path d="M6 36h30l4-14h18l4 14h22v6H6z" fill="#6a6f56" stroke="#2c2f22" stroke-width="2"/><path d="M40 22l30-14 4 6-26 16z" fill="#4d5240" stroke="#1d1f17" stroke-width="2"/><path d="M70 8l20-7v4l-17 7z" fill="#34382c" stroke="#15160f" stroke-width="1.5"/><circle cx="22" cy="40" r="6" fill="#222" stroke="#0e0e0a" stroke-width="1.5"/><circle cx="52" cy="40" r="7" fill="#222" stroke="#0e0e0a" stroke-width="1.5"/><path d="M6 36l-4 8M10 36l-1 9" stroke="#2c2f22" stroke-width="2"/></svg>`;};}

// ---- 사격: 사거리 안(최소 사거리 밖)에서 가장 밀집한 표적 ----
function howTarget(v){
  const d=VEH.howitzer,sight=Math.max(.3,weatherSight()),mx=d.range*sight,bd=mx*mx,mn2=d.minRange*d.minRange,cl2=HOW.cluster*HOW.cluster;
  const en=[];
  for(const u of G.units){if(u.dead||u.state==='crew'||isAllyT(u.team,v.team)||u.lay||inRoof(u)||hiddenUnit(u))continue;en.push(u);}
  for(const e of G.vehicles){if(e.dead||isAllyT(e.team,v.team)||e.alt>.02)continue;en.push(e);}
  let best=null,bs=-1,bq=1e9;
  for(const t of en){
    const dx=t.x-v.x,dy=t.y-v.y,raw=dx*dx+dy*dy;if(raw<mn2)continue;
    const q=shotQ(v,t,raw,bd);if(q>=bd)continue;
    let sc=0;for(const o of en){const ox=o.x-t.x,oy=o.y-t.y;if(ox*ox+oy*oy<=cl2)sc+=VEH[o.type]?3:1;}
    if(sc>bs||(sc===bs&&q<bq)){bs=sc;bq=q;best=t;}
  }
  return best;
}
{const _sv=stepVehicles;stepVehicles=function(dt){
  _sv(dt);
  for(const v of G.vehicles){
    if(v.dead||v.type!=='howitzer')continue;
    const d=VEH.howitzer;
    if((v.crew||[]).filter(id=>{const u=G.uid.get(id);return u&&!u.dead;}).length<1&&v.crew.length)continue;
    if(v.aimT>0)v.aimT-=dt;
    if(v.tgtFace!==undefined&&v.state!=='move'){const da=Math.atan2(Math.sin(v.tgtFace-v.face),Math.cos(v.tgtFace-v.face));v.face+=da*Math.min(1,dt*3);}
    if(v.cd>0||v.state==='move')continue;
    const t=howTarget(v),T=G.teams[v.team];
    if(!t||!T||T.res.bullets<d.ammo){v.tgtFace=undefined;v.cd=.4;continue;}
    const ang=Math.atan2(t.y-v.y,t.x-v.x);v.tgtFace=ang;
    if(Math.abs(Math.atan2(Math.sin(ang-v.face),Math.cos(ang-v.face)))>.2){v.cd=.1;continue;}   // 포신을 돌려 맞춘 뒤 발사
    T.res.bullets-=d.ammo;
    const dist=Math.hypot(t.x-v.x,t.y-v.y),scatter=(1-weatherAccuracy())*2.2+dist*.045;
    const tx=t.x+(Math.random()-.5)*scatter,ty=t.y+(Math.random()-.5)*scatter;
    v.aim=ang;v.aimT=2.5;v.muz=.16;sfx('cannon',v.x,v.y);
    fxPush({k:'smoke',x:v.x+Math.cos(ang)*.9,y:v.y+Math.sin(ang)*.9,t:0,d:1.1});
    G.shells.push({team:v.team,x:v.x,y:v.y,tx,ty,t:0,d:.7+dist*.045,def:{shell:d.damage,trenchDmg:d.trenchDmg,blast:d.blast,vehicle:true}});
    v.cd=d.interval*(.92+Math.random()*.16);
  }
};}
