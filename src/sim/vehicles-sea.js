// ================================================================
// 시뮬: 해상 차량 — 뗏목 · 고속정 · 자동함선 · 제트스키
// ================================================================
// 물 칸(G.tt===2)에서만 움직이는 차량. 기존 차량 시스템(제작 작업 · 탑승/하차 · 피해 · 길찾기)을 그대로 쓰고 '배(boat)' 규칙만 더한다.
//  - 제작: 내 참호 근처 해안(물가 칸)의 물 위에 짓는다. 소모 인원(crew)만큼의 병사가 승무원이 되어 배와 함께 움직이고, 0이면 짓는 병사는 그대로 남는다.
//  - 탑승: 병사는 배 바로 옆 물가까지 걸어가 올라타고, 해안에 닿았을 때만 내릴 수 있다(61_transport 의 boatShore).
//  - 속도(병사 SPEED=2.1 기준): 뗏목 ×1.5 · 고속정 ×3 · 자동함선 ×2 · 제트스키 ×3
const SEA={
  raft:    {n:'뗏목',    hp:160,speed:SPEED*1.5,crew:0,seats:3,armor:0},
  speedboat:{n:'고속정',  hp:280,speed:SPEED*3,  crew:1,seats:4,armor:.4},
  autoship:{n:'자동함선', hp:520,speed:SPEED*2,  crew:2,seats:0,armor:.2,range:9,interval:3.4,damage:26,ammo:2,blast:.7,trenchDmg:30,burst:2,gap:.22},
  jetski:  {n:'제트스키', hp:110,speed:SPEED*3,  crew:0,seats:2,armor:0}
};
const SEAIDS=Object.keys(SEA);
OB.raft={n:'뗏목',size:1,build:14,cost:{money:15,wood:40},desc:'통나무를 엮은 뗏목. 소모 인원 0, 3명 탑승, 속도 병사의 1.5배. 파괴돼도 탑승자는 다치지 않고 물가로 밀려납니다. 해안의 물 위에 제작합니다.'};
OB.jetski={n:'제트스키',size:1,build:20,cost:{money:60,metal:20},desc:'소모 인원 0, 2명 탑승, 속도 병사의 3배. 약하지만 빠릅니다. 해안의 물 위에 제작합니다.'};
OB.speedboat={n:'고속정',size:1,build:30,cost:{money:90,wood:20,metal:30},desc:'승무원 1명 소모, 4명 탑승, 속도 병사의 3배, 피해 40% 감소. 탑승자는 창밖으로 사격할 수 있습니다. 해안의 물 위에 제작합니다.'};
OB.autoship={n:'자동함선',size:1,build:46,cost:{money:150,metal:60,bullets:40},desc:'승무원 2명 소모, 수송 불가, 속도 병사의 2배. 사거리 안의 적에게 1×1 폭발탄을 2연사합니다(발당 총알 2). 해안의 물 위에 제작합니다.'};
for(const k of SEAIDS){
  const s=SEA[k];
  VEH[k]={hp:s.hp,speed:s.speed,range:s.range||0,interval:s.interval||0,damage:s.damage||0,ammo:s.ammo||0,blast:s.blast||0,trenchDmg:s.trenchDmg||0,armor:s.armor,crew:s.crew,seats:s.seats,boat:true,paxRange:0,burst:s.burst||0,gap:s.gap||0};
  OBDESC[k]=OB[k].desc;
}
VBOOM.autoship={r:2,u:55,v:70,tr:0,ob:30,cr:0};
BUILDS.splice(BUILDS.indexOf('heli')+1,0,'raft','jetski','speedboat','autoship');
Object.assign(VUNL,{raft:0,jetski:1,speedboat:1,autoship:2});

// ---- 빌드 카드 아이콘 ----
{const _fi=facilityIcon;facilityIcon=function(type){
  const sh={
    raft:'<g stroke="#4a3520" stroke-width="2"><rect x="18" y="14" width="60" height="5" rx="2" fill="#8a6a3c"/><rect x="18" y="21" width="60" height="5" rx="2" fill="#7a5c33"/><rect x="18" y="28" width="60" height="5" rx="2" fill="#8a6a3c"/><rect x="18" y="35" width="60" height="5" rx="2" fill="#7a5c33"/></g><rect x="34" y="10" width="5" height="34" fill="#5b432a"/><rect x="58" y="10" width="5" height="34" fill="#5b432a"/>',
    jetski:'<path d="M14 32c10 8 44 10 66-2l-10-8H30z" fill="#e3e8ec" stroke="#6c7780" stroke-width="2"/><rect x="34" y="20" width="22" height="6" rx="2" fill="#2b2b2b"/><path d="M58 20l8-8" stroke="#c0392b" stroke-width="3"/><path d="M8 40q10 4 20 0t20 0 20 0 20 0" stroke="#8ec9de" stroke-width="2" fill="none"/>',
    speedboat:'<path d="M10 30l54-4 22 8-22 8H18z" fill="#6f7f8a" stroke="#3d4850" stroke-width="2"/><path d="M32 26l10-10h14l8 10z" fill="#4b5a63" stroke="#2c353b" stroke-width="2"/><rect x="42" y="18" width="12" height="6" fill="#9fc7dc"/><rect x="6" y="28" width="8" height="10" fill="#222"/><path d="M8 44q10 4 20 0t20 0 20 0 20 0" stroke="#8ec9de" stroke-width="2" fill="none"/>',
    autoship:'<path d="M8 28h72l8 8-10 8H14z" fill="#6b727a" stroke="#3a4046" stroke-width="2"/><rect x="22" y="14" width="26" height="14" fill="#7c848c" stroke="#3a4046" stroke-width="2"/><rect x="52" y="18" width="16" height="10" rx="2" fill="#555d65" stroke="#2b3035" stroke-width="2"/><path d="M66 21h20M66 25h20" stroke="#23282c" stroke-width="3"/>'
  }[type];
  if(!sh)return _fi(type);
  return `<svg viewBox="0 0 96 50" role="img" aria-label="${OB[type].n}"><rect x="1" y="1" width="94" height="48" rx="3" fill="#10202a"/>${sh}</svg>`;};}

// ---- 자동함선: 사거리 안의 적에게 2연사 (1×1 폭발탄) ----
function seaShoot(v,tx,ty){
  const d=VEH.autoship,scatter=(1-weatherAccuracy())*1.2;
  tx+=(Math.random()-.5)*scatter;ty+=(Math.random()-.5)*scatter;
  v.aim=Math.atan2(ty-v.y,tx-v.x);v.aimT=2.5;v.muz=.14;
  sfx('cannon',v.x,v.y);fxPush({k:'smoke',x:v.x+Math.cos(v.aim)*.7,y:v.y+Math.sin(v.aim)*.7,t:0,d:.9});
  G.shells.push({team:v.team,x:v.x,y:v.y,tx,ty,t:0,d:.4,def:{shell:d.damage,trenchDmg:d.trenchDmg,blast:d.blast,vehicle:true}});
}
function seaTarget(v){
  const d=VEH.autoship;let bd=Math.pow(d.range*weatherSight(),2),best=null;
  for(const u of G.units){if(u.dead||u.state==='crew'||isAllyT(u.team,v.team)||u.lay||inRoof(u)||hiddenUnit(u))continue;const dx=u.x-v.x,dy=u.y-v.y,q=shotQ(v,u,dx*dx+dy*dy,bd);if(q<bd){bd=q;best=u;}}
  for(const e of G.vehicles){if(e.dead||e===v||isAllyT(e.team,v.team)||e.alt>.02)continue;const dx=e.x-v.x,dy=e.y-v.y,q=shotQ(v,e,dx*dx+dy*dy,bd);if(q<bd){bd=q;best=e;}}
  return best;
}
{const _sv=stepVehicles;stepVehicles=function(dt){
  _sv(dt);
  const ws=Math.max(.3,weatherSight());
  for(const v of G.vehicles){
    if(v.dead||!VEH[v.type]||!VEH[v.type].boat)continue;
    const d=VEH[v.type];
    if(v.type==='autoship'){
      if(v.bq>0){
        v.bt-=dt;
        if(v.bt<=0){
          const t=v.btT&&!v.btT.dead?v.btT:null;
          if(t){v.bx=t.x;v.by=t.y;}
          seaShoot(v,v.bx,v.by);v.bq--;v.bt=d.gap;
        }
      }else if(v.cd<=0){
        const t=seaTarget(v),T=G.teams[v.team];
        if(t&&T&&T.res.bullets>=d.ammo*d.burst){
          T.res.bullets-=d.ammo*d.burst;
          seaShoot(v,t.x,t.y);v.bq=d.burst-1;v.bt=d.gap;v.btT=t;v.bx=t.x;v.by=t.y;
          v.cd=d.interval*(.9+Math.random()*.2);
        }else v.cd=.3;
      }
    }else{
      // 탑승자는 창밖으로 사격한다 (달리는 중에는 명중률 -12%)
      const mv=v.state==='move';
      for(const u of vehPax(v)){
        u.x=v.x;u.y=v.y;u.cd=(u.cd||0)-dt;if(u.cd>0)continue;
        const base=gunOf(u),g=Object.assign({},base,{acc:Math.max(.05,base.acc-(mv?.12:0))});
        if(fire(u,g,{x:v.x,y:v.y}))u.cd=base.int*(.9+Math.random()*.2);else u.cd=.35;
      }
    }
  }
};}

// ---- 뗏목 파괴: 탑승자는 추가 피해 없이 가까운 물가로 밀려난다 ----
function raftSpill(v){
  const P=vehPax(v);if(!P.length)return;
  const sh=boatShore(v,null)||null,bx=Math.floor(v.x),by=Math.floor(v.y);
  let k=0;
  for(const u of P){
    let px=v.x,py=v.y;
    if(sh){px=sh[0]+.5+((k%2)?.15:-.15);py=sh[1]+.5+(((k/2)|0)%2?.15:-.15);}
    k++;
    u.x=px;u.y=py;u.state='idle';u.vehicleId=undefined;u.paxOf=undefined;u.path=[];u.wait=.6;u.cd=.5;u.stun=0;
  }
  v.pax=[];
}
{const _dm=damageVehicle;damageVehicle=function(v,dmg,shooter){
  if(!v.dead&&v.type==='raft'&&v.pax&&v.pax.length&&v.hp-dmg*(1-(VEH.raft.armor||0))<=0)raftSpill(v);
  return _dm(v,dmg,shooter);
};}

// ---- 그리기: 절차적 3D 도형을 구워서(GL 엔티티 층) 찍는다 → 안개·비 오버레이 아래에 놓인다 ----
function seaFig(F,x,y,h0,C,tc){
  extrude(F,[[x-.045,y-.045],[x+.045,y-.045],[x+.045,y+.045],[x-.045,y+.045]],h0,h0+9,C('#5f6b3a'),{top:C('#76834a')});
  disc(F,'z',x,y,h0+11,4.2,C('#6e7240'),10);disc(F,'z',x,y,h0+11.4,2.7,C(tc),8);
}
function seaBody(v,flash,team,pn){
  const F=mkFrame(v.x,v.y,v.face),C=c=>flash?'#f6f2de':c,tc=TEAM_COL[team];
  const t=v.type,foam=pts=>poly(pts.map(p=>F.P(p[0]*1.2,p[1]*1.25,0)),'rgba(210,235,245,.16)','rgba(235,248,252,.5)',1);
  if(t==='raft'){
    foam([[-.5,-.4],[.5,-.4],[.5,.4],[-.5,.4]]);
    for(let k=-2;k<=2;k++){const y=k*.13;extrude(F,[[-.42,y-.058],[.42,y-.058],[.42,y+.058],[-.42,y+.058]],1,6,C(k%2?'#7a5c33':'#8a6a3c'),{top:C(k%2?'#8d6f43':'#9f7e4d')});}
    for(const x of [-.24,.2])extrude(F,[[x-.04,-.34],[x+.04,-.34],[x+.04,.34],[x-.04,.34]],6,8,C('#5b432a'),{top:C('#6e5236')});
    wline(F.P(-.4,0,6),F.P(-.4,0,26),'#3b2c1b',1.4);poly([F.P(-.4,0,26),F.P(-.52,0,23),F.P(-.4,0,20)],tc);
    const slots=[[-.12,-.17],[.04,.15],[.24,-.04]];
    for(let i=0;i<Math.min(3,pn);i++)seaFig(F,slots[i][0],slots[i][1],8,C,tc);
  }else if(t==='speedboat'){
    const hull=[[-.55,-.2],[.25,-.2],[.58,-.05],[.58,.05],[.25,.2],[-.55,.2]];
    foam(hull);
    extrude(F,hull,0,9,C('#6f7f8a'),{top:C('#8796a0')});
    extrude(F,[[-.5,-.15],[.22,-.15],[.5,-.04],[.5,.04],[.22,.15],[-.5,.15]],9,10.5,C(tc),{top:C('#b8c2c9')});
    extrude(F,[[-.2,-.13],[.08,-.13],[.16,0],[.08,.13],[-.2,.13]],10.5,19,C('#4b5a63'),{top:C('#9fc7dc')});
    extrude(F,[[-.64,-.06],[-.54,-.06],[-.54,.06],[-.64,.06]],3,15,C('#2b2f33'),{top:C('#444a50')});
    wline(F.P(-.3,.1,19),F.P(-.3,.1,38),'#1d1d19',1.1);poly([F.P(-.3,.1,38),F.P(-.4,.1,35),F.P(-.3,.1,32)],tc);
    const slots=[[-.46,-.09],[-.46,.09],[-.3,-.1],[-.3,.1]];
    for(let i=0;i<Math.min(4,pn);i++)seaFig(F,slots[i][0],slots[i][1],10.5,C,tc);
  }else if(t==='jetski'){
    const hull=[[-.32,-.13],[.2,-.13],[.36,0],[.2,.13],[-.32,.13]];
    foam(hull);
    extrude(F,hull,0,6,C('#e3e8ec'),{top:C('#f6f8fa')});
    extrude(F,[[-.27,-.1],[.18,-.1],[.3,0],[.18,.1],[-.27,.1]],6,7,C(tc),{top:C(tc)});
    extrude(F,[[-.28,-.07],[.0,-.07],[.0,.07],[-.28,.07]],7,10,C('#2b2b2b'),{top:C('#3d3d3d')});
    extrude(F,[[.04,-.06],[.16,-.05],[.16,.05],[.04,.06]],7,14,C(tc),{top:C('#c9d1d6')});
    wline(F.P(.12,-.14,15),F.P(.12,.14,15),'#2b2a26',2);
    for(let i=0;i<Math.min(2,pn);i++)seaFig(F,-.2+i*.12,0,10,C,tc);
  }else{   // autoship
    const hull=[[-.7,-.25],[.4,-.25],[.76,-.08],[.76,.08],[.4,.25],[-.7,.25]];
    foam(hull);
    extrude(F,hull,0,10,C('#6b727a'),{top:C('#838b93')});
    extrude(F,[[-.66,-.2],[.38,-.2],[.7,-.05],[.7,.05],[.38,.2],[-.66,.2]],10,11.5,C(tc),{top:C('#9ba3aa')});
    extrude(F,[[-.5,-.16],[-.05,-.16],[-.05,.16],[-.5,.16]],11.5,25,C('#7c848c'),{top:C('#98a0a8')});
    extrude(F,[[-.46,-.12],[-.1,-.12],[-.1,.12],[-.46,.12]],25,31,C('#555d65'),{top:C('#6a737b')});
    wline(F.P(-.3,0,31),F.P(-.3,0,52),'#1d1d19',1.1);poly([F.P(-.3,0,52),F.P(-.4,0,49),F.P(-.3,0,46)],tc);
    const ta=v.turA!==undefined?v.turA:v.face,T2=mkFrame(v.x+F.c*.3,v.y+F.s*.3,ta),front=visN(T2.N(1,0,0)),rec=v.muz>0?-.03:0;
    disc(T2,'z',0,0,11.5,10,C('#3a4046'),14);
    const gun=()=>{for(const sy of [-.045,.045]){cyl(T2,[.06+rec,sy,19],[.52+rec,sy,19],2.3,'x',C('#2d2c27'),C('#12110f'),10);}
      if(v.muz>0){const p=T2.P(.58+rec,0,19),z=cam.z;cx.fillStyle='#ffd06a';cx.beginPath();cx.arc(p[0],p[1],7*z,0,6.3);cx.fill();cx.fillStyle='#fff7d0';cx.beginPath();cx.arc(p[0],p[1],3.4*z,0,6.3);cx.fill();}};
    if(!front)gun();
    extrude(T2,[[-.12,-.1],[.1,-.1],[.1,.1],[-.12,.1]],11.5,22,C('#6a6e5a'),{top:C('#8a8e78')});
    if(front)gun();
  }
  if(v.hp<v.max*.4&&!v._bake)drawDamageSmoke(v.x,v.y,v.hp<v.max*.2,v.anim);
}
{const _vs=vehSprite;vehSprite=function(v,flash){
  if(!VEH[v.type]||!VEH[v.type].boat)return _vs(v,flash);
  const pn=vehPax(v).length;
  if(!GL.active){
    if(v.type==='autoship'){const tg=(v.aimT>0&&v.aim!==undefined)?v.aim:v.face;if(v.turA===undefined)v.turA=v.face;v.turA+=Math.atan2(Math.sin(tg-v.turA),Math.cos(tg-v.turA))*.2;}
    seaBody(v,flash,v.team,pn);return true;
  }
  const z=cam.z,zb=sprBkt(z),[sx,sy]=toS(v.x,v.y),bob=Math.sin(v.anim*2.2+v.id)*1.1*z,ox=60*zb,oy=82*zb;
  const fq=((Math.round(v.face/(Math.PI/8))%16)+16)%16;
  let tq=fq;
  if(v.type==='autoship'){const tg=(v.aimT>0&&v.aim!==undefined)?v.aim:v.face;tq=((Math.round(tg/(Math.PI/8))%16)+16)%16;}
  const key=['sea',v.type,v.team,fq,tq,v.muz>0?1:0,flash?1:0,pn,zb,VROT].join('|');
  const fk={type:v.type,x:10,y:10,face:fq*Math.PI/8,turA:tq*Math.PI/8,muz:v.muz>0?.1:0,hp:1,max:1,anim:0,flash:0,_bake:true};
  const c=glBake(key,zb,120*zb,110*zb,ox,oy,10,10,()=>{ELK=0;seaBody(fk,flash,v.team,pn);});   // 구울 때는 고도 0 으로 고정(굽는 위치 (10,10)의 지형 높이가 섞이지 않게)
  glPlace(c,sx,sy+bob,ox,oy,z,zb);
  return true;
};}
{const _dv=drawVehicle;drawVehicle=function(v){
  _dv(v);
  const d=VEH[v.type];
  if(d&&d.boat&&d.seats&&(v.sel||vehPax(v).length)){const z=cam.z,[sx,sy]=toS(v.x,v.y);cx.fillStyle='#bfe3ff';cx.font=`${9*z}px sans-serif`;cx.fillText(`탑승 ${vehPax(v).length}/${d.seats}`,sx-18*z,sy+44*z);}
};}
