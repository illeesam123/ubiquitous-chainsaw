// ================================================================
// sim · structures-structs
// 합쳐진 모듈(원래 파일): 59_structs.js, 72_workshop-drone.js
// ================================================================

/* ---- 59_structs.js ---- */
// ================= 구조물 개편 + 강화 트리 =================
// 감시탑 · HESCO(구 기관총좌) · 벙커 · 철조망 · 감시포(구 박격포 진지) · 구급함(구 의무 막사) · 모래주머니.
// 구조물 객체의 o.lv(0~2)가 강화 단계이고, 모래주머니는 1단계(방벽)에서 o.blk=true 로 통행 불가가 된다.
OB.mg.n='HESCO';OB.mortar.n='감시포';OB.medbay.n='구급함';
OB.mortar.slots=0;OB.medbay.beds=1;OB.medbay.slots=0;OB.medbay.staff=0;   // 구급함은 주둔할 수 없는 장애물
const MEDLV=[{beds:1,dur:3,sr:0},{beds:3,dur:5,sr:.15},{beds:5,dur:6,sr:.3}];
const UPT={
  tower:{names:['감시탑','엄폐 감시탑','저격진지'],
    info:['주둔 병사의 무기 성능 +, 날씨와 무관한 사거리 +3, 피격 확률 감소','피해 −20%','날씨와 무관한 사거리 +5, 85% 확률로 즉사 공격'],
    cost:[null,{money:40,wood:12,metal:10},{money:80,wood:14,metal:26}]},
  mg:{names:['HESCO','위장막 초소','방호진지'],
    info:['주둔 병사의 무기 성능 + 명중률 보너스, 받는 피해 −30%(올림)','덤불처럼 숨는다 (사격하면 잠시 드러남)','받는 피해 감소 +50%p (총 −80%, 올림)'],
    cost:[null,{money:45,wood:10,metal:12},{money:95,wood:12,metal:32}]},
  mortar:{names:['감시포','소이포','SAM 터렛'],
    info:['병사 없이 근거리 자동 사격 · 한 번에 한 명 · 속사','발사 속도 크게 감소, 탄착 지점에 불길 생성','지상 공격 불가 · 사거리 +15 · 근처 적 헬기와 구조물을 즉시 파괴'],
    cost:[null,{money:70,metal:24,bullets:30},{money:140,metal:60,bullets:60}]},
  medbay:{names:['구급함','의무 막사','급조 병원'],
    info:['1명씩 치료 · 치료 3초','3명 동시 치료 · 치료 5초 · 아군 자결률 −15%','5명 동시 치료 · 치료 6초 · 아군 자결률 −30%'],
    cost:[null,{money:55,wood:20,metal:10},{money:110,wood:30,metal:24}]},
  sandbag:{names:['모래주머니','방벽'],
    info:['엄폐물 (지나갈 수 있음)','통과할 수 없는 장애물 · 우회해야 함 · 체력 증가'],
    cost:[null,{money:10,wood:6,metal:2}]},
  bunker:{names:['벙커'],info:['주둔 병사들의 무기 성능 평균(올림)이 전원에게 적용 · 받는 피해와 피격 확률 감소'],cost:[null]},
  wire:{names:['철조망'],info:['넘어가는 모든 적에게 큰 체력 피해'],cost:[null]}
};
tipReg('upt',(id,i)=>{const t=UPT[id];i=+i;return {t:t.names[i],stats:t.cost[i]?[['강화 비용',Object.entries(t.cost[i]).filter(e=>e[1]).map(e=>RN[e[0]]+' '+e[1]).join(' · ')]]:[],d:t.info[i]};});
function stLv(o){return o.lv|0;}
function stName(o){const t=UPT[o.type];return t?t.names[Math.min(stLv(o),t.names.length-1)]:OB[o.type].n;}
// ---- 주둔 병사의 화기: 구조물이 병사의 무기 성능을 키워 준다 ----
function garGun(u,o){
  const t=o.type;if(o.natural||(t!=='tower'&&t!=='mg'&&t!=='bunker'))return null;
  const base=gunOf(u),lv=stLv(o),ws=Math.max(.3,weatherSight());
  if(t==='tower'){
    const g=Object.assign({},base);g.dmg=Math.ceil(base.dmg*1.2);g.acc=Math.min(.98,base.acc+.04);
    g.range=base.range+(lv>=2?5:3)/ws;            // findTarget 이 날씨 시야를 곱하므로 보정해 날씨와 무관하게
    if(lv>=2)g.ik=.85;
    return g;
  }
  if(t==='mg'){const g=Object.assign({},base);g.acc=Math.min(.98,base.acc+.1);return g;}
  const L=[];for(const id of o.occ){const q=G.uid.get(id);if(q)L.push(gunOf(q));}
  if(!L.length)return null;
  const av=k=>L.reduce((s,g)=>s+g[k],0)/L.length;
  const g=Object.assign({},base);
  g.dmg=Math.ceil(av('dmg')*1.1);g.range=Math.ceil(av('range'));g.acc=Math.min(.98,av('acc')+.03);g.int=av('int');
  return g;
}
// ---- 피해·피격 감소 ----
function stDmgMul(o){
  if(o.natural)return 1;
  if(o.type==='tower')return stLv(o)>=1?.8:1;
  if(o.type==='mg')return stLv(o)>=2?.2:.7;
  if(o.type==='bunker')return .75;
  return 1;
}
function stMiss(o){return o.natural?0:o.type==='tower'?.2:o.type==='bunker'?.15:0;}
const _hurtS=hurt;
hurt=function(u,dmg,s){
  if(u.gar&&G.obSet.has(u.gar)){const m=stDmgMul(u.gar);if(m<1)dmg=Math.max(1,Math.ceil(dmg*m));}
  return _hurtS(u,dmg,s);
};
const _rhS=resolveHit;
resolveHit=function(s,u,gun){
  if(u.gar&&G.obSet.has(u.gar)&&!VEH[u.type]){const m=stMiss(u.gar);if(m&&Math.random()<m)return;}
  if(gun.ik&&!VEH[u.type]){
    const dist=Math.hypot(s.x-u.x,s.y-u.y),acc=litAcc(gun.acc*(1-.35*dist/Math.max(1,gun.range))*weatherAccuracy(),u);
    if(Math.random()>acc)return;
    if(Math.random()<gun.ik){hurt(u,u.hp+999,s);fxPush({k:'spark',x:u.x,y:u.y,t:0,d:.2});return;}
    gun=Object.assign({},gun,{ik:0});
  }
  return _rhS(s,u,gun);
};
// ---- 위장막 초소: 주둔 병사는 덤불 속처럼 숨는다 ----
const _hidS=hiddenUnit;
hiddenUnit=function(e,ox,oy){
  const o=e.gar;
  if(o&&G.obSet.has(o)&&o.type==='mg'&&stLv(o)>=1&&!(e.reveal>0)){
    if(ox===undefined||Math.hypot(e.x-ox,e.y-oy)>3)return true;
  }
  return _hidS(e,ox,oy);
};
// ---- 구급함: 단계별 자결률 감소 ----
function medReduce(team){let r=0;for(const o of G.obSet)if(o.type==='medbay'&&!o.natural&&o.team===team)r=Math.max(r,MEDLV[stLv(o)].sr);return r;}
const _suiS=suicideUnit;
suicideUnit=function(u,med,sev){if(Math.random()<medReduce(u.team))return;return _suiS(u,med,sev);};
// ---- 소이포: 탄착 지점에 불길 ----
const _miS=mortarImpact;
mortarImpact=function(team,x,y,def){
  _miS(team,x,y,def);
  if(def&&def.fire){G.zones=G.zones||[];G.zones.push({kind:'fire',team,x,y,r:1.7,t:8,tick:.3,seed:Math.random()*9});clearBush(x,y,1.8);}
};
const INC={shell:26,trenchDmg:30,fire:true};
// ---- 감시포 / 소이포 / SAM 터렛 (병사 없이 자동 사격) + 철조망 ----
function turretRange(o){const l=stLv(o);return l===0?8.5:l===1?12:27;}
function heliKill(T,o){
  const h=T.heli;h.state='wait';h.t=0;h.timer=HELI.interval;
  const p=T.pad;if(p){fxPush({k:'boom',x:p.x+1.5,y:p.y+1.5,t:0,d:.8});sfx('boom',p.x+1.5,p.y+1.5);}
  if(G.teams[o.team]===G.teams[0]||T.id===0)toast(T.id===0?'적 SAM 이 보급 헬기를 격추했습니다!':'SAM 터렛이 적 헬기를 격추했습니다');
}
function stepTurrets(dt){
  for(const o of G.obSet){
    if(o.type!=='mortar')continue;
    const T=o.natural?FORT_T:G.teams[o.team];   // 자연 생성(마을·민병대 야영지) 감시포도 탄약 무한으로 쏜다if(!T)continue;
    const lv=stLv(o),cx0=o.x+.5,cy0=o.y+.5;
    o.cd=(o.cd||0)-dt;if(o.cd>0)continue;
    if(lv>=2){   // SAM: 지상 병력은 공격하지 않는다
      if(T.res.bullets<6){o.cd=1;continue;}
      const R=turretRange(o);let done=false;
      for(const E of G.teams){
        if(E.id===o.team||!E.heli||!E.pad||E.heli.state==='wait'||E.heli.delivered||E.heli.state==='leaving')continue;
        if(Math.hypot(E.pad.x+1.5-cx0,E.pad.y+1.5-cy0)<=R){T.res.bullets-=6;o.aim=Math.atan2(E.pad.y+1.5-cy0,E.pad.x+1.5-cx0);o.muz=.25;fxPush({k:'trace',x1:cx0,y1:cy0,x2:E.pad.x+1.5,y2:E.pad.y+1.5,t:0,d:.25});sfx('mortar',cx0,cy0);heliKill(E,o);done=true;break;}
      }
      if(!done&&!o.natural){
        let best=null,bd=1e9;
        for(const q of G.obSet){if(q.natural||isAllyT(q.team,o.team)||q.team<0)continue;const d=Math.hypot(q.x+q.size/2-cx0,q.y+q.size/2-cy0);if(d<=R&&d<bd){bd=d;best=q;}}
        if(best){T.res.bullets-=6;o.aim=Math.atan2(best.y-cy0,best.x-cx0);o.muz=.25;fxPush({k:'trace',x1:cx0,y1:cy0,x2:best.x+.5,y2:best.y+.5,t:0,d:.25});sfx('mortar',cx0,cy0);damageOb(best,best.hp+999);o.cd=12;done=true;}
      }
      if(!done)o.cd=.8;else if(!(o.cd>0))o.cd=6;
      continue;
    }
    if(T.res.bullets<(lv?4:.4)){o.cd=.8;continue;}
    const R=turretRange(o)*weatherSight(),src={x:cx0,y:cy0};
    // 한 번에 한 명: 직전 표적이 유효하면 계속 노린다
    let tg=o.tgt;
    const okT=e=>e&&!e.dead&&!isAllyT(e.team,o.team)&&!e.lay&&e.state!=='crew'&&!inRoof(e)&&!hiddenUnit(e,cx0,cy0)&&Math.hypot(e.x-cx0,e.y-cy0)<=R;
    if(!okT(tg)){
      tg=null;let bd=R*R;
      for(const e of G.units){if(!okT(e))continue;const dx=e.x-cx0,dy=e.y-cy0,d=shotQ(src,e,dx*dx+dy*dy,bd,lv>0);if(d<bd){bd=d;tg=e;}}
      if(!tg)for(const v of G.vehicles){if(v.dead||isAllyT(v.team,o.team))continue;const dx=v.x-cx0,dy=v.y-cy0,d=shotQ(src,v,dx*dx+dy*dy,bd,lv>0);if(d<bd){bd=d;tg=v;}}
      o.tgt=tg;
    }
    if(!tg){o.cd=.4;continue;}
    o.aim=Math.atan2(tg.y-cy0,tg.x-cx0);o.muz=.12;
    if(lv===0){
      T.res.bullets-=.4;o.cd=.42;
      fxPush({k:'trace',x1:cx0,y1:cy0,x2:tg.x,y2:tg.y,t:0,d:.07});sfx('mg',cx0,cy0);
      resolveHit({x:cx0,y:cy0,team:o.team,state:'idle'},tg,{dmg:10,int:.42,range:9,cost:.4,acc:.82});
    }else{
      T.res.bullets-=4;o.cd=5.2*(.9+Math.random()*.2);
      const sc=(1-weatherAccuracy())*2;
      G.shells.push({team:o.team,x:cx0,y:cy0,tx:tg.x+(Math.random()-.5)*sc,ty:tg.y+(Math.random()-.5)*sc,t:0,d:.9,def:INC});
      fxPush({k:'smoke',x:cx0,y:cy0,t:0,d:1.1});sfx('mortar',cx0,cy0);
    }
  }
}
stepMortars=function(dt){
  stepTurrets(dt);
  // 철조망: 넘어가는 적에게 큰 피해 (아군에게는 무해)
  for(const u of G.units){
    if(u.dead||u.lay||u.gar||u.state==='crew'||u.state==='med')continue;
    u.wt=(u.wt||0)-dt;if(u.wt>0)continue;
    const tx=Math.floor(u.x),ty=Math.floor(u.y);if(!inb(tx,ty))continue;
    const o=G.obst[ty*G.w+tx];
    if(o&&o.type==='wire'&&!o.natural&&!isAllyT(o.team,u.team)){
      u.wt=.7;hurt(u,26,null);damageOb(o,14);fxPush({k:'spark',x:u.x,y:u.y,t:0,d:.2});
    }
  }
  for(const v of G.vehicles){
    if(v.dead)continue;v.wt=(v.wt||0)-dt;if(v.wt>0)continue;
    const tx=Math.floor(v.x),ty=Math.floor(v.y);if(!inb(tx,ty))continue;
    const o=G.obst[ty*G.w+tx];
    if(o&&o.type==='wire'&&!o.natural&&!isAllyT(o.team,v.team)){v.wt=.9;damageVehicle(v,12);damageOb(o,20);}
  }
};
// ---- 강화 ----
function stUpgradeErr(o,team){
  const t=UPT[o.type];if(!t||o.natural||o.team!==team)return '강화할 수 없는 구조물입니다';
  const lv=stLv(o);if(lv>=t.names.length-1)return '이미 최종 단계입니다';
  const c=t.cost[lv+1],T=G.teams[team];
  if(!canAfford(T,c))return '자원이 부족합니다';
  if(o.type==='sandbag'){for(const u of G.units)if(!u.dead&&!u.lay&&Math.floor(u.x)===o.x&&Math.floor(u.y)===o.y)return '병사가 위에 있어 방벽으로 바꿀 수 없습니다';}
  return null;
}
function stUpgrade(o,team){
  const er=stUpgradeErr(o,team);if(er)return er;
  const t=UPT[o.type],lv=stLv(o)+1;pay(G.teams[team],t.cost[lv]);
  o.lv=lv;
  if(o.type==='sandbag'){o.blk=true;o.max=Math.round(o.max*2.4);o.hp=Math.round(o.hp+o.max*.4);}
  else if(o.type==='tower'||o.type==='mg'){o.max=Math.round(o.max*1.35);o.hp=Math.min(o.max,o.hp+o.max*.3);}
  fxPush({k:'dust',x:o.x+.5,y:o.y+.5,t:0,d:.6});sfx('toast');
  return null;
}
// 분기 강화(지뢰): 여러 갈래 중 하나로 개조한다. 장애물 종류(o.type) 자체를 바꾼다.
function stBranchErr(o,team,nt){
  const t=UPT[o.type];if(!t||!t.branch||!t.branch.includes(nt)||o.natural||o.team!==team)return '개조할 수 없습니다';
  if(!canAfford(G.teams[team],t.bcost[nt]))return '자원이 부족합니다';
  return null;
}
function stBranch(o,team,nt){
  const er=stBranchErr(o,team,nt);if(er)return er;
  pay(G.teams[team],UPT[o.type].bcost[nt]);
  o.type=nt;o.lv=1;o.max=OB[nt].hp;o.hp=o.max;o._ss=-1;o._se=null;o.pt=0;
  fxPush({k:'dust',x:o.x+o.size/2,y:o.y+o.size/2,t:0,d:.6});sfx('toast');
  return null;
}
// AI: 여유 자원이 있으면 구조물을 강화한다
function stAiUpgrade(T){
  if(T.res.money<160||(T.stAt&&G.time-T.stAt<14))return;
  const L=[];for(const o of G.obSet)if(!o.natural&&o.team===T.id&&UPT[o.type]&&!stUpgradeErr(o,T.id))L.push(o);
  if(!L.length)return;
  T.stAt=G.time;stUpgrade(L[Math.floor(Math.random()*L.length)],T.id);
}
// ---- 강화 메뉴 ----
(function(){
  const am=document.getElementById('armMenu');if(!am)return;
  const st=document.createElement('style');
  st.textContent=`#stMenu{position:absolute;top:56px;right:12px;z-index:26;width:330px;background:var(--panel);border:1px solid var(--line);border-radius:6px;box-shadow:0 8px 28px rgba(0,0,0,.5);padding:10px 12px;font-size:12px;display:flex;flex-direction:column;gap:9px}
#stMenu[hidden]{display:none}#stMenu h3{margin:0;font:600 14px var(--body);display:flex;justify-content:space-between;align-items:center}
#stMenu .hpb{height:5px;background:rgba(255,255,255,.12);border-radius:3px;overflow:hidden}#stMenu .hpb i{display:block;height:100%;background:#7fbf6a}
#stMenu .tree{display:flex;flex-direction:column;gap:0}
#stMenu .nd{border:1px solid var(--line);border-radius:4px;padding:6px 8px;opacity:.55}#stMenu .nd.cur{opacity:1;border-color:var(--accent);background:rgba(217,173,78,.1)}#stMenu .nd.done{opacity:.85}
#stMenu .nd b{display:block;font-size:13px}#stMenu .nd span{color:var(--dim);line-height:1.4}
#stMenu .ln{width:2px;height:8px;background:var(--line);margin:0 auto}
#stMenu .cost{color:var(--dim);font-size:11px;margin-top:3px}`;
  document.head.appendChild(st);
  const m=document.createElement('aside');m.id='stMenu';m.hidden=true;am.parentNode.appendChild(m);
  let cur=null,sig='';
  function costTxt(c){return RK.filter(k=>c[k]).map(k=>RN[k]+' '+c[k]).join(' · ');}
  function render(force){
    if(m.hidden)return;
    if(!G||!cur||!G.obSet.has(cur)){m.hidden=true;return;}
    const o=cur,t=UPT[o.type],lv=stLv(o),T=G.teams[0];
    const s=[o.id,lv,Math.round(o.hp),RK.map(k=>Math.floor(T.res[k])).join()].join('|');
    if(!force&&s===sig)return;sig=s;
    const next=t.names.length-1>lv?t.cost[lv+1]:null,er=next?stUpgradeErr(o,0):null;
    m.innerHTML=`<h3><span>${stName(o)} <small style="color:var(--dim);font-weight:400">${t.names.length>1?`${lv+1}/${t.names.length}단계`:''}</small></span><button class="btn" id="stX" type="button">닫기 ✕</button></h3>
<div class="hpb"><i style="width:${Math.max(0,Math.min(100,o.hp/o.max*100))}%"></i></div>
<div class="tree">${t.names.map((n,i)=>`${i?'<div class="ln"></div>':''}<div class="nd ${i===lv?'cur':i<lv?'done':''}" ${tipAttr('upt:'+o.type+':'+i)}><b>${i<lv?'✔ ':i===lv?'▶ ':''}${n}</b>${i>lv&&t.cost[i]?`<div class="cost">강화 비용: ${costTxt(t.cost[i])}</div>`:''}</div>`).join('')}</div>
${next?`<button class="btn" id="stUp" type="button" ${er?'disabled':''} style="${er?'':'border-color:var(--accent)'}">${t.names[lv+1]}(으)로 강화 · ${costTxt(next)}</button>${er?`<div style="color:#e08a7a">${er}</div>`:''}`:(t.names.length>1?'<div style="color:var(--dim)">최종 단계입니다.</div>':'')}
${t.branch?'<div style="color:var(--dim)">아래 중 하나로 개조합니다 (한 번 고르면 되돌릴 수 없음)</div>'+t.branch.map(b=>{const er2=stBranchErr(o,0,b);return `<button class="btn" data-br="${b}" type="button" ${er2?'disabled':''} ${tipAttr('upt:'+b+':0')} style="${er2?'':'border-color:var(--accent)'}">${UPT[b].names[0]} · ${costTxt(t.bcost[b])}</button><div class="cost" style="margin-top:-4px">${UPT[b].info[0]}</div>`;}).join(''):''}`;
  }
  m.addEventListener('click',e=>{
    if(e.target.id==='stX'){m.hidden=true;return;}
    if(e.target.dataset&&e.target.dataset.br&&G&&cur){const er=stBranch(cur,0,e.target.dataset.br);if(er)toast(er);sig='';render(true);return;}
    if(e.target.id==='stUp'&&G&&cur){const er=stUpgrade(cur,0);if(er)toast(er);sig='';render(true);}
  });
  window.structMenu=function(o){
    if(!UPT[o.type]||BUILDS.includes(tool))return false;
    cur=o;m.hidden=false;if(typeof armMenu==='function')armMenu(false);sig='';render(true);return true;
  };
  setInterval(()=>render(false),300);
  const _am=window.armMenu;window.armMenu=function(v){if(v)m.hidden=true;return _am(v);};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden)m.hidden=true;});
})();
// ---- 강화 단계 표시 (구조물 위 금색 점) ----
{const _dwS=drawWeatherOverlay;drawWeatherOverlay=function(){
  const r=_dwS.apply(this,arguments);
  try{
    const z=cam.z;
    for(const o of G.obSet){
      if(o.natural||!(o.lv>0))continue;
      const [sx,sy]=toS(o.x+o.size/2,o.y+o.size/2);if(sx<-40||sx>W+40||sy<-40||sy>H+40)continue;
      const n=o.lv,oy=sy-(o.type==='tower'?44:o.type==='bunker'?30:24)*z;
      for(let k=0;k<n;k++){cx.beginPath();cx.arc(sx+(k-(n-1)/2)*8*z,oy,3.2*z,0,6.3);cx.fillStyle='#f2c14e';cx.fill();cx.lineWidth=1;cx.strokeStyle='#2a1c06';cx.stroke();}
    }
  }catch(e){}
  return r;
};}

/* ---- 72_workshop-drone.js ---- */
// ================= 공방 · 공예소 · 군수공장 · 폭발 드론 =================
const WS={
  names:['공방','공예소','군수공장'],
  batches:[6,10,14],
  upgrade:[null,{metal:70,wood:40},{metal:110,wood:80}],
  recipes:{
    weapon:{
      sling:{wood:3},pistol:{metal:4},assault:{metal:9,wood:2},sniper:{metal:14,wood:3},lmg:{metal:18,wood:4},at:{metal:15,wood:4}
    },
    armor:{wood:{wood:10},plate:{metal:14,wood:1},stone:{metal:15,wood:6}},
    exp:{smoke:{metal:1,wood:3},flash:{metal:3},molotov:{metal:1,wood:4},frag:{metal:4,wood:1}},
    drone:{}
  },
  time:{weapon:1.5,armor:1.5,exp:1,drone:3}
};
const WS_IMG=new Image(),DRONE_IMG=new Image();
WS_IMG.src='assets/sprites/workshop.svg';DRONE_IMG.src='assets/sprites/drone.svg';
function wsTier(o){return Math.max(0,Math.min(2,o.tier|0));}
function wsName(o){return WS.names[wsTier(o)];}
function wsRecipe(kind,item,n,tier){
  const base=WS.recipes[kind]&&WS.recipes[kind][item];if(!base)return null;
  const cost={};for(const k in base)cost[k]=Math.ceil(base[k]*(1-.1*tier))*n;return cost;
}
function wsCostText(cost){
  return Object.entries(cost||{}).map(([k,v])=>RN[k]+' '+v).join(' · ')||'재료 없음';
}
function wsUpgradeCost(tier){return WS.upgrade[tier+1]||null;}
function wsCanUpgrade(o,T){const c=wsUpgradeCost(wsTier(o));return !!c&&canAfford(T,c);}
function wsUpgrade(o,quiet){
  if(!G.obSet.has(o)||o.type!=='workshop'||wsTier(o)>=2)return false;
  const T=G.teams[o.team],c=wsUpgradeCost(wsTier(o));
  if(!canAfford(T,c)){if(!quiet&&o.team===0)toast('강화 재료가 부족합니다 · '+wsCostText(c));return false;}
  pay(T,c);o.tier=wsTier(o)+1;
  fxPush({k:'chip',x:o.x+1,y:o.y+1,t:0,d:.8,kind:'heal'});
  if(!quiet&&o.team===0)toast(wsName(o)+' 강화 완료 · 제작 '+WS.batches[o.tier]+'인분 · 단가 −10%');
  return true;
}
function wsArmoryCapacity(T,n){
  if(!armories(T.id).length)return false;
  return n<=armFree(T.id)-pendingExp(T);
}
function wsQueue(o,kind,item,n,quiet){
  if(!G.obSet.has(o)||o.type!=='workshop')return '공방을 찾을 수 없습니다';
  const T=G.teams[o.team];n=Math.floor(+n||1);
  if(kind==='drone')return '드론은 건설 시설의 차량 목록에서 제작하세요';
  if(o.job)return '현재 제작이 진행 중입니다';
  if(n<1||n>WS.batches[wsTier(o)])return '이 단계에서 제작할 수 있는 양을 초과했습니다';
  const cost=wsRecipe(kind,item,n,wsTier(o));if(!cost)return '지원하지 않는 제작 품목입니다';
  if(kind!=='drone'&&!armories(T.id))return '완성품을 넣을 무기고가 필요합니다';
  if(kind==='exp'&&!wsArmoryCapacity(T,n))return '무기고 저장 공간이 부족합니다';
  if(!canAfford(T,cost))return '금속 또는 목재가 부족합니다';
  pay(T,cost);
  const duration=wsDuration(kind,n);
  o.job={kind,item,n,cost,elapsed:0,duration};
  if(!quiet&&T.id===0)wsPanelRender(o);
  return null;
}
function wsStore(o,j){
  const T=G.teams[o.team];
  if(j.kind==='weapon')wst(T)[j.item]=(wst(T)[j.item]||0)+j.n;
  else if(j.kind==='armor')ast(T)[j.item]=(ast(T)[j.item]||0)+j.n;
  else if(j.kind==='exp'){
    let left=j.n;for(const a of armories(T.id)){const st=armStock(a);while(left>0&&armTotal(a)<ARM.cap){st[j.item]++;left--;}}
    if(left){for(const k in j.cost)T.res[k]+=Math.floor(j.cost[k]*left/j.n);}
  }else if(j.kind==='drone'){
    let spawned=false;
    for(let r=1;r<=6&&!spawned;r++){
      let made=false;
      for(let dy=-r;dy<=r&&!made;dy++)for(let dx=-r;dx<=r&&!made;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
        const x=o.x+1+dx,y=o.y+1+dy;if(!inb(x,y))continue;
        const v=addVehicle('drone',x+.5,y+.5,T.id);
        if(v){v.homeWorkshop=o.id;made=true;}
      }
      if(made)spawned=true;
    }
    if(!spawned){
      for(const k in j.cost)T.res[k]+=j.cost[k];
      if(T.id===0)toast('드론을 배치할 공간이 없습니다 · 재료를 돌려받았습니다');
      return false;
    }
  }
  if(T.id===0){const label=j.kind==='weapon'?WEAP[j.item].n:j.kind==='armor'?ARMOR[j.item].n:j.kind==='exp'?EXP[j.item].n:'폭발 드론';
    toast(j.kind==='drone'?'드론 제작 완료 · 목표를 탐색합니다':label+' 제작 완료 ×'+j.n+' · 무기고 입고');}
  return true;
}
function wsStep(dt){
  if(!G)return;
  for(const o of G.obSet){
    if(o.type!=='workshop'||!o.job)continue;
    const j=o.job;j.elapsed=Math.min(j.duration,j.elapsed+dt);
    if(j.elapsed>=j.duration){o.job=null;wsStore(o,j);if(wsPanelId===o.id)wsPanelRender(o);}
  }
  if(wsPanelId!==null){
    wsUiTick-=dt;if(wsUiTick<=0){wsUiTick=.2;const o=G.obSet&&[...G.obSet].find(q=>q.id===wsPanelId);if(o)wsPanelProgress(o);else wsClose();}
  }
  for(const z of G.zones||[]){
    if(!z.drone||z.t<=0)continue;z.droneTick=(z.droneTick||0)-dt;
    if(z.droneTick>0)continue;z.droneTick=.55;
    for(const o of [...G.obSet])if((o.natural||o.team!==z.team)&&Math.hypot(o.x+o.size/2-z.x,o.y+o.size/2-z.y)<=z.r)damageOb(o,11);
  }
}
function wsDroneTarget(v){
  let best=null,bd=1e9;
  const take=(kind,e,x,y)=>{
    const d=Math.hypot(x-v.x,y-v.y);if(d<bd){bd=d;best={kind,e};}
  };
  for(const o of G.obSet)if(o.natural||o.team!==v.team)if(o.type!=='workshop')take('ob',o,o.x+o.size/2,o.y+o.size/2);
  for(const u of G.units)if(!u.dead&&u.state!=='crew'&&!isAllyT(u.team,v.team)&&!u.lay)take('unit',u,u.x,u.y);
  for(const c of G.civs||[])if(c.mil&&!c.dead)take('civ',c,c.x,c.y);
  for(const q of G.vehicles)if(q!==v&&!q.dead&&!isAllyT(q.team,v.team))take('vehicle',q,q.x,q.y);
  return best;
}
function wsDroneBlast(v){
  if(!v||v._wsBlast)return;v._wsBlast=true;v.dead=true;v.hp=0;v.state='idle';v.path=[];
  const x=v.x,y=v.y,r=2.25;
  for(const o of [...G.obSet])if((o.natural||o.team!==v.team)&&Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y)<=r)damageOb(o,155*(1-.5*Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y)/r));
  for(const u of G.units)if(!u.dead&&u.state!=='crew'&&!isAllyT(u.team,v.team)){const d=Math.hypot(u.x-x,u.y-y);if(d<=r)hurt(u,115*(1-.55*d/r),v);}
  for(const c of G.civs||[])if(c.mil&&!c.dead){const d=Math.hypot(c.x-x,c.y-y);if(d<=r)hurt(c,115*(1-.55*d/r),v);}
  for(const q of [...G.vehicles])if(q!==v&&!q.dead&&!isAllyT(q.team,v.team)){const d=Math.hypot(q.x-x,q.y-y);if(d<=r)damageVehicle(q,125*(1-.5*d/r),v);}
  G.zones=G.zones||[];G.zones.push({kind:'fire',team:v.team,x,y,r:1.65,t:6,tick:.3,drone:true});
  clearBush(x,y,2);fxPush({k:'boom',x,y,t:0,d:.7});fxPush({k:'smoke',x,y,t:0,d:1});sfx('boom',x,y);
}
function wsStepDrones(dt){
  if(!G||!G.vehicles)return;
  for(const v of G.vehicles){
    if(v.type!=='drone'||v.dead)continue;
    v.anim+=dt;v.alt=.55;v.droneSense=(v.droneSense||0)-dt;
    let tx=null,ty=null;
    if(v.droneDest){
      tx=v.droneDest.x;ty=v.droneDest.y;
    }else continue;   // 목적지(클릭·AI 지정)가 없으면 제자리에서 대기한다 — 스스로 가장 가까운 목표로 날아가지 않는다
    const dx=tx-v.x,dy=ty-v.y,d=Math.hypot(dx,dy);
    if(d<=.14){v.x=tx;v.y=ty;wsDroneBlast(v);continue;}
    const step=VEH.drone.speed*weatherSpeed()*dt,move=Math.min(step,d),nx=v.x+dx/d*move,ny=v.y+dy/d*move;
    if(!inb(Math.floor(nx),Math.floor(ny))){wsDroneBlast(v);continue;}
    v.face=Math.atan2(dy,dx);v.x=nx;v.y=ny;
    if(Math.random()<dt*2.5)fxPush({k:'dust',x:v.x,y:v.y,t:0,d:.35,kind:'vehicle'});
  }
}
const _stepVehiclesWS=stepVehicles;
stepVehicles=function(dt){_stepVehiclesWS(dt);wsStepDrones(dt);wsStep(dt);};
const _damageVehicleWS=damageVehicle;
damageVehicle=function(v,dmg,shooter){_damageVehicleWS(v,dmg,shooter);if(v&&v.type==='drone'&&v.dead)wsDroneBlast(v);};
const _issueWorkWS=issueWork;
issueWork=function(team,kind,tiles,type,n,pool){if(kind==='build'&&type==='workshop')n=1;return _issueWorkWS(team,kind,tiles,type,n,pool);};
// ---- SVG 건물·드론 그리기 ----
function wsDrawBuilding(o){
  const z=cam.z,[sx,sy]=toS(o.x+1,o.y+1),t=wsTier(o);
  const e=sprGetX('workshop|'+t),m=sprGetX('workshopt|'+t);
  if(sprOk(e)){sprBlit(e,sx,sy,z,false);if(sprOk(m))sprBlitTint(m,sx,sy,z,o.team>=0?TEAM_COL[o.team]:'#888',false);
    if(o.fl>0){cx.globalAlpha=.35;cx.fillStyle='#fff';cx.beginPath();cx.ellipse(sx,sy-18*z,46*z,30*z,0,0,6.3);cx.fill();cx.globalAlpha=1;}}
  if(o.job){cx.fillStyle='rgba(0,0,0,.65)';cx.fillRect(sx-22*z,sy+5*z,44*z,4*z);cx.fillStyle='#d9ad4e';cx.fillRect(sx-22*z,sy+5*z,44*z*o.job.elapsed/o.job.duration,4*z);}
}
const _drawObFullWS=drawObFull;
drawObFull=function(o){if(o.type==='workshop')return wsDrawBuilding(o);return _drawObFullWS(o);};
const _drawVehicleWS=drawVehicle;
drawVehicle=function(v){
  if(v.type!=='drone')return _drawVehicleWS(v);
  const z=cam.z,[sx,sy]=toS(v.x,v.y),bob=Math.sin((v.anim||0)*7)*2*z;
  shadowEll(sx,sy+3*z,18*z,8*z,.28);
  if(DRONE_IMG.complete&&DRONE_IMG.naturalWidth)cx.drawImage(DRONE_IMG,sx-26*z,sy-34*z+bob,52*z,38*z);
  else{cx.fillStyle='#667a6e';cx.beginPath();cx.ellipse(sx,sy-15*z+bob,15*z,7*z,0,0,6.3);cx.fill();cx.strokeStyle='#20291f';cx.lineWidth=2*z;cx.beginPath();cx.moveTo(sx-26*z,sy-22*z+bob);cx.lineTo(sx+26*z,sy-22*z+bob);cx.moveTo(sx,sy-21*z+bob);cx.lineTo(sx,sy-33*z+bob);cx.stroke();}
  if(v.sel){cx.strokeStyle='#7dff7d';cx.lineWidth=1.5*z;cx.beginPath();cx.ellipse(sx,sy+2*z,25*z,12*z,0,0,6.3);cx.stroke();}
};
const _objClickWS=objClick;
objClick=function(o){if(o&&o.type==='workshop'&&!o.natural&&o.team===0&&tool!=='demo'){wsPanelOpen(o);return true;}return _objClickWS(o);};
// ---- 제작 창 ----
let wsPanelId=null,wsUiTick=0;
const WS_KINDS={weapon:'총기',armor:'방어구',exp:'투척물'};
let wsSel={kind:'weapon',item:null,n:1};
function wsItemName(kind,k){return kind==='weapon'?WEAP[k].n:kind==='armor'?ARMOR[k].n:kind==='exp'?EXP[k].n:'폭발 드론';}
function wsItemCol(kind,k){return kind==='weapon'?WEAP[k].col:kind==='armor'?ARMOR[k].col:kind==='exp'?EXP[k].col:'#aaa';}
function wsStockOf(T,kind,k){return kind==='weapon'?(wst(T)[k]|0):kind==='armor'?(ast(T)[k]|0):armories(T.id).reduce((a,o)=>a+(armStock(o)[k]|0),0);}
// 제작 시간: 수량이 늘수록 개당 시간이 조금씩 길어진다(개당 +4%씩, 최대 +40%)
function wsDuration(kind,n){return WS.time[kind]*n*(1+Math.min(.4,.04*(n-1)));}
function wsMakePanel(){
  let m=document.getElementById('wsPanel');if(m)return m;
  const st=document.createElement('style');
  st.textContent=`#wsPanel{position:absolute;top:56px;right:12px;z-index:27;width:400px;max-height:calc(100% - 80px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:6px;box-shadow:0 8px 28px rgba(0,0,0,.5);padding:10px 12px;font-size:12px;display:flex;flex-direction:column;gap:8px}
#wsPanel[hidden]{display:none}#wsPanel h3{margin:0;font:600 13px var(--body);display:flex;justify-content:space-between;align-items:center}
#wsPanel table{width:100%;border-collapse:collapse}#wsPanel td,#wsPanel th{padding:3px 4px;text-align:left;border-bottom:1px solid var(--line)}#wsPanel th{color:var(--dim);font-weight:600}
#wsPanel tr.pick{background:rgba(217,173,78,.14)}#wsPanel tbody tr{cursor:pointer}#wsPanel tbody tr:hover{background:rgba(255,255,255,.05)}
#wsPanel input[type=number]{background:var(--bg);border:1px solid var(--line);color:var(--fg);padding:3px 6px}#wsPanel .rw{display:flex;gap:6px;align-items:center}#wsPanel .tabs{display:flex;gap:6px}#wsPanel .tabs .btn{flex:1}#wsPanel input{min-width:0}
#wsPanel .bar{height:6px;background:#111;border-radius:3px;overflow:hidden;margin-top:5px}#wsPanel .bar i{display:block;height:100%;background:var(--accent)}
#wsPanel .sum{padding:6px 8px;background:var(--panel2);border:1px solid var(--line);border-radius:3px;line-height:1.6}`;
  document.head.appendChild(st);
  m=document.createElement('aside');m.id='wsPanel';m.hidden=true;
  m.innerHTML=`<h3><span id="wsTitle">🔧 공방</span><button class="btn" id="wsClose" type="button">닫기 ✕</button></h3>
<div id="wsSubtitle" style="color:var(--dim)"></div><div id="wsUpgradeBox"></div>
<div class="tabs" id="wsTabs">${Object.keys(WS_KINDS).map(k=>`<button class="btn" type="button" data-kind="${k}">${WS_KINDS[k]}</button>`).join('')}</div>
<table><thead><tr><th>품목</th><th>재고</th><th>단가</th><th>시간</th></tr></thead><tbody id="wsTab"></tbody></table>
<div><div class="rw"><label>수량 <input type="number" id="wsN" min="1" value="1" style="width:64px"></label><span id="wsMax" style="color:var(--dim)"></span></div>
<div class="rw" style="margin-top:6px">${[-10,-5,-1,1,5,10].map(n=>`<button class="btn" type="button" data-qty="${n}" style="flex:1">${n>0?'+':''}${n}</button>`).join('')}</div></div>
<div class="sum" id="wsSum"></div><button class="btn on" id="wsCraft" type="button">제작 시작</button>
<div id="wsJob"></div><div id="wsStock" style="color:var(--dim)"></div>`;
  $('stage').appendChild(m);
  m.addEventListener('click',e=>{
    const o=wsPanelObj();if(!o)return;
    if(e.target.id==='wsClose'){wsClose();return;}
    const k=e.target.closest('button[data-kind]');if(k){wsSel.kind=k.dataset.kind;wsSel.item=null;wsPanelRender(o);return;}
    const tr=e.target.closest('tr[data-item]');if(tr){wsSel.item=tr.dataset.item;wsPanelRender(o);return;}
    const q=e.target.closest('button[data-qty]');if(q){const mx=WS.batches[wsTier(o)];$('wsN').value=Math.max(1,Math.min(mx,(+$('wsN').value|0)+(+q.dataset.qty)));wsPanelCost();return;}
    if(e.target.closest('[data-upgrade]')){wsUpgrade(o,false);wsPanelRender(o);return;}
    if(e.target.id==='wsCraft'){const er=wsQueue(o,wsSel.kind,wsSel.item,+$('wsN').value);if(er)toast(er);else wsPanelRender(o);}
  });
  m.addEventListener('input',e=>{if(e.target.id==='wsN')wsPanelCost();});
  return m;
}
function wsPanelObj(){return wsPanelId===null||!G?null:[...G.obSet].find(o=>o.id===wsPanelId)||null;}
function wsPanelOpen(o){wsPanelId=o.id;if(typeof armMenu==='function')armMenu(false);const e=wsMakePanel();e.hidden=false;wsPanelRender(o);}
function wsClose(){const e=document.getElementById('wsPanel');if(e)e.hidden=true;wsPanelId=null;}
function wsPanelRender(o){
  if(!o)return wsClose();const e=wsMakePanel(),tier=wsTier(o),T=G.teams[o.team],kind=wsSel.kind,list=Object.keys(WS.recipes[kind]||{});
  if(!list.includes(wsSel.item))wsSel.item=list[0];
  e.querySelector('#wsTitle').textContent='🔧 '+wsName(o);
  e.querySelector('#wsSubtitle').textContent='제작 상한 '+WS.batches[tier]+'개 · 재료 단가 '+Math.round((1-.1*tier)*100)+'% · 완성품은 무기고에 입고';
  const uc=wsUpgradeCost(tier);
  e.querySelector('#wsUpgradeBox').innerHTML=uc?'<button data-upgrade class="btn" type="button" style="width:100%">강화: '+WS.names[tier+1]+' · '+wsCostText(uc)+'</button>':'<div style="color:var(--accent)">최종 단계 · 차량 목록에서 폭발 드론 해금</div>';
  e.querySelectorAll('#wsTabs .btn').forEach(b=>b.classList.toggle('on',b.dataset.kind===kind));
  e.querySelector('#wsTab').innerHTML=list.map(k=>`<tr data-item="${k}" class="${k===wsSel.item?'pick':''}"><td><b style="color:${wsItemCol(kind,k)}">${wsItemName(kind,k)}</b></td><td>${wsStockOf(T,kind,k)}</td><td style="color:var(--dim);font-size:11px">${wsCostText(wsRecipe(kind,k,1,tier))}</td><td>${WS.time[kind]}초</td></tr>`).join('');
  e.querySelector('#wsMax').textContent='최대 '+WS.batches[tier]+'개';
  const inp=e.querySelector('#wsN');inp.max=WS.batches[tier];if(+inp.value>WS.batches[tier])inp.value=WS.batches[tier];if(+inp.value<1)inp.value=1;
  e.querySelector('#wsStock').textContent=(armories(T.id).length?'무기고 연결됨':'무기고 없음 · 먼저 무기고를 건설하세요')+(o.job?' · 제작 중':'');
  wsPanelCost();wsPanelProgress(o);
}
function wsPanelCost(){
  const o=wsPanelObj();if(!o)return;const e=wsMakePanel(),kind=wsSel.kind,n=Math.max(1,+e.querySelector('#wsN').value|0),T=G.teams[o.team];
  const cost=wsRecipe(kind,wsSel.item,n,wsTier(o)),enough=cost&&canAfford(T,cost),dur=wsDuration(kind,n);
  e.querySelector('#wsSum').innerHTML=`<b>${wsSel.item?wsItemName(kind,wsSel.item):'-'} ×${n}</b><br>재료 ${cost?wsCostText(cost):'-'}<br>소요 <b>${dur.toFixed(1)}초</b> <span style="color:var(--dim)">(개당 ${(dur/n).toFixed(2)}초 · 수량이 많을수록 길어짐)</span><span style="float:right;color:${enough?'var(--good)':'var(--danger)'}">${enough?'제작 가능':'재료 부족'}</span>`;
  e.querySelector('#wsCraft').disabled=!!o.job||!enough||!armories(T.id).length;
}
function wsPanelProgress(o){
  const e=document.getElementById('wsPanel');if(!e||e.hidden)return;
  const box=e.querySelector('#wsJob');
  if(!o.job){box.innerHTML='';wsPanelCost();return;}
  const j=o.job,p=Math.min(1,j.elapsed/j.duration);
  box.innerHTML=`<div class="sum"><b>제작 중</b> · ${wsItemName(j.kind,j.item)} ×${j.n}<br>${Math.floor(p*100)}% · 남은 ${Math.max(0,j.duration-j.elapsed).toFixed(1)}초<div class="bar"><i style="width:${Math.floor(p*100)}%"></i></div></div>`;
  e.querySelector('#wsCraft').disabled=true;
}
// ---- AI: 공방 건설·강화·장비 제작·드론 운용 ----
function wsAiBuild(T,free){
  if(free.length<1||T.trench.length<1||!canAfford(T,OB.workshop.cost))return false;
  const seen=new Set();
  for(const ti of T.trench){
    if(G.trench[ti]!==T.id+1)continue;
    const tx=ti%G.w,ty=(ti/G.w)|0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const x=tx+dx,y=ty+dy,k=y*G.w+x;if(seen.has(k))continue;seen.add(k);
      if(!inb(x,y)||G.trench[k]===T.id+1||taskCheck(T.id,'build',x,y,'workshop'))continue;
      const q=getTask(T.id,'build',x,y,'workshop',true);if(q){orderTasks([free[0]],[q]);return true;}
    }
  }
  return false;
}
function aiPartWorkshop(T,dt){
  if(!T.ai||!T.flag||T.dead||G.phase!=='play')return;
  T.ai.wsT=(T.ai.wsT||0)-dt;if(T.ai.wsT>0)return;T.ai.wsT=8.5;
  let os=[...G.obSet].filter(o=>o.type==='workshop'&&!o.natural&&o.team===T.id);
  if(!os.length){
    if([...G.tasks.values()].some(q=>q.kind==='build'&&q.type==='workshop'&&q.team===T.id))return;
    wsAiBuild(T,aiFreeUnits(T));return;
  }
  const o=os[0],free=aiFreeUnits(T),target=T.ai.persona==='swarm'?0:Math.min(2,Math.ceil((G.cfg.soldiers||18)/24));
  if(wsTier(o)<2&&wsUpgrade(o,true))return;
  const droneCount=G.vehicles.filter(v=>v.type==='drone'&&v.team===T.id&&!v.dead).length;
  if(wsTier(o)>=2&&droneCount<target&&T.res.metal>=OB.drone.cost.metal&&!o.job){wsAiDroneBuild(T,free);return;}
  if(armories(T.id).length&&!o.job&&!(T.ai.persona==='swarm'&&wsTier(o)>=2)){
    const stock=wst(T),want=Math.max(3,Math.floor(popOf(T.id)*.22));
    if((stock.assault||0)<want&&T.res.metal>30&&T.res.wood>12){wsQueue(o,'weapon','assault',Math.min(WS.batches[wsTier(o)],Math.max(1,want-(stock.assault||0)),5),true);return;}
    const astock=ast(T);
    if(aCount(T.id,'none')>4&&astock.wood>0&&!(T.aswaps||[]).some(s=>s.left>0||s.fly>0))armSwapAdd(T.id,'none','wood',Math.min(aCount(T.id,'none'),astock.wood));
    if(armFree(T.id)-pendingExp(T)>=2&&T.res.metal>14&&T.res.wood>5&&pendingExp(T)<5)wsQueue(o,'exp','frag',Math.min(3,armFree(T.id)-pendingExp(T)),true);
  }
}
if(typeof aiPart==='function'&&typeof AILOAD==='object'){
  aiPart('workshop',{name:'공방·드론 운용',desc:'공방·공예소·군수공장을 건설·강화하고 총기·방어구·폭발 드론을 제작한다.',run:aiPartWorkshop,every:8.5,blockable:true});
  for(const m of ['normal','reclaim'])if(AILOAD[m]&&!AILOAD[m].includes('workshop'))AILOAD[m].push('workshop');
}
// SVG workshop icon for the dynamic build drawer
const _facilityIconWS=facilityIcon;
facilityIcon=function(type){
  const img=(f,x,w)=>`<svg viewBox="0 0 96 50" role="img" aria-label="${OB[type].n}"><rect x="1" y="1" width="94" height="48" rx="3" fill="#171a12"/><image href="assets/sprites/${f}" x="${x}" y="1" width="${w}" height="48" preserveAspectRatio="xMidYMid meet"/></svg>`;
  const side=sh=>`<svg viewBox="0 0 96 50" role="img" aria-label="${OB[type].n}"><rect x="1" y="1" width="94" height="48" rx="3" fill="#171a12"/>${sh}</svg>`;
  // 다른 건축물 아이콘처럼 측면형으로 단순화한 그림
  if(type==='workshop')return side('<path d="M60 20V7h8v16" fill="#5e6350" stroke="#c4b68b" stroke-width="2"/><path d="M10 43V25l14-12 14 12 14-12 14 12 6-5v23z" fill="#74684f" stroke="#d5c493" stroke-width="3" stroke-linejoin="round"/><rect x="40" y="29" width="16" height="14" fill="#292a22"/><path d="M40 29h16" stroke="#d9ad4e" stroke-width="2"/><rect x="16" y="30" width="10" height="7" fill="#e7dfcf"/><path d="M21 30v7M16 33.5h10" stroke="#5e6350" stroke-width="1.5"/><g transform="translate(76 34)" fill="#bd7445" stroke="#7a4a2a" stroke-width="1.5"><circle r="5"/><circle r="1.8" fill="#171a12" stroke="none"/><path d="M0-7v3M0 4v3M-7 0h3M4 0h3M-5-5l2 2M3 3l2 2M5-5l-2 2M-3 3l-2 2" stroke="#bd7445" stroke-width="2"/></g><path d="M6 44h84" stroke="#d9ad4e" stroke-width="2"/>');
  if(type==='drone')return side('<path d="M38 28h20l6 6H32z" fill="#aab09b" stroke="#6c7366" stroke-width="2" stroke-linejoin="round"/><path d="M44 28v-6h8v6" fill="#7e8574" stroke="#6c7366" stroke-width="2"/><path d="M14 18h26M56 18h26" stroke="#cfd3c0" stroke-width="3" stroke-linecap="round"/><path d="M27 18v4M69 18v4M32 34l-8 4M64 34l8 4" stroke="#6c7366" stroke-width="2"/><circle cx="48" cy="34" r="2.5" fill="#d9483b"/>');
  return _facilityIconWS(type);
};

// 기존 OB 툴팁 등록을 보존하고 공방 설명만 확장한다.
const _tipObWS=TIPREG.ob;
tipReg('ob',(id,...args)=>id==='workshop'?{t:'공방',stats:[['크기','2×2'],['주둔','불가'],['건설','병사 1명 · 100 금속'],['해금','공방: 오토바이·트럭 / 공예소: 기관차량·전차 / 군수공장: 헬기·드론'],['강화','공예소 → 군수공장']],d:'총기·방어구·투척물을 금속과 목재로 제작합니다.'}:_tipObWS(id,...args));

window.addEventListener('keydown',e=>{if(e.key==='Escape'&&wsPanelId!==null)wsClose();});

function wsHasFactory(team){
  return !!(G&&G.obSet&&[...G.obSet].some(o=>o.type==='workshop'&&!o.natural&&o.team===team&&wsTier(o)>=2));
}
function wsAiDroneBuild(T,free){
  if(!free.length||!canAfford(T,OB.drone.cost))return false;
  if([...G.tasks.values()].some(q=>q.kind==='build'&&q.type==='drone'&&q.team===T.id))return true;
  const seen=new Set();
  for(const ti of T.trench){
    if(G.trench[ti]!==T.id+1)continue;
    const tx=ti%G.w,ty=(ti/G.w)|0;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      const x=tx+dx,y=ty+dy,k=y*G.w+x;if(seen.has(k))continue;seen.add(k);
      if(!inb(x,y)||taskCheck(T.id,'build',x,y,'drone'))continue;
      const q=getTask(T.id,'build',x,y,'drone',true);if(q){orderTasks([free[0]],[q]);return true;}
    }
  }
  return false;
}
const _orderVehiclesDroneWS=orderVehicles;
orderVehicles=function(list,tx,ty){
  const drones=list.filter(v=>v.type==='drone'&&!v.dead),others=list.filter(v=>v.type!=='drone'&&!v.dead);
  if(others.length)_orderVehiclesDroneWS(others,tx,ty);
  if(!inb(tx,ty))return;
  for(const v of drones){v.path=[];v.state='move';v.target=null;v.droneSense=0;v.droneDest={x:tx+.5,y:ty+.5};}
};
const _taskCheckDroneWS=taskCheck;
taskCheck=function(team,kind,x,y,type){
  if(kind==='build'&&type==='drone'&&!wsHasFactory(team))return '군수공장이 필요합니다';
  return _taskCheckDroneWS(team,kind,x,y,type);
};
const _buildDrawerDroneWS=buildBuildDrawer;
buildBuildDrawer=function(){
  _buildDrawerDroneWS();
  const b=document.querySelector('#buildList .buildCard[data-id="drone"]');if(!b)return;
  const unlocked=wsHasFactory(0),small=b.querySelector('small');
  b.disabled=!unlocked;b.setAttribute('aria-disabled',String(!unlocked));
  if(small&&!unlocked)small.innerHTML+=' <br>🔒 군수공장 필요';
  let st=document.getElementById('wsDroneLockStyle');
  if(!st){st=document.createElement('style');st.id='wsDroneLockStyle';st.textContent='#buildList .buildCard[data-id="drone"]:disabled{opacity:.48;filter:saturate(.45);cursor:not-allowed}';document.head.appendChild(st);}
};
const _stepTurretsDroneWS=stepTurrets;
stepTurrets=function(dt){
  if(G)for(const o of G.obSet){
    if(o.type!=='mortar'||stLv(o)<2)continue;
    const T=o.natural?FORT_T:G.teams[o.team];if(!T||T.res.bullets<6)continue;
    o.cd=(o.cd||0)-dt;if(o.cd>0)continue;
    const cx0=o.x+.5,cy0=o.y+.5,R=turretRange(o);
    let best=null,bd=R;
    for(const v of G.vehicles){
      if(v.type!=='drone'||v.dead||isAllyT(v.team,o.team))continue;
      const d=Math.hypot(v.x-cx0,v.y-cy0);if(d<=bd){bd=d;best=v;}
    }
    if(best){
      T.res.bullets-=6;o.aim=Math.atan2(best.y-cy0,best.x-cx0);o.muz=.25;o.cd=1.55;
      fxPush({k:'trace',x1:cx0,y1:cy0,x2:best.x,y2:best.y,t:0,d:.2});sfx('mortar',cx0,cy0);
      damageVehicle(best,VEH.drone.hp+1,{team:o.team,sam:true});
    }
  }
  _stepTurretsDroneWS(dt);
};
