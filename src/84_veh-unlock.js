// ================= 차량 해금: 공방 단계별 =================
// 공방 → 오토바이·수송 트럭 / 공예소 → 기관차량·전차 / 군수공장 → 헬기·폭발 드론(드론 잠금은 72_workshop-drone.js)
const VUNL={bike:0,truck:0,gunv:1,tank:1,heli:2,drone:2};
function wsMaxTier(team){
  let t=-1;if(!G||!G.obSet)return t;
  for(const o of G.obSet)if(o.type==='workshop'&&!o.natural&&o.team===team)t=Math.max(t,wsTier(o));
  return t;
}
function vehUnlocked(team,type){return VUNL[type]===undefined||wsMaxTier(team)>=VUNL[type];}
function vehNeedText(type){return VUNL[type]===undefined?'':WS.names[VUNL[type]]+' 필요';}
{const _tc=taskCheck;taskCheck=function(team,kind,x,y,type){
  if(kind==='build'&&VUNL[type]!==undefined&&!vehUnlocked(team,type))return vehNeedText(type)+' (공방을 건설·강화하세요)';
  return _tc(team,kind,x,y,type);
};}
{const _bd=buildBuildDrawer;buildBuildDrawer=function(){
  _bd();
  let st=document.getElementById('vehLockStyle');
  if(!st){st=document.createElement('style');st.id='vehLockStyle';st.textContent='#buildList .buildCard.vlock{opacity:.48;filter:saturate(.45);cursor:not-allowed}';document.head.appendChild(st);}
  for(const type in VUNL){
    if(type==='drone')continue;   // 드론 카드는 72_workshop-drone.js 가 처리
    const b=document.querySelector(`#buildList .buildCard[data-id="${type}"]`);if(!b)continue;
    const ok=vehUnlocked(0,type),small=b.querySelector('small');
    b.disabled=!ok;b.classList.toggle('vlock',!ok);b.setAttribute('aria-disabled',String(!ok));
    if(small)small.innerHTML+=ok?'':' <br>🔒 '+vehNeedText(type);
  }
};}
