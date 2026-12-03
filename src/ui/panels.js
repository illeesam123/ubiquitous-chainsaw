// ================================================================
// UI: 미니맵·상점·HUD·로딩
// 합쳐진 모듈(원래 파일): 32_minimap.js, 33_shop-ui.js, 34_hud.js
// ================================================================

/* ---- 32_minimap.js ---- */
// ================= 미니맵 (지형 캐시) =================
let mmLayer=null,mmStamp=-9;
function drawMini(){
  const s=mmScale(),ox=(mini.width-G.w*s)/2;
  if(!mmLayer||mmLayer.width!==G.w||mmLayer.height!==G.h||mmLayer.__g!==G){mmLayer=document.createElement('canvas');mmLayer.width=G.w;mmLayer.height=G.h;mmLayer.__g=G;mmStamp=-9;}
  const now=performance.now();
  if(now-mmStamp>450){
    mmStamp=now;const m=mmLayer.getContext('2d');
    m.fillStyle=BIOME[G.biome].mm;m.fillRect(0,0,G.w,G.h);
    for(let y=0;y<G.h;y++)for(let x=0;x<G.w;x++){
      const i=y*G.w+x;let c=null;
      {const k=G.tt[i];if(k===1)c=G.biome==='snow'?'#6f6458':G.biome==='arid'?'#7c6a44':'#4a3a26';else if(k===2)c='#3f6c7c';else if(k===4)c='#b9d6df';}
      const o=G.obst[i];
      if(o)c=o.type==='tree'?'#1f3d1c':o.type==='rock'?'#77766f':o.natural?'#8b5a3c':o.type==='mortar'?'#d7c07a':TEAM_COL[o.team];
      if(G.trench[i]&&G.trench[i]!==255)c=TEAM_COL[G.trench[i]-1];
      if(c){m.fillStyle=c;m.fillRect(x,y,1,1);}
      if(G.hill&&G.lv[i]!==GROUND_LV){const d=(G.lv[i]-GROUND_LV)/2;m.fillStyle=d>0?`rgba(255,236,190,${(.1*d).toFixed(2)})`:`rgba(0,0,0,${(-.1*d).toFixed(2)})`;m.fillRect(x,y,1,1);}
    }
    for(const T of G.teams){if(!T.pad)continue;m.fillStyle='#d8d6c4';for(const [x,y] of padCells(T.pad))m.fillRect(x,y,1,1);m.fillStyle=TEAM_COL[T.id];m.fillRect(T.pad.x+1,T.pad.y+1,1,1);}
  }
  mx.clearRect(0,0,mini.width,mini.height);
  mx.imageSmoothingEnabled=false;mx.drawImage(mmLayer,ox,0,G.w*s,G.h*s);
  for(const f of G.flags){mx.fillStyle='#fff';mx.fillRect(ox+f.x*s-1,f.y*s-1,4,4);}
  for(const v of G.vehicles){mx.fillStyle=v.type==='tank'?'#d8d2a0':'#b7a16d';mx.fillRect(ox+v.x*s-2,v.y*s-2,4,4);}
  for(const u of G.units){if(u.team!==0&&(hiddenUnit(u)||(u.lay&&!isAllyT(u.team,0))))continue;mx.fillStyle=TEAM_COL[u.team];mx.fillRect(ox+u.x*s-1,u.y*s-1,2.5,2.5);}
  for(const T of G.teams){const ps=T.heli&&heliPose(T);if(ps){mx.fillStyle='#fff';mx.fillRect(ox+ps.x*s-2,ps.y*s-2,4,4);mx.fillStyle=TEAM_COL[T.id];mx.fillRect(ox+ps.x*s-1,ps.y*s-1,2,2);}}
  const cs=[[0,0],[W,0],[W,H],[0,H]].map(p=>toW(p[0],p[1]));
  mx.strokeStyle='#fff';mx.lineWidth=1;mx.beginPath();cs.forEach((c,i)=>{const px=ox+c[0]*s,py=c[1]*s;i?mx.lineTo(px,py):mx.moveTo(px,py);});mx.closePath();mx.stroke();
}

/* ---- 33_shop-ui.js ---- */
// ================= 보급 상점 UI =================
let shopSig='',shopTick=0;
function shopOpen(){const e=$('shopDrawer');return !!e&&e.classList.contains('open');}
function openShop(){
  if(!G||!G.teams[0].pad){toast('먼저 깃발을 꽂아 헬리패드를 만드세요');return;}
  closeBuildDrawer();$('shopDrawer').classList.add('open');shopSig='';renderShop(true);
}
function closeShop(){const e=$('shopDrawer');if(e)e.classList.remove('open');}
function initShop(){
  const opts=RK.map(k=>`<option value="${k}">${RN[k]}</option>`).join('');
  $('shFrom').innerHTML=opts;$('shTo').innerHTML=opts;$('shFrom').value='money';$('shTo').value='metal';
  const act=(fn)=>()=>{if(!G)return;const e=fn();if(e)toast(e);renderShop(true);};
  $('shR1').onclick=act(()=>shopAddRecruit(0,1));
  $('shR5').onclick=act(()=>shopAddRecruit(0,SHOP.packN));
  $('shMech').onclick=act(()=>shopAddMech(0));
  $('shAdd').onclick=act(()=>shopAddTrade(0,$('shFrom').value,$('shTo').value,+$('shAmt').value));
  for(const id of ['shFrom','shTo','shAmt'])$(id).addEventListener('input',()=>renderShop(true));
  $('shSwap').onclick=()=>{const a=$('shFrom').value;$('shFrom').value=$('shTo').value;$('shTo').value=a;renderShop(true);};
  $('shCancelAll').onclick=()=>{if(!G)return;const n=shopCancelAll(0);toast(n?`주문 ${n}건 취소 · 보류했던 자원을 돌려받았습니다`:'취소할 주문이 없습니다');renderShop(true);};
  $('shCart').addEventListener('click',e=>{const b=e.target.closest('button[data-id]');if(!b||!G)return;shopCancel(0,+b.dataset.id);toast('주문 취소 · 자원 반환');renderShop(true);});
  $('bShopClose').onclick=closeShop;
}
function costText(c){return RK.filter(k=>c[k]>0).map(k=>`${RN[k]} ${c[k]}`).join(' · ');}
function renderShop(force){
  if(!G||!shopOpen())return;
  const now=performance.now();if(!force&&now-shopTick<180)return;shopTick=now;
  const T=G.teams[0],eta=heliEta(T);
  $('shEta').textContent='헬기 · '+eta.txt;$('shEta').classList.toggle('soon',eta.soon);
  $('shPop').textContent=`현재 병력 ${popOf(0)}명 + 주문 ${pendingRecruits(T)}명 · 상한 ${SHOP.popCap}명`;
  $('shAmtV').textContent=$('shAmt').value;
  const f=$('shFrom').value,t=$('shTo').value,amt=+$('shAmt').value;
  $('shEst').innerHTML=f===t?'서로 다른 자원을 골라 주세요':`${RN[f]} <b>${amt}</b> → ${RN[t]} <b>${tradeOut(f,t,amt)}</b><br><small>수수료 ${Math.round(SHOP.fee*100)}% 포함 · ${RN[f]} 보유 ${Math.floor(T.res[f])}</small>`;
  $('shR1').querySelector('small').textContent=`달러 ${SHOP.recruitCost}`;
  $('shR5').querySelector('small').textContent=`달러 ${SHOP.packCost} · 10% 할인`;
  $('shMech').querySelector('small').textContent=`달러 ${MECH.cost} · 전투 불가`;
  const sig=T.order.lines.map(l=>l.id).join(',');
  if(force||sig!==shopSig){
    shopSig=sig;
    if(!T.order.lines.length)$('shCart').innerHTML='<div class="cartEmpty">주문 내역이 없습니다.<br>구매한 물품은 헬기가 도착할 때 한 번에 내려옵니다.</div>';
    else{
      let h='';
      for(const l of T.order.lines){
        const name=l.kind==='wpn'?`${WEAP[l.item].n} ×${l.n}`:l.kind==='exp'?`${EXP[l.item].n} ×${l.n}`:l.kind==='arm'?`${ARMOR[l.item].n} ×${l.n}`:l.kind==='recruit'?`병사 +${l.n}명`:l.kind==='mech'?'정비원 +1명':`${RN[l.from]} ${l.amt} → ${RN[l.to]} ${l.out}`;
        h+=`<div class="cartLine"><span>${name}</span><em>${costText(l.cost)}</em><button class="btn" data-id="${l.id}">취소</button></div>`;
      }
      const esc=orderEscrow(T);
      h+=`<div class="cartSum">보류 중인 자원: <b>${costText(esc)}</b><br><small>취소하기 전까지 다른 작업에 쓸 수 없습니다</small></div>`;
      $('shCart').innerHTML=h;
    }
  }
}

/* ---- 34_hud.js ---- */
// ================= HUD =================
function updateHUD(){
  if(G&&G.weather){const w=WEATHER[G.weather.type];const el=$('weather');if(el)el.textContent=`${w.icon} ${w.name} · ${G.weather.night?'밤':'낮'} · 탐지 ${Math.round(weatherSight()*100)}%`;}
  const T=G.teams[0];
  let h='';
  for(const k of RK){const v=Math.floor(T.res[k]);h+=`<span class="chip ${v<10?'low':''}">${RN[k]} <b>${v}</b></span>`;}
  h+=`<span class="chip">병사 <b>${mineUnits().length}</b></span><span class="chip">차량 <b>${G.vehicles.filter(v=>v.team===0).length}</b></span>`;
  if(G.gainShow>0&&G.lastGain)h+=`<span class="chip"><b>${G.lastGain}</b></span>`;
  $('res').innerHTML=h;
  let th='';
  for(const t of G.teams){const vc=G.vehicles.filter(v=>v.team===t.id).length;th+=`<span class="chip"><i style="background:${TEAM_COL[t.id]}"></i>${t.name} ${teamCount(t.id)-vc}명 · 차량 ${vc}</span>`;}
  $('teams').innerHTML=th;
  const free=G.units.filter(u=>u.team===0&&!u.dead&&(u.state==='idle'||u.fun)&&isFreeUnit(u)).length;
  $('res').insertAdjacentHTML('beforeend',`<span class="chip">대기 병사 <b>${free}</b></span>`);
  {const esc=orderEscrow(T),eh=RK.filter(k=>esc[k]>0).map(k=>`${RN[k]} ${esc[k]}`).join(' · ');
   if(eh)$('res').insertAdjacentHTML('beforeend',`<span class="chip" title="헬기 주문에 묶인 자원 (취소 전까지 사용 불가)">보류 <b>${eh}</b></span>`);
   if(T.pad){const e=heliEta(T);$('res').insertAdjacentHTML('beforeend',`<span class="chip">🚁 <b>${e.txt.replace('다음 헬기 도착까지 ','')}</b></span>`);const ss=$('shopSub');if(ss)ss.textContent=e.txt.replace('다음 헬기 도착까지 ','도착 ').replace('이번 편 거래는 완료됨','완료');}}
  for(const b of $('bar').children){
    if(!b.dataset||!b.dataset.id)continue;
    const d=OB[b.dataset.id];b.classList.toggle('no',!!(d&&d.cost&&!canAfford(T,d.cost)));
  }
  const sel=selUnits(),vsel=selVehicles();
  if(vsel.length){const v=vsel[0],d=VEH[v.type];$('sel').innerHTML=`<b>${OB[v.type].n} ${vsel.length}대</b><br>이동 ${vsel.filter(q=>q.state==='move').length} · 체력 ${Math.round(v.hp)}/${v.max}<br>승무원 ${v.crew?.length||0}/${d.crew}명<br>${v.type==='truck'?`적재 탄약 ${Math.ceil(v.cargo)} · 탑승 ${(v.pax||[]).length}/${d.seats}`:v.type==='heli'?`탑승 ${(v.pax||[]).length}/${d.seats} · ${v.alt>.02||v.state!=='idle'?(v.state==='takeoff'?'이륙 중':v.state==='landing'?'착륙 중':'비행 중'):'착륙'} · 탑승 사격 사거리 +${d.rangeBonus}`:d.boat?`탑승 ${(v.pax||[]).length}/${d.seats}${d.range?' · 사거리 '+d.range:''} · 피해 감소 ${Math.round((d.armor||0)*100)}%`:`주포 사거리 ${d.range} · 피해 감소 ${Math.round(d.armor*100)}%`} `;}else if(sel.length){
    const w=sel.filter(u=>u.state==='work').length,m=sel.filter(u=>u.state==='move').length,g=sel.filter(u=>u.state==='gar').length,med=sel.filter(u=>u.state==='med'||u.state==='medmove'||u.state==='medwait'||u.state==='medqueue').length;
    $('sel').innerHTML=`<b>선택 ${sel.length}명</b><br>작업 ${w} · 이동 ${m} · 주둔 ${g} · 의무 ${med}<br>체력 평균 ${Math.round(sel.reduce((a,u)=>a+u.hp,0)/sel.length)} / 150${g?'<br>R 또는 주둔 해제 버튼으로 해제':''}`;
  }else $('sel').innerHTML=G.phase==='play'?'병사를 클릭하거나<br>Shift+끌기로 선택':'';
  const b=$('banner');
  if(G.phase==='setup'){b.hidden=false;b.textContent=`맵을 눌러 아군 깃발을 꽂으세요 (다른 깃발과 ${G.cfg.minDist}칸 이상)`;$('status').textContent='깃발 배치 중';}
  else if(G.phase==='countdown'){b.hidden=false;b.textContent=`모든 깃발 배치 완료 · ${Math.ceil(G.countdown)}`;$('status').textContent='전투 준비';}
  else{b.hidden=true;$('status').textContent=G.paused?'일시정지':`경과 ${Math.floor(G.time/60)}:${String(Math.floor(G.time%60)).padStart(2,'0')}`;}
}
function showOver(){
  sfx(G.over==='win'?'win':'lose');
  $('ovT').textContent=G.over==='win'?'승리':'패배';
  $('ovS').textContent=G.over==='win'?'모든 적 병력과 차량을 제압했습니다.':'아군 병사가 전멸했습니다.';
  let h='<table class="st"><tr><th>팀</th><th>생존</th><th>처치</th><th>손실</th></tr>';
  for(const t of G.teams)h+=`<tr><td style="color:${TEAM_COL[t.id]}">${t.name}</td><td>${teamCount(t.id)}</td><td>${t.kills}</td><td>${t.lost}</td></tr>`;
  $('ovTab').innerHTML=h+'</table>';
  $('over').hidden=false;
}
