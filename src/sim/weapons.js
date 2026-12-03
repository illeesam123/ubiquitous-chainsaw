// ================================================================
// 시뮬: 총기·방호구·감시포 자동공격·무기 GL
// 합쳐진 모듈(원래 파일): 57_weapons.js, 57a_armor.js, 91_sentry-target.js, 94_weapon-gl.js
// ================================================================

/* ---- 57_weapons.js ---- */
// ================= 총기 종류 · 무기고 교체 =================
// 무기: 소총(기본) · 새총 · 권총 · 돌격소총 · 저격총 · 경기관총 · 대전차포.
//  - 구매는 헬기(상점)에서 → 팀 무기 재고(T.wst)로 입고. 병사에게는 무기고 메뉴의 '교체 주문'으로 하나씩 바꿔 준다.
//  - mag/reload: 탄창 발수와 재장전 시간(병사별 u.mag/u.rl). wx: 날씨 명중률 지수(0=영향 없음). vdm: 차량 피해 배수. blast: 범위 공격 반경.
const WEAP={
  rifle:{n:'소총',col:'#c9b88a',price:0,dmg:14,int:.95,range:8,cost:.5,acc:.9,desc:'가장 기본적인 소총입니다.'},
  sling:{n:'새총',col:'#c79a5a',price:8,dmg:5,int:1.5,range:4.6,cost:0,acc:.5,desc:'매우 싸고 총알을 소모하지 않습니다. 공격력·명중률·사거리는 기대하기 어렵습니다.'},
  pistol:{n:'권총',col:'#a9b4c0',price:35,dmg:9,int:.45,range:5,cost:.3,acc:.97,mag:11,reload:1.9,desc:'보급형 총기. 11발을 속사하고 재장전합니다. 사거리는 짧지만 명중률이 높습니다.'},
  assault:{n:'돌격소총',col:'#8fb27a',price:80,dmg:9,int:.2,range:8.5,cost:.4,acc:.85,mag:30,reload:3.8,desc:'제식 총기. 30발을 속사하고 재장전합니다. 준수하지만 재장전이 길어 무방비해질 수 있습니다.'},
  sniper:{n:'저격총',col:'#7fb0d8',price:120,dmg:75,int:3.8,range:16,cost:1.5,acc:.8,mag:5,reload:3.2,desc:'방대한 거리를 장악하고 한 방에 체력의 절반을 앗아갑니다. 거리가 멀수록, 비·눈·안개·밤처럼 시야가 나쁠수록 명중률이 떨어집니다.'},
  lmg:{n:'경기관총',col:'#d89a6f',price:150,dmg:8,int:.1,range:11,sup:true,cost:.25,acc:.72,mag:250,reload:8,wx:0,desc:'막대한 포화로 넓은 구역을 제압합니다. 250발 속사 후 재장전. 빗나간 탄이 뒤쪽의 다른 적을 맞힐 수 있고 날씨 영향이 없습니다.'},
  at:{n:'대전차포',col:'#d86f6f',price:140,dmg:70,int:5.5,range:9,cost:4,acc:.85,vdm:5,blast:1.45,desc:'장전이 매우 느리지만 중거리에서 범위 공격. 전차에게 주는 피해는 5배입니다.'}
};
const WEAPK=['rifle','sling','pistol','assault','sniper','lmg','at'],WEAPBUY=WEAPK.slice(1);
tipReg('weap',k=>{const w=WEAP[k],s=[['피해',dmgText(w.dmg,w.blast?w.dmg:0)],['사거리',w.range],['간격',w.int+'초'],['명중',Math.round(w.acc*100)+'%']];if(w.mag)s.push(['탄창',w.mag+'발/재장전 '+w.reload+'초']);if(w.vdm)s.push(['차량',w.vdm+'배']);if(w.blast)s.push(['범위',w.blast+'칸']);if(w.price)s.push(['재료','달러 '+w.price+' / 정']);return {t:w.n,col:w.col,stats:s,d:w.desc};});
Object.assign(GUNS,{
  rifle:{n:'소총',look:'rifle',tip:13},sling:{n:'새총',look:'sling',tip:7},pistol:{n:'권총',look:'pistol',tip:9.5},
  assault:{n:'돌격소총',look:'assault',tip:15},sniper:{n:'저격총',look:'sniper',tip:20},lmg:{n:'경기관총',look:'lmg',tip:15},at:{n:'대전차포',look:'at',tip:16}
});
function gunOf(u){return WEAP[u.gun]||RIFLE;}
function wst(T){return T.wst||(T.wst={sling:0,pistol:0,assault:0,sniper:0,lmg:0,at:0});}
function wCount(team,k){let n=0;for(const u of G.units)if(!u.dead&&!u.paxOf&&!u.vehicleId&&u.state!=='crew'&&u.team===team&&(u.gun||'rifle')===k)n++;return n;}
function wStock(T,k){return k==='rifle'?Infinity:(wst(T)[k]|0);}
// ---- 사격 ----
const _wxA=weatherAccuracy;let WXE=1;
weatherAccuracy=function(){const v=_wxA();return WXE===1?v:Math.pow(v,WXE);};
const _fireW=fire;
fire=function(u,g,o){
  const own=g.mag&&o===u;
  if(own){if(u.rl>0)return false;if(u.mag===undefined||u.mgk!==u.gun){u.mag=g.mag;u.mgk=u.gun;}}
  const ok=_fireW(u,g,o);
  if(ok&&own){u.mag--;if(u.mag<=0){u.rl=g.reload;u.mag=g.mag;}}
  return ok;
};
const _rhW=resolveHit;
resolveHit=function(s,u,gun){
  if(gun.blast){atImpact(s,u,gun);return;}
  if(gun.vdm&&VEH[u.type])gun=Object.assign({},gun,{dmg:gun.dmg*gun.vdm});
  WXE=gun.wx===undefined?1:gun.wx;
  try{_rhW(s,u,gun);}finally{WXE=1;}
};
function atImpact(s,u,g){
  const sc=(1-g.acc*weatherAccuracy())*1.8*(u.state==='move'?1.6:1),a=Math.random()*6.283,r=Math.random()*sc;
  const x=u.x+Math.cos(a)*r,y=u.y+Math.sin(a)*r,R=g.blast,team=s.team;
  for(const q of G.units){
    if(q.dead||isAllyT(q.team,team)||q.state==='crew'||q.lay||inRoof(q))continue;
    const d=Math.hypot(q.x-x,q.y-y);if(d>R)continue;
    let dmg=g.dmg*(1-.6*d/R)*(.9+Math.random()*.2);if(sameTeamTrench(q))dmg*=.7;
    hurt(q,dmg,s);if(q.gar&&G.obSet.has(q.gar))damageOb(q.gar,dmg*.4);
  }
  for(const v of G.vehicles){
    if(v.dead||isAllyT(v.team,team))continue;
    const d=Math.hypot(v.x-x,v.y-y);if(d<=R+.5)damageVehicle(v,g.dmg*g.vdm*(1-.35*Math.min(1,d/(R+.5))),s);
  }
  for(const o of [...G.obSet])if((o.natural||!isAllyT(o.team,team))&&Math.hypot(o.x+o.size/2-x,o.y+o.size/2-y)<=R*.8)damageOb(o,g.dmg*.5);
  fxPush({k:'boom',x,y,t:0,d:.5});sfx('boom',x,y);clearBush(x,y,1.3);
}
const _suW=stepUnit;
stepUnit=function(u,dt){if(u.rl>0)u.rl-=dt;return _suW(u,dt);};
// ---- 헬기 구매 ----
function pendingW(T){let n=0;for(const l of T.order.lines)if(l.kind==='wpn')n+=l.n;return n;}
function shopAddWeapon(team,item,n){
  const T=G.teams[team],d=WEAP[item];
  if(!armories(team).length)return '무기고를 먼저 건설해야 합니다';
  if(T.order.lines.length>=SHOP.maxLines)return '주문 목록이 가득 찼습니다';
  const cost={money:d.price*n};if(!canAfford(T,cost))return '달러가 부족합니다';
  pay(T,cost);T.order.lines.push({id:G.nextId++,kind:'wpn',item,n,cost});return null;
}
const _deliverW=deliverOrder;
deliverOrder=function(T){
  const ws=T.order.lines.filter(l=>l.kind==='wpn');
  if(ws.length){
    T.order.lines=T.order.lines.filter(l=>l.kind!=='wpn');
    const got={};for(const l of ws){wst(T)[l.item]+=l.n;got[l.item]=(got[l.item]||0)+l.n;}
    if(T.id===0){const p=Object.keys(got).map(k=>`${WEAP[k].n} +${got[k]}`).join(' · ');toast('헬기 도착: 무기고에 '+p,'ok');G.lastGain='무기고 입고 '+p;G.gainShow=5;}
  }
  _deliverW(T);
};
// ---- 교체 주문 ----
// T.swaps=[{id,from,to,left,total}] : 대기 병사가 하나씩 무기고로 가서 헌 무기를 반납하고 새 무기를 받는다.
const SWAP={range:16,par:2,rest:.5};
function swapCancel(team,id){
  const T=G.teams[team];if(!T.swaps)return;const i=T.swaps.findIndex(s=>s.id===id);if(i<0)return;
  const s=T.swaps[i];s.left=0;s.cancel=true;
}
function swapAdd(team,from,to,n){
  const T=G.teams[team];
  if(!armories(team).length)return '무기고가 없습니다';
  if(from===to)return '서로 다른 무기를 고르세요';
  const have=wCount(team,from),room=wStock(T,to);
  n=Math.min(n,have,room);if(n<1)return room<1?'교체할 무기의 재고가 없습니다 (헬기로 구매)':'바꿀 병사가 없습니다';
  (T.swaps||(T.swaps=[])).push({id:G.nextId++,from,to,left:n,total:n,fly:0});return null;
}
function stepWeapons(dt){
  G.swT=(G.swT||0)-dt;
  for(const u of G.units){
    const f=u.wf;if(!f)continue;
    const T=G.teams[u.team];
    if(u.dead||!G.obSet.has(f.o)){u.wf=null;if(f.to!=='rifle')wst(T)[f.to]++;f.s.left++;f.s.fly--;continue;}
    f.t+=dt;
    const near=Math.hypot(u.x-(f.o.x+f.o.size/2),u.y-(f.o.y+f.o.size/2))<=2.3;
    if(near&&u.state!=='move'){
      if(f.from!=='rifle')wst(T)[f.from]++;
      u.gun=f.to;u.mag=undefined;u.rl=0;u.wf=null;f.s.fly--;
      fxPush({k:'dust',x:u.x,y:u.y,t:0,d:.3,kind:'heal'});sfx('hammer',u.x,u.y);continue;
    }
    if((u.state!=='move'&&!near)||f.t>30){u.wf=null;if(f.to!=='rifle')wst(T)[f.to]++;f.s.left++;f.s.fly--;}
  }
  if(G.swT>0)return;G.swT=SWAP.rest;
  for(const T of G.teams){
    if(!T.swaps)continue;
    T.swaps=T.swaps.filter(s=>s.left>0||s.fly>0);
    const A=armories(T.id);if(!A.length)continue;
    for(const s of T.swaps){
      while(s.left>0&&s.fly<SWAP.par){
        if(wStock(T,s.to)<1){s.left=Math.min(s.left,s.fly);break;}   // 재고가 바닥나면 남은 주문은 접는다
        let best=null,bd=1e9,bo=null;
        for(const u of G.units){
          if(u.dead||u.team!==T.id||(u.gun||'rifle')!==s.from||u.state!=='idle'||u.paxOf||u.vehicleId||u.item||u.fetch||u.wf||u.lay||u.gar||u.queue.length||u.task||u.medTarget)continue;
          for(const o of A){const d=Math.hypot(u.x-(o.x+o.size/2),u.y-(o.y+o.size/2));if(d<bd&&d<=SWAP.range){bd=d;best=u;bo=o;}}
        }
        if(!best)break;
        if(s.to!=='rifle')wst(T)[s.to]--;
        s.left--;s.fly++;best.wf={o:bo,from:s.from,to:s.to,t:0,s};
        if(bd>2.3){
          const p=findPathL(0,best.team,Math.floor(best.x),Math.floor(best.y),bo.x,bo.y,true);
          if(p&&p.length){best.path=p;best.state='move';best.after=null;}
          else{best.wf=null;if(s.to!=='rifle')wst(T)[s.to]++;s.left++;s.fly--;break;}
        }
      }
    }
  }
}
const _ssW=stepShells;stepShells=function(dt){_ssW(dt);stepWeapons(dt);};
// ---- UI: 상점 구매 칸 + 무기고 메뉴 ----
(function(){
  const body=document.querySelector('#shopDrawer .shopBody');if(!body)return;
  const secs=body.querySelectorAll('section'),last=secs[secs.length-1];
  const sec=document.createElement('section');sec.id='shWpn';
  sec.innerHTML='<h3>총기</h3><div id="shWpnMsg" style="font-size:12px;color:var(--dim);line-height:1.45;margin-bottom:6px"></div>'+WEAPBUY.map(k=>`<div class="shWpnRow" data-k="${k}" style="display:grid;grid-template-columns:1fr auto auto;gap:6px;align-items:center;margin:4px 0"><div ${tipAttr('weap:'+k)}><b style="color:${WEAP[k].col}">${WEAP[k].n}</b><br><small style="color:var(--dim)">${tipStats('weap:'+k)}<br>달러 ${WEAP[k].price} / 정</small></div><button class="btn" data-n="1">+1</button><button class="btn" data-n="5">+5</button></div>`).join('')+'<button class="btn" id="shWpnMenu" type="button" style="width:100%;margin-top:6px">🔫 무기고 메뉴 열기</button>';
  body.insertBefore(sec,last);
  sec.addEventListener('click',e=>{
    if(e.target.id==='shWpnMenu'){armMenu(true);return;}
    const b=e.target.closest('button[data-n]');if(!b||!G)return;
    const er=shopAddWeapon(0,b.closest('.shWpnRow').dataset.k,+b.dataset.n);if(er)toast(er);renderShop(true);
  });
  const st=document.createElement('style');
  st.textContent=`#armMenu{position:absolute;top:56px;right:12px;z-index:26;width:400px;max-height:calc(100% - 80px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:6px;box-shadow:0 8px 28px rgba(0,0,0,.5);padding:10px 12px;font-size:12px;display:flex;flex-direction:column;gap:8px}
#armMenu[hidden]{display:none}#armMenu h3{margin:0;font:600 13px var(--body);display:flex;justify-content:space-between;align-items:center}
#armMenu table{width:100%;border-collapse:collapse}#armMenu td,#armMenu th{padding:3px 4px;text-align:left;border-bottom:1px solid var(--line)}#armMenu th{color:var(--dim);font-weight:600}
#armMenu .amBuy{padding:1px 6px;margin-left:3px;font-size:11px}#armMenu .rw{display:flex;gap:6px;align-items:center}#armMenu select,#armMenu input{min-width:0}#armMenu .sw{display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:center}
#armMenu .job{display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line)}`;
  document.head.appendChild(st);
  const m=document.createElement('aside');m.id='armMenu';m.hidden=true;
  m.innerHTML=`<h3><span>🔫 무기고</span><button class="btn" id="amX" type="button">닫기 ✕</button></h3>
<div id="amInfo" style="color:var(--dim)"></div>
<table><thead><tr><th>무기</th><th>병사</th><th>재고</th><th>구매</th></tr></thead><tbody id="amTab"></tbody></table>
<div><b>무기 교체</b><div class="sw" style="margin-top:6px"><select id="amFrom"></select><span>→</span><select id="amTo"></select></div>
<div class="rw" style="margin-top:6px"><label>인원 <input type="number" id="amN" min="1" value="1" style="width:64px"></label><button class="btn" id="amGo" type="button" style="flex:1">교체 주문</button></div>
<div class="rw qty" style="margin-top:4px">${[-10,-5,5,10].map(n=>`<button class="btn" type="button" data-qty="${n}" data-t="amN" style="flex:1">${n>0?'+':''}${n}</button>`).join('')}</div>
<small style="color:var(--dim)">무기고 ${SWAP.range}칸 안의 대기 병사가 하나씩 가서 헌 무기를 반납하고 새 무기를 받습니다. 새 무기는 헬기로 구매하세요.</small></div>
<div id="amJobs"></div>`;
  $('stage').appendChild(m);
  const mk=(sel,items)=>{sel.innerHTML=items;};
  m.addEventListener('click',e=>{
    if(e.target.id==='amX'){armMenu(false);return;}
    const qb=e.target.closest('button[data-qty]');if(qb){const inp=$(qb.dataset.t);inp.value=Math.max(1,(+inp.value|0)+(+qb.dataset.qty));return;}
    const bb=e.target.closest('button[data-buy]');if(bb&&G){const [kd,k]=bb.dataset.buy.split(':'),n=+bb.dataset.n;const er=kd==='weap'?shopAddWeapon(0,k,n):shopAddExp(0,k,n);if(er)toast(er);else toast((kd==='weap'?WEAP[k].n:EXP[k].n)+' '+n+'개를 주문했습니다 (헬기로 도착)','ok');amRender(true);try{renderShop(true);}catch(_){}return;}
    if(e.target.id==='amGo'&&G){const er=swapAdd(0,$('amFrom').value,$('amTo').value,Math.max(1,+$('amN').value|0));if(er)toast(er);else toast('교체 주문을 등록했습니다','ok');amRender(true);}
    const c=e.target.closest('button[data-cancel]');if(c&&G){swapCancel(0,+c.dataset.cancel);amRender(true);}
  });
  window.armMenu=function(v){m.hidden=!v;if(v){amSig='';amRender(true);}};
  const sel0=(id,html)=>{const s=$(id),cur=s.value;s.innerHTML=html;if(cur)s.value=cur;if(!s.value)s.selectedIndex=0;};
  let amSig='',amSel='';
  window.amRender=function(force){
    if(m.hidden||!G)return;
    const T=G.teams[0],A=armories(0).length;
    const cnt={},stk={};for(const k of WEAPK){cnt[k]=wCount(0,k);stk[k]=wStock(T,k);}
    const jobs=(T.swaps||[]).filter(s=>s.left>0||s.fly>0);
    const sig=JSON.stringify([A,cnt,WEAPK.map(k=>wst(T)[k]|0),jobs.map(s=>[s.id,s.left,s.fly]),$('amFrom').value,$('amTo').value]);
    if(!force&&sig===amSig)return;amSig=sig;
    $('amInfo').textContent=A?`무기고 ${A}동`:'🔒 무기고를 건설해야 합니다 (건설 시설 → 무기고).';
    $('amTab').innerHTML=WEAPK.map(k=>`<tr ${tipAttr('weap:'+k)}><td><b style="color:${WEAP[k].col}">${WEAP[k].n}</b></td><td>${cnt[k]}명</td><td>${k==='rifle'?'∞':stk[k]}</td><td>${k==='rifle'?'—':`<button class="btn amBuy" data-buy="weap:${k}" data-n="1" ${A?'':'disabled'}>+1</button><button class="btn amBuy" data-buy="weap:${k}" data-n="5" ${A?'':'disabled'}>+5</button>`}</td></tr>`).join('');
    sel0('amFrom',WEAPK.map(k=>`<option value="${k}">${WEAP[k].n} (${cnt[k]}명)</option>`).join(''));
    sel0('amTo',WEAPK.map(k=>`<option value="${k}">${WEAP[k].n} (${cnt[k]}명)${k==='rifle'?'':' · 재고 '+stk[k]}</option>`).join(''));
    if($('amTo').value===$('amFrom').value&&!$('amFrom').dataset.touched){const o=[...$('amTo').options].find(x=>x.value!==$('amFrom').value&&x.value!=='rifle');if(o)$('amTo').value=o.value;}
    // 편의: 선택이 바뀌면 인원을 '바꿀 병사 수'와 '목표 재고' 중 작은 쪽으로 자동 설정
    {const sel=$('amFrom').value+'>'+$('amTo').value;if(sel!==amSel){amSel=sel;const v=Math.min(cnt[$('amFrom').value],stk[$('amTo').value]);$('amN').value=Math.max(1,isFinite(v)?v:cnt[$('amFrom').value]);}}
    $('amJobs').innerHTML=jobs.length?'<b>진행 중인 교체</b>'+jobs.map(s=>`<div class="job"><span>${WEAP[s.from].n} (${cnt[s.from]}명) → ${WEAP[s.to].n} (${cnt[s.to]}명)<br><small style="color:var(--dim)">남은 ${s.left+s.fly}명 / 총 ${s.total}명</small></span><button class="btn" data-cancel="${s.id}" type="button">취소</button></div>`).join(''):'';
    $('amGo').disabled=!A;
  };
  $('amFrom').addEventListener('change',e=>{e.target.dataset.touched=1;amRender(true);});$('amTo').addEventListener('change',()=>amRender(true));
  // 상단 버튼
  setInterval(()=>{try{amRender(false);updateWpnUI();}catch(e){}},400);
  window.updateWpnUI=function(){
    const s=$('shWpn');if(!s||!G)return;const ok=armories(0).length>0;
    $('shWpnMsg').innerHTML=ok?`재고 ${WEAPBUY.map(k=>`${WEAP[k].n} ${wst(G.teams[0])[k]|0}`).join(' · ')}<br>입고 대기 ${pendingW(G.teams[0])}정 · 구입 후 <b>무기고 메뉴</b>에서 병사에게 바꿔 줍니다.`:'🔒 <b>무기고</b>를 건설하면 해금됩니다 (건설 시설 → 무기고).';
    s.querySelectorAll('.shWpnRow button').forEach(x=>x.disabled=!ok);s.style.opacity=ok?1:.55;
  };
})();

/* ---- 57a_armor.js ---- */
// ================= 방호구 =================
// 기본은 맨몸. 헬기로 구매해 무기고에 입고 → 무기고 메뉴에서 대기 병사에게 입힌다(무기 교체와 같은 방식).
// 효과: 받는 피해 감소(def), 공격 무효화 확률(dodge), 이동 속도 증감(spd). 새 방호구는 ARMOR 에 한 줄만 추가하면 된다.
const ARMOR={
  wood:{n:'나무판자',col:'#b9955a',cost:{wood:10},def:.15,spd:-.10,desc:'여러 겹의 나무를 덧대어 방호력을 부여합니다.'},
  plate:{n:'장갑판',col:'#9aa6b2',cost:{money:50,metal:3},def:.20,spd:0,desc:'제식 장갑판입니다. 믿을 만 합니다.'},
  stone:{n:'석재 갑주',col:'#8b8f86',cost:{metal:10},def:.40,dodge:.10,spd:-.80,desc:'강력한 보호 기능을 지닙니다. 움직이기는 어려워 보입니다.'}
};
const ARMORK=Object.keys(ARMOR),ARMNONE={n:'맨몸',col:'#c9c9b8'};
const armName=k=>k==='none'?ARMNONE.n:ARMOR[k].n;
tipReg('arm',k=>{const a=ARMOR[k],s=[['방어력','+'+Math.round(a.def*100)+'%']];if(a.dodge)s.push(['공격 무효',Math.round(a.dodge*100)+'%']);if(a.spd)s.push(['이동 속도',Math.round(a.spd*100)+'%']);
  s.push(['재료',Object.entries(a.cost).map(([r,n])=>`${RN[r]} ${n}`).join(' · ')]);return {t:a.n,col:a.col,stats:s,d:a.desc};});
const armSpd=u=>{const a=ARMOR[u.arm];return a?1+(a.spd||0):1;};
function ast(T){return T.ast||(T.ast={wood:0,plate:0,stone:0});}
function aCount(team,k){let n=0;for(const u of G.units)if(!u.dead&&!u.paxOf&&!u.vehicleId&&u.state!=='crew'&&u.team===team&&(u.arm||'none')===k)n++;return n;}
function aStock(T,k){return k==='none'?Infinity:(ast(T)[k]|0);}
// ---- 효과 ----
const _hurtAr=hurt;
hurt=function(u,dmg,s){
  const a=u&&u.arm&&ARMOR[u.arm];
  if(a){if(a.dodge&&Math.random()<a.dodge){u.flash=.05;return;}dmg*=1-a.def;}
  return _hurtAr(u,dmg,s);
};
// ---- 헬기 구매 ----
function shopAddArmor(team,item,n){
  const T=G.teams[team],d=ARMOR[item];
  if(!armories(team).length)return '무기고를 먼저 건설해야 합니다';
  if(T.order.lines.length>=SHOP.maxLines)return '주문 목록이 가득 찼습니다';
  const cost={};for(const k in d.cost)cost[k]=d.cost[k]*n;
  if(!canAfford(T,cost))return '자원이 부족합니다';
  pay(T,cost);T.order.lines.push({id:G.nextId++,kind:'arm',item,n,cost});return null;
}
function pendingA(T){let n=0;for(const l of T.order.lines)if(l.kind==='arm')n+=l.n;return n;}
const _deliverA=deliverOrder;
deliverOrder=function(T){
  const ws=T.order.lines.filter(l=>l.kind==='arm');
  if(ws.length){
    T.order.lines=T.order.lines.filter(l=>l.kind!=='arm');
    const got={};for(const l of ws){ast(T)[l.item]+=l.n;got[l.item]=(got[l.item]||0)+l.n;}
    if(T.id===0){const p=Object.keys(got).map(k=>`${ARMOR[k].n} +${got[k]}`).join(' · ');toast('헬기 도착: 무기고에 '+p,'ok');G.lastGain='무기고 입고 '+p;G.gainShow=5;}
  }
  _deliverA(T);
};
// ---- 착용 주문: T.aswaps=[{id,from,to,left,total,fly}] (from/to: 'none' 또는 방호구 키) ----
function armSwapCancel(team,id){const T=G.teams[team],s=(T.aswaps||[]).find(x=>x.id===id);if(s){s.left=0;}}
function armSwapAdd(team,from,to,n){
  const T=G.teams[team];
  if(!armories(team).length)return '무기고가 없습니다';
  if(from===to)return '서로 다른 상태를 고르세요';
  const have=aCount(team,from),room=aStock(T,to);
  n=Math.min(n,have,room);if(n<1)return room<1?'방호구 재고가 없습니다 (헬기로 구매)':'바꿀 병사가 없습니다';
  (T.aswaps||(T.aswaps=[])).push({id:G.nextId++,from,to,left:n,total:n,fly:0});return null;
}
function armBack(T,f){if(f.to!=='none')ast(T)[f.to]++;f.s.left++;f.s.fly--;}
function stepArmor(dt){
  G.arT=(G.arT||0)-dt;
  for(const u of G.units){
    const f=u.af;if(!f)continue;const T=G.teams[u.team];
    if(u.dead||!G.obSet.has(f.o)){u.af=null;armBack(T,f);continue;}
    f.t+=dt;
    const near=Math.hypot(u.x-(f.o.x+f.o.size/2),u.y-(f.o.y+f.o.size/2))<=2.3;
    if(near&&u.state!=='move'){
      if(f.from!=='none')ast(T)[f.from]++;
      u.arm=f.to==='none'?undefined:f.to;u.af=null;f.s.fly--;
      fxPush({k:'dust',x:u.x,y:u.y,t:0,d:.3,kind:'heal'});sfx('hammer',u.x,u.y);continue;
    }
    if((u.state!=='move'&&!near)||f.t>30){u.af=null;armBack(T,f);}
  }
  if(G.arT>0)return;G.arT=SWAP.rest;
  for(const T of G.teams){
    if(!T.aswaps)continue;
    T.aswaps=T.aswaps.filter(s=>s.left>0||s.fly>0);
    const A=armories(T.id);if(!A.length)continue;
    for(const s of T.aswaps){
      while(s.left>0&&s.fly<SWAP.par){
        if(aStock(T,s.to)<1){s.left=Math.min(s.left,s.fly);break;}
        let best=null,bd=1e9,bo=null;
        for(const u of G.units){
          if(u.dead||u.team!==T.id||(u.arm||'none')!==s.from||u.state!=='idle'||u.paxOf||u.vehicleId||u.item||u.fetch||u.wf||u.af||u.lay||u.gar||u.queue.length||u.task||u.medTarget)continue;
          for(const o of A){const d=Math.hypot(u.x-(o.x+o.size/2),u.y-(o.y+o.size/2));if(d<bd&&d<=SWAP.range){bd=d;best=u;bo=o;}}
        }
        if(!best)break;
        if(s.to!=='none')ast(T)[s.to]--;
        s.left--;s.fly++;best.af={o:bo,from:s.from,to:s.to,t:0,s};
        if(bd>2.3){
          const p=findPathL(0,best.team,Math.floor(best.x),Math.floor(best.y),bo.x,bo.y,true);
          if(p&&p.length){best.path=p;best.state='move';best.after=null;}
          else{best.af=null;armBack(T,{to:s.to,s});break;}
        }
      }
    }
  }
}
const _ssA=stepShells;stepShells=function(dt){_ssA(dt);stepArmor(dt);};
// ---- UI: 상점 구매 칸 ----
(function(){
  const body=document.querySelector('#shopDrawer .shopBody');if(!body)return;
  const secs=body.querySelectorAll('section'),last=secs[secs.length-1];
  const sec=document.createElement('section');sec.id='shArm';
  sec.innerHTML='<h3>방호구</h3><div id="shArmMsg" style="font-size:12px;color:var(--dim);line-height:1.45;margin-bottom:6px"></div>'+ARMORK.map(k=>`<div class="shArmRow" data-k="${k}" style="display:grid;grid-template-columns:1fr auto auto;gap:6px;align-items:center;margin:4px 0"><div ${tipAttr('arm:'+k)}><b style="color:${ARMOR[k].col}">${ARMOR[k].n}</b><br><small style="color:var(--dim)">${tipStats('arm:'+k)}</small></div><button class="btn" data-n="1">+1</button><button class="btn" data-n="5">+5</button></div>`).join('');
  body.insertBefore(sec,last);
  sec.addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(!b||!G)return;const er=shopAddArmor(0,b.closest('.shArmRow').dataset.k,+b.dataset.n);if(er)toast(er);renderShop(true);});
  window.updateArmUI=function(){
    if(!G)return;const ok=armories(0).length>0;
    $('shArmMsg').innerHTML=ok?`재고 ${ARMORK.map(k=>`${ARMOR[k].n} ${ast(G.teams[0])[k]|0}`).join(' · ')}<br>입고 대기 ${pendingA(G.teams[0])}벌 · 구입 후 <b>무기고 메뉴</b>에서 병사에게 입힙니다.`:'🔒 <b>무기고</b>를 건설하면 해금됩니다 (건설 시설 → 무기고).';
    sec.querySelectorAll('button').forEach(x=>x.disabled=!ok);sec.style.opacity=ok?1:.55;
  };
  setInterval(()=>{try{updateArmUI();}catch(e){}},500);
})();
// ---- UI: 무기고 메뉴의 방호구 구역 ----
(function(){
  const m=document.getElementById('armMenu');if(!m)return;
  const d=document.createElement('div');d.id='amArmor';
  d.innerHTML=`<b>🛡 방호구</b>
<table style="margin-top:4px"><thead><tr><th>종류</th><th>착용</th><th>재고</th><th>구매</th></tr></thead><tbody id="aaTab"></tbody></table>
<div class="sw" style="margin-top:6px"><select id="aaFrom"></select><span>→</span><select id="aaTo"></select></div>
<div class="rw" style="margin-top:6px"><label>인원 <input type="number" id="aaN" min="1" value="1" style="width:64px"></label><button class="btn" id="aaGo" type="button" style="flex:1">착용 주문</button></div>
<div class="rw qty" style="margin-top:4px">${[-10,-5,5,10].map(n=>`<button class="btn" type="button" data-qty="${n}" data-t="aaN" style="flex:1">${n>0?'+':''}${n}</button>`).join('')}</div>
<small style="color:var(--dim)">무기고 ${SWAP.range}칸 안의 대기 병사가 하나씩 가서 갈아입습니다. 기본은 맨몸이며, '맨몸'으로 바꾸면 벗은 방호구가 재고로 돌아옵니다.</small>
<div id="aaJobs"></div>`;
  m.insertBefore(d,document.getElementById('amJobs'));
  const $a=id=>document.getElementById(id);
  const KEYS=['none',...ARMORK];
  let sig='',lastSel='';
  m.addEventListener('click',e=>{
    if(!G)return;
    const bb=e.target.closest('button[data-buy^="arm:"]');
    if(bb){const k=bb.dataset.buy.slice(4),n=+bb.dataset.n,er=shopAddArmor(0,k,n);if(er)toast(er);else toast(ARMOR[k].n+' '+n+'벌을 주문했습니다 (헬기로 도착)','ok');window.amRender(true);try{renderShop(true);}catch(_){}return;}
    if(e.target.id==='aaGo'){const er=armSwapAdd(0,$a('aaFrom').value,$a('aaTo').value,Math.max(1,+$a('aaN').value|0));if(er)toast(er);else toast('착용 주문을 등록했습니다','ok');window.amRender(true);return;}
    const c=e.target.closest('button[data-acancel]');if(c){armSwapCancel(0,+c.dataset.acancel);window.amRender(true);}
  });
  $a('aaFrom').addEventListener('change',()=>{$a('aaFrom').dataset.touched=1;window.amRender(true);});$a('aaTo').addEventListener('change',()=>window.amRender(true));
  const _ar=window.amRender;
  window.amRender=function(force){
    _ar(force);
    if(m.hidden||!G)return;
    const T=G.teams[0],A=armories(0).length,cnt={},stk={};for(const k of KEYS){cnt[k]=aCount(0,k);stk[k]=aStock(T,k);}
    const jobs=(T.aswaps||[]).filter(s=>s.left>0||s.fly>0);
    const s2=JSON.stringify([A,cnt,ARMORK.map(k=>ast(T)[k]|0),jobs.map(s=>[s.id,s.left,s.fly]),$a('aaFrom').value,$a('aaTo').value]);
    if(!force&&s2===sig)return;sig=s2;
    $a('aaTab').innerHTML=KEYS.map(k=>k==='none'?`<tr><td><b>${ARMNONE.n}</b></td><td>${cnt[k]}명</td><td>∞</td><td>—</td></tr>`:`<tr ${tipAttr('arm:'+k)}><td><b style="color:${ARMOR[k].col}">${ARMOR[k].n}</b></td><td>${cnt[k]}명</td><td>${stk[k]}</td><td><button class="btn amBuy" data-buy="arm:${k}" data-n="1" ${A?'':'disabled'}>+1</button><button class="btn amBuy" data-buy="arm:${k}" data-n="5" ${A?'':'disabled'}>+5</button></td></tr>`).join('');
    const keep=(id,html)=>{const s=$a(id),cur=s.value;s.innerHTML=html;if(cur)s.value=cur;if(!s.value)s.selectedIndex=0;};
    keep('aaFrom',KEYS.map(k=>`<option value="${k}">${armName(k)} (${cnt[k]}명)</option>`).join(''));
    keep('aaTo',KEYS.map(k=>`<option value="${k}">${armName(k)} (${cnt[k]}명)${k==='none'?'':' · 재고 '+stk[k]}</option>`).join(''));
    if($a('aaTo').value===$a('aaFrom').value&&!$a('aaFrom').dataset.touched){const o=[...$a('aaTo').options].find(x=>x.value!==$a('aaFrom').value&&x.value!=='none');if(o)$a('aaTo').value=o.value;}
    // 편의: 선택이 바뀌면 인원을 '바꿀 병사 수'와 '목표 재고' 중 작은 쪽으로 자동 설정
    const sel=$a('aaFrom').value+'>'+$a('aaTo').value;
    if(sel!==lastSel){lastSel=sel;const v=Math.min(cnt[$a('aaFrom').value],stk[$a('aaTo').value]);$a('aaN').value=Math.max(1,isFinite(v)?v:cnt[$a('aaFrom').value]);}
    $a('aaGo').disabled=!A;
    $a('aaJobs').innerHTML=jobs.length?'<b>진행 중인 착용</b>'+jobs.map(s=>`<div class="job"><span>${armName(s.from)} → ${armName(s.to)}<br><small style="color:var(--dim)">남은 ${s.left+s.fly}명 / 총 ${s.total}명</small></span><button class="btn" data-acancel="${s.id}" type="button">취소</button></div>`).join(''):'';
  };
})();

/* ---- 91_sentry-target.js ---- */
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

/* ---- 94_weapon-gl.js ---- */
// ================= 유탄발사기 =================
// 중거리에서 1×1칸 안팎의 소형 범위 폭발(위력 55)을 3발 연속 발사하고, 4초간 재장전한다.
WEAP.gl={n:'유탄발사기',col:'#e0b35a',price:130,dmg:55,int:.55,range:10,cost:2.2,acc:.8,mag:3,reload:4,vdm:1.4,blast:.55,
  desc:'중거리에서 1칸 안팎의 소형 폭발을 일으킵니다. 3발을 연속 발사한 뒤 4초간 재장전합니다. 차량에게 1.4배.'};
GUNS.gl={n:'유탄발사기',look:'gl',tip:16};
WEAPK.push('gl');WEAPBUY.push('gl');
{const _wst=wst;wst=function(T){const w=_wst(T);if(w.gl===undefined)w.gl=0;return w;};}
