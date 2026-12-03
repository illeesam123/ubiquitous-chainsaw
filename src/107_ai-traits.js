// ================= AI 특성 표기 · 플레이어 자동 전투 =================
// · 적 이름은 AI 특성(AITRAIT 의 name)으로 표기한다. 형식은 02_constants.js 의 TEAMNAME 에서 바꾼다.
// · 특성은 깃발 배치 직전에 정해 두어(군집형은 배치·경제가 다르다) 시작 화면부터 이름이 보이게 한다.
// · 플레이어는 상단 '자동 전투' 선택으로 특성을 골라 자기 팀을 AI 에게 맡길 수 있다(수동으로 되돌릴 수 있음).
function aiRollPersona(A){
  let r=Math.random(),pick='balanced';
  const tot=Object.values(AITRAIT).reduce((a,t)=>a+t.w,0);r*=tot;
  for(const k in AITRAIT){r-=AITRAIT[k].w;if(r<=0){pick=k;break;}}
  A.persona=pick;if(A.side===undefined)A.side=Math.random()<.5?-1:1;return pick;
}
function refreshTeamNames(){
  if(!G||!G.teams)return;
  const ally=!!(G.cfg&&G.cfg.mode==='reclaim'),cnt={};
  for(const T of G.teams)if(T.id>0&&T.ai&&T.ai.persona)cnt[T.ai.persona]=(cnt[T.ai.persona]||0)+1;
  const seen={};
  for(const T of G.teams){
    if(T.id===0){T.name=T.auto?TEAMNAME.auto(AITRAIT[T.auto].name):TEAMNAME.player();continue;}
    const p=T.ai&&T.ai.persona,tr=p&&AITRAIT[p];if(!tr)continue;   // 특성이 없으면(수비전 웨이브 등) 기존 이름 유지
    const idx=seen[p]||0;seen[p]=idx+1;const dup=cnt[p]>1?String.fromCharCode(65+idx):'';
    T.name=(ally?TEAMNAME.ally:TEAMNAME.enemy)(tr.name,dup);
  }
}
{const _pf=aiPlaceFlags;aiPlaceFlags=function(){
  if(G&&G.teams)for(const T of G.teams)if(T.id>0&&T.ai&&!T.ai.persona&&!(G.cfg&&G.cfg.mode==='defense'))aiRollPersona(T.ai);
  const r=_pf.apply(this,arguments);refreshTeamNames();return r;};}
// ---- 플레이어 자동 전투 ----
function autoBattleOk(){return !!(G&&G.teams&&G.teams[0]&&G.cfg&&G.cfg.mode!=='defense'&&!G.edit);}
function autoBattleSet(p){
  const T=G&&G.teams&&G.teams[0];if(!T||(p&&!AITRAIT[p]))return false;
  if(!p){
    if(T.auto&&T.ai)T.ai.persona=T.autoPrev||T.ai.persona;
    T.human=true;T.auto=null;refreshTeamNames();toast('자동 전투를 끄고 직접 지휘합니다');return true;
  }
  if(!autoBattleOk())return false;
  const A=T.ai||(T.ai={next:3,nb:10,nr:0,bi:0,na:0});
  if(!T.auto)T.autoPrev=A.persona;
  A.persona=p;if(A.side===undefined)A.side=Math.random()<.5?-1:1;
  A.parts=undefined;A.attackAt=undefined;A.purge=null;
  for(const u of G.units)if(u.team===0)u.sel=false;
  T.human=false;T.auto=p;refreshTeamNames();
  toast(`자동 전투: ${AITRAIT[p].name}이 아군을 지휘합니다`);return true;
}
function autoBattleUi(){
  if($('selAuto')||!$('bPause'))return;
  const s=document.createElement('select');s.id='selAuto';s.className='btn';s.title='AI 특성을 골라 아군을 자동으로 지휘시킵니다';
  s.innerHTML='<option value="">🖐 수동 지휘</option>'+Object.entries(AITRAIT).map(([k,t])=>`<option value="${k}" title="${t.desc}">🤖 자동 · ${t.name}</option>`).join('');
  s.style.cssText='background:var(--panel,#1b1e14);padding:0 6px';
  s.onchange=()=>{if(!autoBattleSet(s.value||null))s.value=(G&&G.teams&&G.teams[0]&&G.teams[0].auto)||'';};
  $('bPause').parentNode.insertBefore(s,$('bPause'));
}
function autoBattleSync(){
  const s=$('selAuto');if(!s)return;
  const ok=autoBattleOk()&&G.phase!=='setup',want=(G&&G.teams&&G.teams[0]&&G.teams[0].auto)||'';
  s.disabled=!ok;s.style.opacity=ok?'':'.45';if(s.value!==want)s.value=want;
}
autoBattleUi();
{const _h=updateHUD;updateHUD=function(){const r=_h.apply(this,arguments);try{autoBattleSync();}catch(e){}return r;};}
