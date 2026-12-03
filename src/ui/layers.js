// ================================================================
// UI: 레이어
// 합쳐진 모듈(원래 파일): 92_ui-layers.js
// ================================================================

/* ---- 92_ui-layers.js ---- */
// ================= UI 레이어 정리: 창 상호 배타 · z-index 단일 기준 =================
// z-index 기준(낮음→높음): 서랍(8) < 시설 창(26: 무기고·구조물·공방) < 알림/배너(40·110) < 로비/종료 오버레이(90) < 설정(120) < 툴팁(200).
// 설정 창은 로비(메인 화면) 오버레이보다 위에 떠야 하므로 120, 토스트는 로비/창 위에서도 보여야 하므로 110.
(function(){
  const st=document.createElement('style');
  st.textContent=`#settings{z-index:120!important}#toast{z-index:110}#banner{z-index:40}
#armMenu,#stMenu,#wsPanel{z-index:26!important}#spPanel{z-index:100}`;
  document.head.appendChild(st);
})();
// 시설 창(무기고·구조물 강화·공방)은 한 번에 하나만. 다른 창이나 서랍(건설·상점)을 열면 나머지는 닫는다.
function uiClosePanels(except,keepDrawers){
  if(except!=='armMenu'){const m=document.getElementById('armMenu');if(m&&!m.hidden)m.hidden=true;}
  if(except!=='stMenu'){const m=document.getElementById('stMenu');if(m&&!m.hidden)m.hidden=true;}
  if(except!=='wsPanel'&&typeof wsClose==='function'&&typeof wsPanelId!=='undefined'&&wsPanelId!==null)wsClose();
  if(!keepDrawers){try{closeBuildDrawer();closeShop();}catch(e){}}
}
{const _am=window.armMenu;if(_am)window.armMenu=function(v){if(v)uiClosePanels('armMenu');return _am(v);};}
{const _sm=window.structMenu;if(_sm)window.structMenu=function(o){const r=_sm(o);if(r)uiClosePanels('stMenu');return r;};}
{const _wp=wsPanelOpen;wsPanelOpen=function(o){uiClosePanels('wsPanel');return _wp(o);};}
{const _ob=openBuildDrawer;openBuildDrawer=function(){uiClosePanels();return _ob();};}
{const _os=openShop;openShop=function(){const m=document.getElementById('armMenu');uiClosePanels();return _os();};}
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const a=document.getElementById('armMenu');if(a&&!a.hidden)a.hidden=true;
});
