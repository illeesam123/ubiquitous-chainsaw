// ================= 폭발 드론 개편: 기본 광역피해 제거 · 화염병 탑재 강화 =================
// 기본 드론: 목표에 부딪히면 그 목표 하나에만 피해(광역·화재 없음). 격추당하면 폭발 없이 추락만 한다.
// 화염병 탑재(군수공장에서 팀 단위 강화): 지금까지의 사양(체력·속도·피해량·반경) 그대로, 광역 피해가 폭발 대신 화염병 불길 효과로 터진다.
const DRONE_FIRE_COST={metal:80,wood:40};
function droneArmed(v){return !!(v&&G.teams[v.team]&&G.teams[v.team].droneFire);}
function droneBuyFire(T,quiet){
  if(!T||T.droneFire)return false;
  if(!canAfford(T,DRONE_FIRE_COST)){if(!quiet)toast('화염병 탑재 재료가 부족합니다');return false;}
  pay(T,DRONE_FIRE_COST);T.droneFire=true;
  if(!quiet&&T.id===0)toast('폭발 드론에 화염병을 탑재합니다');
  return true;
}
function droneDirect(v){   // 기본 드론: 가장 가까운 적 하나만 타격
  const x=v.x,y=v.y,R=1.1;let best=null,bd=1e9;
  const take=(kind,e,ex,ey)=>{const d=Math.hypot(ex-x,ey-y);if(d<=R&&d<bd){bd=d;best={kind,e};}};
  for(const o of G.obSet)if((o.natural||o.team!==v.team)&&o.type!=='workshop')take('ob',o,o.x+o.size/2,o.y+o.size/2);
  for(const u of G.units)if(!u.dead&&u.state!=='crew'&&!isAllyT(u.team,v.team)&&!u.lay)take('unit',u,u.x,u.y);
  for(const c of G.civs||[])if(c.mil&&!c.dead)take('civ',c,c.x,c.y);
  for(const q of G.vehicles)if(q!==v&&!q.dead&&!isAllyT(q.team,v.team))take('vehicle',q,q.x,q.y);
  if(!best)return;
  const e=best.e;
  if(best.kind==='ob')damageOb(e,155);else if(best.kind==='vehicle')damageVehicle(e,125,v);else hurt(e,115,v);
}
function droneFireBlast(v){   // 화염병 드론: 기존 광역 피해 + 화염병 불길
  const x=v.x,y=v.y,r=2.25;
  for(const o of [...G.obSet])if((o.natural||o.team!==v.team)&&Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y)<=r)damageOb(o,155*(1-.5*Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y)/r));
  for(const u of G.units)if(!u.dead&&u.state!=='crew'&&!isAllyT(u.team,v.team)){const d=Math.hypot(u.x-x,u.y-y);if(d<=r)hurt(u,115*(1-.55*d/r),v);}
  for(const c of G.civs||[])if(c.mil&&!c.dead){const d=Math.hypot(c.x-x,c.y-y);if(d<=r)hurt(c,115*(1-.55*d/r),v);}
  for(const q of [...G.vehicles])if(q!==v&&!q.dead&&!isAllyT(q.team,v.team)){const d=Math.hypot(q.x-x,q.y-y);if(d<=r)damageVehicle(q,125*(1-.5*d/r),v);}
  G.zones=G.zones||[];
  G.zones.push({kind:'fire',team:v.team,x,y,r:1.9,t:7,tick:.3,seed:Math.random()*9,drone:true});   // 화염병과 같은 불길
  clearBush(x,y,2);fxPush({k:'smoke',x,y,t:0,d:1});sfx('boom',x,y);
}
{const _wb=wsDroneBlast;wsDroneBlast=function(v){
  if(!v||v._wsBlast)return;
  const shot=!!v.dead,armed=droneArmed(v);   // 이미 죽은 채 들어오면 격추
  if(armed){
    v._wsBlast=true;v.dead=true;v.hp=0;v.state='idle';v.path=[];
    droneFireBlast(v);return;
  }
  v._wsBlast=true;v.dead=true;v.hp=0;v.state='idle';v.path=[];
  if(!shot){droneDirect(v);fxPush({k:'boom',x:v.x,y:v.y,t:0,d:.35});sfx('boom',v.x,v.y);}
  else fxPush({k:'smoke',x:v.x,y:v.y,t:0,d:.8});
};}
// 공방 창: 군수공장(3단계)에 화염병 탑재 강화 버튼
{const _wr=wsPanelRender;wsPanelRender=function(o){
  _wr(o);if(!o)return;
  const T=G.teams[o.team],box=document.querySelector('#wsPanel #wsUpgradeBox');if(!box)return;
  let h=box.innerHTML;
  if(wsTier(o)<2)h+='<div style="color:var(--dim);margin-top:4px">🔥 드론 화염병 탑재: 군수공장에서 강화 가능</div>';
  else if(T.droneFire)h+='<div style="color:var(--accent);margin-top:4px">🔥 드론 화염병 탑재 완료 · 광역 피해가 화염병 불길로 터집니다</div>';
  else h+='<button data-dfire class="btn" type="button" style="width:100%;margin-top:4px">🔥 드론 화염병 탑재 · '+wsCostText(DRONE_FIRE_COST)+'</button><div style="color:var(--dim);margin-top:2px">기본 드론은 목표 하나만 타격합니다. 탑재 시 광역 피해가 화염병 불길로 터집니다.</div>';
  box.innerHTML=h;
};}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('#wsPanel [data-dfire]');if(!b||!G)return;
  const o=wsPanelObj();if(!o||wsTier(o)<2)return;
  if(droneBuyFire(G.teams[o.team]))wsPanelRender(o);
});
// 화염병을 단 드론: 몸 아래 작은 병과 불꽃(식별용)
{const _dv=drawVehicle;drawVehicle=function(v){
  _dv(v);
  if(v.type!=='drone'||v.dead||!droneArmed(v))return;
  const z=cam.z,[sx,sy]=toS(v.x,v.y),bob=Math.sin((v.anim||0)*7)*2*z,fl=.8+.2*Math.sin((v.anim||0)*14);
  cx.fillStyle='#8a5a2a';cx.fillRect(sx-2*z,sy-9*z+bob,4*z,6*z);cx.fillStyle='#d94a2a';cx.fillRect(sx-1.2*z,sy-12*z+bob,2.4*z,3*z);
  cx.fillStyle='rgba(255,170,60,'+(.85*fl)+')';cx.beginPath();cx.ellipse(sx,sy-14*z+bob,1.8*z,2.6*z*fl,0,0,6.3);cx.fill();
};}
// AI: 군수공장이 있고 드론을 굴리면 화염병을 탑재한다
{const _su=stAiUpgrade;stAiUpgrade=function(T){
  _su(T);
  if(!T.ai||T.dead||T.droneFire||G.phase!=='play'||G.time<90||(T.ai.dfT&&G.time-T.ai.dfT<6))return;
  T.ai.dfT=G.time;
  if(![...G.obSet].some(o=>o.type==='workshop'&&!o.natural&&o.team===T.id&&wsTier(o)>=2))return;
  if(T.res.metal>=DRONE_FIRE_COST.metal+60&&T.res.wood>=DRONE_FIRE_COST.wood+30)droneBuyFire(T,true);
};}
