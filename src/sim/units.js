// ================================================================
// 시뮬: 유닛·명령·의무·차량·수송·병사 장비
// 합쳐진 모듈(원래 파일): 10_medical.js, 12_vehicles.js, 14_units-world.js, 15_commands.js, 47_unit-gear.js
// ================================================================

/* ---- 10_medical.js ---- */
// ================= 의무 후퇴 / 병상 대기 =================
function medBeds(o){return typeof MEDLV!=='undefined'?MEDLV[o.lv|0].beds:OB.medbay.beds;}
function medDur(o){return typeof MEDLV!=='undefined'?MEDLV[o.lv|0].dur:8;}
function clearMedical(u){u.medH0=undefined;
  const o=u.medTarget;if(o){if(o.patients)o.patients=o.patients.filter(id=>id!==u.id);if(o.medQueue)o.medQueue=o.medQueue.filter(id=>id!==u.id);}
  u.medTarget=null;u.medSlot=-1;
}
function medQueueSpot(o,index){
  const ring=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
  const layer=Math.floor(index/ring.length)+1,[dx,dy]=ring[index%ring.length];
  return [o.x+.5+dx*layer,o.y+.5+dy*layer];
}
function setMedQueuePath(o){
  if(!o||!G.obSet.has(o))return;
  o.medQueue=(o.medQueue||[]).filter(id=>{const u=G.uid.get(id);return !!u&&!u.dead&&u.medTarget===o;});
  o.medQueue.forEach((id,i)=>{const u=G.uid.get(id);if(!u)return;
    let gx,gy,path=null;
    // 막사 주변 대기 위치가 맵 밖이거나 다른 장애물 위라면 가까운 빈 칸을 찾는다.
    for(let q=i;q<i+G.w*G.h&&!path;q++){
      const [qx,qy]=medQueueSpot(o,q),tx=Math.round(qx-.5),ty=Math.round(qy-.5);
      if(!inb(tx,ty))continue;
      const oi=ty*G.w+tx,ob=G.obst[oi];
      if((ob&&ob!==o&&(OB[ob.type].block||ob.blk))||G.trench[oi]===255)continue;
      gx=tx;gy=ty;
      if(u.state==='medwait'&&Math.hypot(u.x-(tx+.5),u.y-(ty+.5))<.35){path=[];break;}
      path=findPath(Math.floor(u.x),Math.floor(u.y),gx,gy,false);
      if(path===null)continue;
    }
    if(path!==null){u.path=path;u.state=path.length?'medqueue':'medwait';u.medSlot=i;}
  });
}
function admitMedical(o,u){
  if(!o||!u||!G.obSet.has(o)||o.patients.length>=medBeds(o))return false;
  o.medQueue=o.medQueue.filter(id=>id!==u.id);if(!o.patients.includes(u.id))o.patients.push(u.id);
  u.medTarget=o;u.medSlot=-1;
  const path=findPath(Math.floor(u.x),Math.floor(u.y),o.x,o.y,false);
  if(path===null){o.patients=o.patients.filter(id=>id!==u.id);o.medQueue.unshift(u.id);setMedQueuePath(o);return false;}
  u.path=path;u.state=path.length?'medmove':'med';u.wait=0;return true;
}
function requestMedical(u){
  if(!u||u.dead||u.team<0)return false;
  if(u.medTarget&&G.obSet.has(u.medTarget))return true;
  const bays=[...G.obSet].filter(o=>o.type==='medbay'&&o.team===u.team);
  if(!bays.length)return false;
  bays.sort((a,b)=>Math.hypot(a.x+.5-u.x,a.y+.5-u.y)-Math.hypot(b.x+.5-u.x,b.y+.5-u.y));
  const o=bays[0];releaseUnit(u);u.queue=[];clearMedical(u);u.sel=false;
  if(o.patients.length<medBeds(o))admitMedical(o,u);
  else{o.medQueue.push(u.id);u.medTarget=o;setMedQueuePath(o);}
  return true;
}
function closeMedbay(o){
  for(const id of [...(o.patients||[]),...(o.medQueue||[])]){const u=G.uid.get(id);if(u&&!u.dead){u.medTarget=null;u.medSlot=-1;u.path=[];u.state='idle';u.wait=.4;u.medCooldown=5;}}
  o.patients=[];o.medQueue=[];
}
function stepMedical(dt){
  for(const o of G.obSet){if(o.type!=='medbay')continue;
    o.patients=(o.patients||[]).filter(id=>{const u=G.uid.get(id);return !!u&&!u.dead&&u.medTarget===o;});
    o.medQueue=(o.medQueue||[]).filter(id=>{const u=G.uid.get(id);return !!u&&!u.dead&&u.medTarget===o;});
    // 병상이 비면 대기열 맨 앞의 부상병을 입실시킨다.
    let promoted=false;while(o.patients.length<medBeds(o)&&o.medQueue.length){const id=o.medQueue.shift(),u=G.uid.get(id);if(!u||u.dead)continue;if(admitMedical(o,u))promoted=true;else break;}
    if(promoted)setMedQueuePath(o);
    // 주둔한 의무병이 있으면 치료가 2배 빠르고, 없어도 기본 치료는 진행된다 (대기열이 영영 막히지 않도록).
    const staffed=o.occ.length>=(OB.medbay.staff||1),dur=medDur(o)/(staffed?1.3:1);
    for(const id of o.patients){const u=G.uid.get(id);if(!u||u.state!=='med')continue;
      // 치료는 막사 내부에 입실한 상태에서만 진행된다.
      if(Math.hypot(u.x-(o.x+.5),u.y-(o.y+.5))>.72)continue;
      if(u.medH0===undefined)u.medH0=u.hp;const rate=Math.max(.5,(u.max-u.medH0)/dur);const old=u.hp;u.hp=Math.min(u.max,u.hp+rate*dt);
      if(u.hp>old&&Math.random()<dt*2)fxPush({k:'chip',x:u.x,y:u.y,t:0,d:.45,kind:'heal'});
      if(u.hp>=u.max){o.patients=o.patients.filter(pid=>pid!==id);u.medH0=undefined;u.medTarget=null;u.medSlot=-1;u.path=[];u.state='idle';u.wait=.8;u.medCooldown=12;u.medIgnore=true;}
    }
  }
}

/* ---- 12_vehicles.js ---- */
// ================= 차량 =================
function vehicleCellsFree(x,y,team,ignore,type){
  const r=.42,boat=!!VEH[(ignore&&ignore.type)||type]?.boat;   // 배는 물 칸에서만, 그 밖의 차량은 물 칸(다리 제외)에서 못 지난다
  for(let ty=Math.floor(y-r);ty<=Math.floor(y+r);ty++)for(let tx=Math.floor(x-r);tx<=Math.floor(x+r);tx++){
    if(!inb(tx,ty))return false;
    const ti=ty*G.w+tx;
    if(boat){if(G.tt[ti]!==2||G.obst[ti])return false;continue;}
    if((G.trench[ti]>0&&G.up[ti]!==1)||(G.tt[ti]===2&&G.up[ti]!==1))return false;
    const o=G.obst[ti];if(o&&o.type!=='crate'&&!OB[o.type].mine)return false;
  }
  for(const v of G.vehicles)if(v!==ignore&&!v.dead&&!(v.alt>.02)&&Math.hypot(v.x-x,v.y-y)<.85)return false;
  return true;
}
function addVehicle(type,x,y,team){
  const d=VEH[type];if(!d||!vehicleCellsFree(x,y,team,null,type))return null;
  const v={id:G.nextId++,type,team,x,y,hp:d.hp,max:d.hp,face:0,anim:Math.random()*6,cd:1.2+Math.random(),sel:false,path:[],state:'idle',flash:0,muz:0,cargo:d.cargo||0,supplyCd:0,crew:[],pax:[],alt:0,dead:false};
  G.vehicles.push(v);return v;
}
function vehiclePass(x,y,v){
  if(!vehicleCellsFree(x,y,v.team,v))return false;
  return true;
}
function orderVehicles(list,tx,ty){
  const ring=[[0,0]];for(let r=1;r<=5;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===r)ring.push([dx,dy]);
  let k=0;
  for(const v of list){let p=null;
    for(let q=0;q<ring.length&&!p;q++){const [dx,dy]=ring[(k+q)%ring.length],x=tx+dx,y=ty+dy;if(!inb(x,y))continue;
      if(!vehiclePass(x+.5,y+.5,v))continue;
      p=findPath(Math.floor(v.x),Math.floor(v.y),x,y,false,1,v);
      if(p){k=(k+q+1)%ring.length;}
    }
    if(p){v.path=p;v.state=p.length?'move':'idle';}
  }
}
function damageVehicle(v,dmg,shooter){if(v.dead)return;dmg*=1-(VEH[v.type].armor||0);v.hp-=dmg;v.flash=.16;if(v.hp<=0){v.dead=true;v.sel=false;if(shooter)G.teams[shooter.team].kills++;fxPush({k:'boom',x:v.x,y:v.y,t:0,d:.7});sfx('boom',v.x,v.y);for(const id of (v.crew||[])){const u=G.uid.get(id);if(u&&!u.dead){G.teams[u.team].lost++;killUnit(u);}}v.crew=[];}}
function stepVehicles(dt){
  for(const v of G.vehicles){if(v.dead)continue;const d=VEH[v.type];v.anim+=dt;v.flash=Math.max(0,v.flash-dt);v.muz=Math.max(0,v.muz-dt);v.cd-=dt;v.aimT=Math.max(0,(v.aimT||0)-dt);
    if(v.state==='move'&&v.path.length){const ni=v.path[0],nx=ni%G.w+.5,ny=((ni/G.w)|0)+.5,dx=nx-v.x,dy=ny-v.y,dist=Math.hypot(dx,dy),step=d.speed*weatherSpeed()*dt*(d.boat?1:Math.min(1,terrainSpeed(v.x,v.y))*roadMul(v.x,v.y));
      if(dist<=step){if(vehiclePass(nx,ny,v)){v.x=nx;v.y=ny;v.path.shift();}else{v.path=[];v.state='idle';}}
      else{const px=v.x+dx/dist*step,py=v.y+dy/dist*step;if(vehiclePass(px,py,v)){v.x=px;v.y=py;}else{v.path=[];v.state='idle';}}
      if(dist>.01)v.targetFace=Math.atan2(dy,dx);if(v.targetFace!==undefined){const da=Math.atan2(Math.sin(v.targetFace-v.face),Math.cos(v.targetFace-v.face));v.face+=da*Math.min(1,dt*5);}if(!v.path.length)v.state='idle';if(v.state==='move'&&!d.boat&&Math.random()<dt*5)fxPush({k:'dust',x:v.x,y:v.y,t:0,d:.35,kind:'vehicle'});
    }
    for(const id of (v.crew||[])){const u=G.uid.get(id);if(u&&!u.dead){u.x=v.x;u.y=v.y;}}
    if(v.type==='tank'&&v.cd<=0){let target=null,tx=0,ty=0,bd=Math.pow(d.range*weatherSight(),2);for(const u of G.units){if(u.dead||u.state==='crew'||isAllyT(u.team,v.team)||u.lay||inRoof(u)||hiddenUnit(u))continue;const dx=u.x-v.x,dy=u.y-v.y,q=shotQ(v,u,dx*dx+dy*dy,bd);if(q<bd){bd=q;target=u;tx=u.x;ty=u.y;}}for(const e of G.vehicles){if(e.dead||e.team===v.team||e===v||e.alt>.02)continue;const dx=e.x-v.x,dy=e.y-v.y,q=shotQ(v,e,dx*dx+dy*dy,bd);if(q<bd){bd=q;target=e;tx=e.x;ty=e.y;}}
      if(target&&G.teams[v.team].res.bullets>=d.ammo){G.teams[v.team].res.bullets-=d.ammo;const scatter=(1-weatherAccuracy())*1.4;tx+=(Math.random()-.5)*scatter;ty+=(Math.random()-.5)*scatter;v.aim=Math.atan2(ty-v.y,tx-v.x);v.aimT=2.5;v.muz=.14;sfx('cannon',v.x,v.y);fxPush({k:'smoke',x:v.x+Math.cos(v.aim)*.7,y:v.y+Math.sin(v.aim)*.7,t:0,d:1});G.shells.push({team:v.team,x:v.x,y:v.y,tx,ty,t:0,d:.48,def:{shell:d.damage,trenchDmg:d.trenchDmg,blast:d.blast,vehicle:true}});v.cd=d.interval*(.9+Math.random()*.2);}else v.cd=.25;
    }
    if(v.type==='truck'&&v.cargo>0){v.supplyCd-=dt;if(v.supplyCd<=0){const near=G.units.some(u=>!u.dead&&u.state!=='crew'&&u.team===v.team&&Math.hypot(u.x-v.x,u.y-v.y)<=d.supplyRange);if(near&&G.teams[v.team].res.bullets<bulletCap()){const n=Math.min(d.supply,v.cargo,bulletCap()-G.teams[v.team].res.bullets);G.teams[v.team].res.bullets+=n;v.cargo-=n;fxPush({k:'chip',x:v.x,y:v.y,t:0,d:.3,kind:'supply'});}v.supplyCd=.5;}}
  }
  G.vehicles=G.vehicles.filter(v=>!v.dead);
}

/* ---- 14_units-world.js ---- */
// ================= 유닛 / 월드 갱신 =================
function stepUnit(u,dt){
  if(u.reveal>0)u.reveal-=dt;
  u.flash=Math.max(0,u.flash-dt);u.muz=Math.max(0,(u.muz||0)-dt);u.cd-=dt;u.anim+=dt;
  u.medCooldown=Math.max(0,(u.medCooldown||0)-dt);
  if(u.medIgnore&&u.hp>=u.max*.85)u.medIgnore=false;
  // 체력이 45% 이하로 떨어지면 가장 가까운 아군 의무 막사로 자율 후퇴한다.
  if(!u.medTarget&&!u.medIgnore&&u.medCooldown<=0&&u.hp<=u.max*OB.medbay.retreatAt&&requestMedical(u))return;
  if(u.state==='med'){return;}
  if(u.state==='medwait'){u.wait=(u.wait||0)+dt;return;}
  // 작업 중
  if(u.state==='work'){
    const t=u.task;
    if(!t||!taskAlive(t)){u.task=null;u.state='idle';pickTask(u);return;}
    return; // 진행은 월드 단계에서 합산
  }
  // 주둔 중: 장애물 화기
  if(u.state==='gar'){
    const o=u.gar;
    if(!o||!G.obSet.has(o)){u.gar=null;u.state='idle';return;}
    const gun0=OB[o.type].gun,gun=gun0&&typeof garGun==='function'?(garGun(u,o)||gun0):gun0;
    if(gun&&u.cd<=0){if(fire(u,gun,{x:o.x+o.size/2,y:o.y+o.size/2}))u.cd=gun.int*(.9+Math.random()*.2);else u.cd=.2;}
    return;
  }
  // 이동: 일반 명령뿐 아니라 의무 막사로 후퇴하거나 대기열로 이동하는 상태도 같은 경로 처리기를 사용한다.
  if(u.state==='fuse'){const t=u.task;if(!t||!G.tasks.has(t.key)){u.task=null;u.state='idle';u.wait=.2;}return;}
  const movingState=u.state==='move'||u.state==='medmove'||u.state==='medqueue'||u.state==='flee';
  if(movingState&&u.stuck>0){u.stuck-=dt;}
  else if(movingState&&u.path.length){
    const ni=u.path[0],nx=(ni%G.w)+.5,ny=((ni/G.w)|0)+.5;
    const vehicleBlock=!u.lay&&G.vehicles.some(v=>!v.dead&&!(v.alt>.02)&&Math.hypot(v.x-nx,v.y-ny)<.82);
    if(!u.lay&&climbStep(u,ni,dt)){if(!u.path.length)arrive(u);}
    else if(vehicleBlock){u.path=[];if(u.state==='flee')u.state='fuse';else if(u.state==='medmove'||u.state==='medqueue'){u.state='idle';u.medCooldown=2;clearMedical(u);}else{u.state='idle';u.wait=.2;}}
    else{
      const dx=nx-u.x,dy=ny-u.y,d=Math.hypot(dx,dy),step=SPEED*weatherSpeed()*dt*(u.lay?.9:terrainSpeed(u.x,u.y))*(u.state==='flee'?1.5:1)*(u.arm?armSpd(u):1);
      if(d<=step){u.x=nx;u.y=ny;u.path.shift();if(!u.lay&&G.trench[ni]===255&&u.path.length){u.stuck=6+Math.random()*5;fxPush({k:'dust',x:nx,y:ny,t:0,d:.5});}}
      else if(d>.0001){u.x+=dx/d*step;u.y+=dy/d*step;}
      if(d>.01)u.face=Math.atan2(dy,dx);
      if(!u.path.length)arrive(u);
    }
  }else if(movingState){arrive(u);}
  else if(u.state==='idle'){
    u.wait-=dt;
    if(u.wait<=0){
      if(u.queue.length)pickTask(u);else u.wait=.6;
    }
  }
  // 일반 사격 (작업·주둔 중이 아닐 때)
  if(u.cd<=0){
    {const gn=gunOf(u);if(fire(u,gn,u))u.cd=gn.int*(.9+Math.random()*.25);else u.cd=.25;}
  }
}
function arrive(u){
  if(u.state==='flee'){u.state='fuse';u.path=[];return;}
  if(u.after){afterTransit(u);return;}
  if(u.state==='medmove'){u.state='med';u.path=[];return;}
  if(u.state==='medqueue'){u.state='medwait';u.path=[];return;}
  if(u.garTarget){
    const o=u.garTarget;u.garTarget=null;
    if(G.obSet.has(o)&&OB[o.type].slots&&o.occ.length<OB[o.type].slots&&(o.occTeam===-1||o.occTeam===u.team)&&(o.natural||o.team===u.team)){
      o.occ.push(u.id);o.occTeam=u.team;u.gar=o;u.state='gar';u.cd=.5;
      u.sx=u.x;u.sy=u.y;           // 입장 전 위치(나올 때 기준)
      u.x=o.x+o.size/2;u.y=o.y+o.size/2; // 장애물 안으로 들어감
      u.path=[];
      return;
    }
    u.state='idle';u.wait=.3;return;
  }
  if(u.task){startWork(u);return;}
  u.state='idle';u.wait=.3;
}
function stepWorld(dt){
  G.time+=dt;
  G.weather.next-=dt;
  if(G.weather.next<=0){G.weather.type=pickWeather(G.weather.type);G.weather.next=95+Math.random()*75;}
  // 4분 주기의 낮/밤. 야간에는 모든 병력의 탐지거리가 줄어든다.
  G.weather.night=(G.time%240)>=150;
  // 작업 진행
  for(const t of [...G.tasks.values()]){
    if(t.bomb){stepBomb(t,dt);continue;}
    const n=t.workers.size;
    // 대상이 이미 사라진 작업(건물이 포격으로 무너짐·이미 판 참호)은 바로 취소
    if(t.kind==='demo'&&!G.obst[t.idx]){dropTask(t,false);continue;}
    if(t.kind==='dig'&&G.trench[t.idx]===t.team+1){dropTask(t,false);continue;}
    if(n>0){
      t.prog+=n*dt*weatherWork()*(t.kind==='dig'?BIOME[G.biome].dig:1)*(typeof taskSpeed==='function'?taskSpeed(t):1);
      if(Math.random()<dt*3){fxPush({k:'chip',x:t.x+.5,y:t.y+.5,t:0,d:.3,kind:t.kind});sfx(t.kind==='demo'?'hammer':'dig',t.x+.5,t.y+.5);}
      if(t.kind==='build'&&VEH[t.type]&&n<VEH[t.type].crew){
        t.prog=Math.min(t.prog,t.work-.001);
        // 승무원이 모자란 채(사망·후송·명령 변경) 더 올 사람이 없으면 영원히 '작업 중'이 되므로 일정 시간 뒤 취소하고 환급한다
        t.short=(t.short||0)+dt;
        if(t.short>(t.res.size?25:8)){dropTask(t,true);continue;}
      }else if(t.short)t.short=0;
      if(t.prog>=t.work)finishTask(t);
    }
  }
  for(const u of G.units)if(!u.dead&&u.state!=='crew')stepUnit(u,dt);
  stepVehicles(dt);stepMortars(dt);stepShells(dt);stepMedical(dt);stepHelis(dt);
  for(const o of G.obSet){o.fl=Math.max(0,o.fl-dt);if(o.muz>0)o.muz-=dt;}
  G.units=G.units.filter(u=>!u.dead);
  // 고아 작업 정리
  G.tw+=dt;
  if(G.tw>1){
    G.tw=0;
    const used=new Set();
    for(const u of G.units)for(const t of u.queue)used.add(t);
    for(const t of [...G.tasks.values()])if(!used.has(t)&&!t.phase&&t.workers.size===0&&t.res.size===0)dropTask(t,true);
  }
  for(const f of G.fx)f.t+=dt;
  G.fx=G.fx.filter(f=>f.t<f.d);
  checkEnd();
}
function teamCount(t){let n=0;for(const u of G.units)if(u.team===t&&u.state!=='crew')n++;for(const v of G.vehicles)if(v.team===t&&!v.dead)n++;return n;}
function checkEnd(){
  if(G.phase!=='play')return;
  let humanAlive=teamCount(0)>0,en=0;
  for(const T of G.teams){if(T.id===0)continue;T.alive=teamCount(T.id)>0;if(T.alive)en++;}
  G.teams[0].alive=humanAlive;
  if(!humanAlive)G.over='lose';else if(!en)G.over='win';
  if(G.over){G.phase='over';showOver();}
}

/* ---- 15_commands.js ---- */
// ================= 명령 보조 =================
function passable(x,y){if(!inb(x,y))return false;for(const v of G.vehicles)if(!v.dead&&!(v.alt>.02)&&Math.hypot(v.x-(x+.5),v.y-(y+.5))<.9)return false;const o=G.obst[y*G.w+x];return !o||!(OB[o.type].block||o.blk);}
function orderMove(units,tx,ty){
  const ug=units.filter(u=>u.lay);if(ug.length){orderMoveL(ug,tx,ty,0);units=units.filter(u=>!u.lay);}
  const ring=[[0,0]];for(let r=1;r<=4;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===r)ring.push([dx,dy]);
  let k=0;
  for(const u of units){
    releaseUnit(u);u.queue=[];
    let p=null;
    for(let t=0;t<ring.length&&!p;t++){
      const [dx,dy]=ring[(k+t)%ring.length],x=tx+dx,y=ty+dy;
      if(!passable(x,y))continue;
      p=findPath(Math.floor(u.x),Math.floor(u.y),x,y,false);
      if(p){k=(k+t+1)%ring.length;}
    }
    if(p&&p.length){u.path=p;u.state='move';}
  }
}
function orderGarrison(units,o){
  const d=OB[o.type];let free=d.slots-o.occ.length;
  for(const u of G.units)if(u.garTarget===o)free--;
  let n=0;
  for(const u of units){
    if(free<=0)break;
    if(u.gar===o)continue;
    releaseUnit(u);u.queue=[];
    if(u.lay){const tr=pathToTransit(u,0);if(!tr)continue;u.garTarget=o;u.path=tr.path;u.after={lay:0,gar:o,at:tr.tile};n++;free--;if(tr.path.length)u.state='move';else arrive(u);continue;}
    const p=findPath(Math.floor(u.x),Math.floor(u.y),o.x,o.y,true,o.size);
    if(p===null)continue;
    u.garTarget=o;u.path=p;n++;free--;
    if(p.length)u.state='move';else arrive(u);
  }
  return n;
}
// units가 비어 있으면(선택 없음) 배정 인원만큼 자동 선택
function smartCommand(team,units,x,y,n){
  const o=inb(x,y)?G.obst[y*G.w+x]:null;
  if(o){
    const d=OB[o.type];
    if(d.slots&&(o.natural||o.team===team)){
      if(o.occTeam!==-1&&o.occTeam!==team&&o.occ.length)return '적이 점령 중입니다';
      let us=units;
      if(!us.length){us=pickFree(team,null,Math.min(n||3,d.slots-o.occ.length),o.x,o.y);if(!us.length)return '배치 가능한 병사가 없습니다';}
      const k=orderGarrison(us,o);
      return k?null:'배치할 수 없습니다 (자리 없음)';
    }
    if(d.demo){
      if(!units.length)return issueWork(team,'demo',[[x,y]],null,n||3,null);
      const t=getTask(team,'demo',x,y,null,true);
      if(t){orderTasks(units,[t]);return null;}
    }
  }
  if(!units.length)return null;
  orderMove(units,x,y);return null;
}
// 배정 인원 자동 선택: 작업이 없는 병사 중 목표에 가까운 순으로 n명
let assignN=3;
function isFreeUnit(u){
  if(u.dead||u.state==='crew'||u.gar||u.garTarget||u.task)return false;
  if(u.state==='work'||u.state==='gar')return false;
  u.queue=u.queue.filter(taskAlive);
  return !u.queue.length;
}
function pickFree(team,pool,n,tx,ty){
  const all=G.units.filter(u=>u.team===team);
  let list=(pool&&pool.length?pool:all).filter(isFreeUnit);
  // 선택한 병사가 모두 작업 중이면 선택에 얽매이지 않고 놀고 있는 병사를 배정
  if(!list.length&&pool&&pool.length)list=all.filter(isFreeUnit);
  list.sort((a,b)=>Math.hypot(a.x-tx,a.y-ty)-Math.hypot(b.x-tx,b.y-ty));
  return list.slice(0,n);
}
// 플레이어 작업 명령: 인원이 부족해도 가능한 만큼 배정, 0명일 때만 오류
function issueWork(team,kind,tiles,type,n,pool){
  if(!tiles.length)return '할 수 있는 작업이 없습니다';
  const [tx,ty]=tiles[0];
  const group=pickFree(team,pool,n,tx,ty);
  if(!group.length)return '작업 가능한 병사가 없습니다';
  if(kind==='build'&&VEH[type]&&group.length<VEH[type].crew)return `${OB[type].n} 제작에는 병사 ${VEH[type].crew}명이 필요합니다`;
  return issueTiles(team,group,kind,tiles,type);
}
function issueTiles(team,units,kind,tiles,type){
  const tasks=[];let err=null;
  for(const [x,y] of tiles){
    const e=taskCheck(team,kind,x,y,type);
    if(e){if(!err&&e!=='이미 참호입니다')err=e;continue;}
    const t=getTask(team,kind,x,y,type,true);
    if(t)tasks.push(t);else if(!err)err='자원이 부족합니다';
  }
  if(tasks.length)orderTasks(units,tasks);
  return tasks.length?null:(err||'할 수 있는 작업이 없습니다');
}

/* ---- 47_unit-gear.js ---- */
// ================= 병사: 몸 / 총·삽 분리 + 총기칸 =================
// 몸은 팀색(상의)만 다르므로 '중립 몸'(다리·머리·헬멧)과 '팀색 마스크'(상의)로 나눠 팀 구분 없이 한 벌만 쓴다.
// 총과 삽은 별도 스프라이트(옆·위·아래 모양만, 왼쪽은 좌우반전)를 회전시켜 얹는다.
//  - 각도는 매 프레임 목표 각도로 보간(트위닝): 이동 중엔 총을 아래로 내려 들고, 사격·진지·대기엔 겨눈다
//  - 위쪽(멀어지는 방향)을 향하면 총이 몸 뒤로, 그 외엔 몸 앞으로 그려진다(레이어 순서)
//  - 총기칸: u.gun (기본 'rifle'). GUNS 에 항목을 더하면 해당 모양의 SVG(gun_<id>_side/up/down)를 쓴다.
const GUNS={rifle:{n:'소총',look:'rifle'}};
function giveGun(u,k){if(GUNS[k])u.gun=k;return u;}
const _angN=(a)=>{while(a>Math.PI)a-=6.2832;while(a<=-Math.PI)a+=6.2832;return a;};
function gearPose(A){ // 화면 각도 → [모양, 회전, 좌우반전]
  if(Math.abs(A)<=Math.PI/4+.1)return ['side',A,false];
  if(Math.abs(A)>=3*Math.PI/4-.1)return ['side',A>0?A-Math.PI:A+Math.PI,true];
  return A<0?['up',A+Math.PI/2,false]:['down',A-Math.PI/2,false];
}
function unitSprite(u,sx,by,z,body,inG){
  if(REC||u.mech||!(u.civ||(u.team>=0&&u.team<=4)))return false;
  const st=u.state,mv=st==='move'||st==='flee';
  let pose='stand';
  if(st==='fuse')pose='fuse';else if(inG)pose='gar';else if(mv)pose='move'+((((u.anim*(st==='flee'?17:12))/6.2832)%1)*4|0);
  const kb=(u.civ?'ubodyc|':'ubody|')+pose,eb=sprGetX(kb),et=sprGetX('ubodyt|'+pose);
  if(!sprOk(eb)||!sprOk(et)){if(!eb)sprMissing(kb);return false;}
  const c=Math.cos(vFace(u.face)),s=Math.sin(vFace(u.face)),ix=(c-s)*.9,iy=(c+s)*.5,bob=mv?Math.sin(u.anim*(st==='flee'?17:12))*1.2*z:0;
  let held=null,tip=null;
  if(st==='fuse'){}
  else if(st==='work'&&u.task&&u.task.bomb)held='proc';
  else if(st==='work'){
    const sw=Math.sin(u.anim*9),vx=ix*(6+3*sw),vy=8+5*iy+3*sw,th=Math.atan2(vy,vx),len=Math.max(.5,Math.hypot(vx,vy)/10);
    if(u.tA===undefined)u.tA=th;u.tA=_angN(u.tA+_angN(th-u.tA)*.45);
    const [shape,rot,flip]=gearPose(u.tA),e=sprGetX('tool|shovel|'+shape);
    held=sprOk(e)?{e,x:sx+ix*4*z,y:by-9*z,rot,flip,sc:len,behind:shape==='up'}:'proc';
  }else if(u.civ&&!u.gun){      // 맨손 민간인
  }else{
    let th=Math.atan2(iy,ix);if(mv&&!(u.muz>0))th+=(ix>=0?.5:-.5);   // 이동 중엔 총구를 내려 든다
    if(u.gA===undefined)u.gA=th;u.gA=_angN(u.gA+_angN(th-u.gA)*.3);
    const [shape,rot,flip]=gearPose(u.gA),look=(GUNS[u.gun]||GUNS.rifle).look,e=sprGetX('gun|'+look+'|'+shape),L=Math.min(1.03,Math.max(.5,Math.hypot(ix,iy)));
    held=sprOk(e)?{e,x:sx,y:by-10*z+bob,rot,flip,sc:shape==='side'?L:1,sc2:1,behind:shape==='up'}:'proc';
    if(held!=='proc'&&u.muz>0){const tl=(GUNS[u.gun]||GUNS.rifle).tip||13;tip=[sx+Math.cos(u.gA)*tl*L*z,by-10*z+bob+Math.sin(u.gA)*tl*L*z];}
  }
  const dBody=()=>{sprBlit(eb,sx,by,z,false);if(u.mil)sprBlitTint(et,sx,by,z,'#222',false);   // 자경단: 검은 옷
    else sprBlitTint(et,sx,by,z,u.civ?'#8e8e89':TEAM_COL[u.team],false);
    if(u.arm&&!u.civ){const ab=sprGetX('armor|'+u.arm+'|body'),ah=sprGetX('armor|'+u.arm+'|head');if(sprOk(ab))sprBlit(ab,sx,by,z,false);if(sprOk(ah))sprBlit(ah,sx,by,z,false);}};
  const dHeld=()=>{
    if(held==='proc'){unitHeld(u,sx,by,z,body);return;}
    if(!held)return;
    cx.save();cx.translate(held.x,held.y);cx.rotate(held.rot);cx.scale(held.flip?-held.sc:held.sc,held.sc2||held.sc);
    const b=sprBkt(z),bm=sprRaster(held.e,b),k=z/b;cx.drawImage(bm,held.e.x*z,held.e.y*z,bm.width*k,bm.height*k);cx.restore();
    if(tip){cx.fillStyle='#ffd76a';cx.beginPath();cx.arc(tip[0],tip[1],3.5*z,0,6.3);cx.fill();}
  };
  if(held&&held!=='proc'&&held.behind){dHeld();dBody();}else{dBody();dHeld();}
  return true;
}
// ---- 생성기 ----
function sprBakeUnitBody(pose,civ){
  const mv=pose.startsWith('move'),fr=mv?+pose.slice(4):0;
  const u={civ:!!civ,team:0,x:-1,y:-1,face:0,flash:0,muz:0,task:null,state:pose==='fuse'?'fuse':mv?'move':'idle',anim:mv?(fr+.5)/4*6.2832/12:0};
  return sprRecordSplit(()=>unitBodyParts(u,0,0,1,'#fffffe',pose==='gar'),0,0,'#fffffe');
}

// ---- 깃발: 기둥(중립) + 천(팀색 마스크 1장). 펄럭임은 천을 기둥 축 기준으로 세로 기울임(skewY)해서 만든다 ----
function flagSprite(f){
  if(REC)return false;
  const ep=sprGetX('flag|pole'),ec=sprGetX('flagc|0');
  if(!sprOk(ep)||!sprOk(ec))return true;
  const [sx,sy]=toS(f.x+.5,f.y+.5),z=cam.z,k=Math.sin(G.time*3+f.team)*.1;
  sprBlit(ep,sx,sy,z,false);
  cx.save();cx.translate(sx,sy);cx.transform(1,k,0,1,0,0);sprBlitTint(ec,0,0,z,TEAM_COL[f.team],false);cx.restore();return true;
}
