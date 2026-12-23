// ================================================================
// 시뮬: artil — 견인식 장거리 지원 차량
// ================================================================
// 전차보다 싸고 사거리가 길다. 조종수 2명이 필요하고(제작한 병사 2명이 그대로 승무원), 다른 병사를 태울 수 없다.
// 가까운 적(최소 사거리 안)은 공격하지 못하는 대신 먼 곳에 넓은 범위 피해를 준다. 적이 가장 많이 모인 곳을 고른다.
OB.artil={n:'아틸',size:1,build:40,cost:{money:100,metal:40,bullets:50},desc:'승무원 2명 필요, 수송 불가. 전차보다 저렴하고 사거리가 길지만, 가까운 적(최소 사거리 안)은 공격하지 못합니다. 대신 먼 곳에 넓은 범위 피해를 주며 적이 밀집한 곳을 노립니다. 느립니다.'};
VEH.artil={hp:420,speed:1.0,range:26,minRange:8,interval:6,damage:30,ammo:6,blast:2.6,trenchDmg:60,armor:.15,crew:2,seats:0,art:true};
OBDESC.artil=OB.artil.desc;
VBOOM.artil={r:2.2,u:80,v:100,tr:70,ob:55,cr:1};
BUILDS.splice(BUILDS.indexOf('tank')+1,0,'artil');
VUNL.artil=1;

{const _fi=facilityIcon;facilityIcon=function(type){
  if(type!=='artil')return _fi(type);
  return `<svg viewBox="0 0 96 50" role="img" aria-label="아틸"><rect x="1" y="1" width="94" height="48" rx="3" fill="#1b1f15"/><path d="M12 34h42v6H12z" fill="#5b6350" stroke="#2b2f24" stroke-width="2"/><path d="M54 24h16l6 10v6H54z" fill="#6a7358" stroke="#2b2f24" stroke-width="2"/><rect x="60" y="27" width="8" height="6" fill="#9fc7dc"/><path d="M22 30l50-18" stroke="#3a3d32" stroke-width="6" stroke-linecap="round"/><path d="M22 30l50-18" stroke="#6f745f" stroke-width="3" stroke-linecap="round"/><rect x="26" y="24" width="5" height="14" fill="#6a7358" stroke="#2b2f24" stroke-width="1.5"/><circle cx="24" cy="42" r="5" fill="#222" stroke="#555" stroke-width="2"/><circle cx="46" cy="42" r="5" fill="#222" stroke="#555" stroke-width="2"/><circle cx="68" cy="42" r="5" fill="#222" stroke="#555" stroke-width="2"/></svg>`;
};}

// ---- 사격: 최소 사거리 밖·사거리 안의 표적 중 주변 적 수가 가장 많은 곳 ----
function artilPick(v){
  const d=VEH.artil,sight=Math.max(.3,weatherSight()),R2=Math.pow(d.range*sight,2),m2=d.minRange*d.minRange,cand=[];
  for(const u of G.units){
    if(u.dead||u.state==='crew'||isAllyT(u.team,v.team)||u.lay||inRoof(u)||hiddenUnit(u))continue;
    const dx=u.x-v.x,dy=u.y-v.y,q=shotQ(v,u,dx*dx+dy*dy,R2),r2=dx*dx+dy*dy;
    if(q<R2&&r2>=m2)cand.push(u);
  }
  for(const e of G.vehicles){
    if(e.dead||e===v||isAllyT(e.team,v.team)||e.alt>.02)continue;
    const dx=e.x-v.x,dy=e.y-v.y,q=shotQ(v,e,dx*dx+dy*dy,R2),r2=dx*dx+dy*dy;
    if(q<R2&&r2>=m2)cand.push(e);
  }
  if(!cand.length)return null;
  const pool=cand.length>60?cand.filter((_,i)=>i%Math.ceil(cand.length/60)===0):cand,rr=(d.blast+1)*(d.blast+1);
  let best=null,bs=-1;
  for(const a of pool){let s=0;for(const b of pool){const dx=a.x-b.x,dy=a.y-b.y;if(dx*dx+dy*dy<=rr)s++;}if(s>bs){bs=s;best=a;}}
  return best;
}
{const _sv=stepVehicles;stepVehicles=function(dt){
  _sv(dt);
  for(const v of G.vehicles){
    if(v.dead||v.type!=='artil')continue;
    const d=VEH.artil;
    if(v.aimT>0)v.aimT-=dt;
    if(v.state==='move'||v.cd>0)continue;
    const t=artilPick(v);if(!t){v.cd=.4;continue;}
    const want=Math.atan2(t.y-v.y,t.x-v.x),da=Math.atan2(Math.sin(want-v.face),Math.cos(want-v.face));
    v.face+=da*Math.min(1,dt*3);
    if(Math.abs(da)>.2){v.aimT=1;continue;}
    const T=G.teams[v.team];if(!T||T.res.bullets<d.ammo){v.cd=.5;continue;}
    T.res.bullets-=d.ammo;
    const dist=Math.hypot(t.x-v.x,t.y-v.y),sc=(1-weatherAccuracy())*2+dist*.035,tx=t.x+(Math.random()-.5)*sc,ty=t.y+(Math.random()-.5)*sc;
    v.aim=Math.atan2(ty-v.y,tx-v.x);v.aimT=2.5;v.muz=.18;
    sfx('cannon',v.x,v.y);fxPush({k:'smoke',x:v.x+Math.cos(v.aim)*.9,y:v.y+Math.sin(v.aim)*.9,t:0,d:1.2});
    G.shells.push({team:v.team,x:v.x,y:v.y,tx,ty,t:0,d:.9+dist*.035,def:{shell:d.damage,trenchDmg:d.trenchDmg,blast:d.blast,vehicle:true}});
    v.cd=d.interval*(.9+Math.random()*.2);
  }
};}

// ---- 그리기: 작은 견인차 + 뒤에 얹은 포 (절차적 3D → SVG 로 구워 쓴다, tools/bake-artil.js) ----
function artilBody(v,flash,team){
  const F=mkFrame(v.x,v.y,v.face),C=c=>flash?'#f6f2de':c,tc=TEAM_COL[team],front=visN(F.N(1,0,0)),rec=v.muz>0?-.05:0;
  // 바퀴(먼 쪽 → 가까운 쪽 순서는 시점에 따라 같은 모양이라 둘 다 같은 색으로 그린다)
  const wheels=()=>{for(const sy of [-.22,.22])for(const wx of [-.42,-.06,.34])disc(F,'y',wx,sy,5,5.2,C('#2a2a26'),12);};
  extrude(F,[[-.66,-.19],[.04,-.19],[.04,.19],[-.66,.19]],4,9,C('#59614d'),{top:C('#6e7761')});             // 차대
  extrude(F,[[-.6,-.17],[-.02,-.17],[-.02,.17],[-.6,.17]],9,10,C(tc),{top:C(tc)});                           // 팀색 띠
  wheels();
  extrude(F,[[.04,-.2],[.56,-.2],[.56,.2],[.04,.2]],5,20,C('#6a7358'),{top:C('#838d70')});                  // 운전석
  extrude(F,[[.5,-.17],[.54,-.17],[.54,.17],[.5,.17]],12,18,C('#9fc7dc'),{top:C('#b9dcec')});                // 앞유리
  extrude(F,[[.56,-.15],[.7,-.15],[.7,.15],[.56,.15]],5,12,C('#59614d'),{top:C('#6e7761')});                // 앞덮개
  const barrel=()=>{
    cyl(F,[-.5+rec,0,18],[.62+rec,0,34],2.7,'x',C('#3e4234'),C('#1a1c15'),12);
    cyl(F,[.56+rec,0,33],[.68+rec,0,36],3.6,'x',C('#2e3127'),C('#12130e'),10);
    if(v.muz>0){const p=F.P(.74+rec,0,37),z=cam.z;cx.fillStyle='#ffd06a';cx.beginPath();cx.arc(p[0],p[1],9*z,0,6.3);cx.fill();cx.fillStyle='#fff7d0';cx.beginPath();cx.arc(p[0],p[1],4.4*z,0,6.3);cx.fill();}
  };
  extrude(F,[[-.52,-.11],[-.14,-.11],[-.14,.11],[-.52,.11]],10,15,C('#4d5444'),{top:C('#636b55')});            // 포가
  if(!front)barrel();
  extrude(F,[[-.2,-.17],[-.15,-.17],[-.15,.17],[-.2,.17]],12,26,C('#6a7358'),{top:C('#838d70')});            // 방패
  if(front)barrel();
  if(v.hp<v.max*.4&&!v._bake)drawDamageSmoke(v.x,v.y,v.hp<v.max*.2,v.anim);
}
{const _bk=sprBakeVeh;sprBakeVeh=function(type,team,q){
  if(type!=='artil')return _bk(type,team,q);
  const v={type,team,x:10,y:10,face:q*Math.PI/8,muz:0,hp:1,max:1,anim:0,flash:0,_bake:true};
  return sprRecord(()=>artilBody(v,false,team),10,10);
};}
{const _vs=vehSprite;vehSprite=function(v,flash){
  if(v.type!=='artil')return _vs(v,flash);
  if(!(v.muz>0)&&!flash&&_vs(v,flash))return true;   // 평소엔 SVG 에셋
  if(!GL.active){artilBody(v,flash,v.team);return true;}
  const z=cam.z,zb=sprBkt(z),[sx,sy]=toS(v.x,v.y),ox=60*zb,oy=82*zb,fq=((Math.round(v.face/(Math.PI/8))%16)+16)%16;
  const key=['artil',v.team,fq,v.muz>0?1:0,flash?1:0,zb,VROT].join('|'),fk={type:'artil',x:10,y:10,face:fq*Math.PI/8,muz:v.muz>0?.1:0,hp:1,max:1,anim:0,flash:0,_bake:true};
  const c=glBake(key,zb,120*zb,110*zb,ox,oy,10,10,()=>{ELK=0;artilBody(fk,flash,v.team);});
  glPlace(c,sx,sy,ox,oy,z,zb);return true;
};}
{const _dv=drawVehicle;drawVehicle=function(v){_dv(v);};}
