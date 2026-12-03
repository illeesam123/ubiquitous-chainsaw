// ================================================================
// 핵심: 에셋 경로·전처리·상수·유틸
// 합쳐진 모듈(원래 파일): 00_assets.js, 01_preamble.js, 02_constants.js, 03_util.js
// ================================================================

/* ---- 00_assets.js ---- */
// 음악 에셋 경로 (base64 내장 → 외부 mp3 파일)
const MUS_SRC={calm:'assets/music/calm.mp3',battle:'assets/music/battle.mp3',pit:'assets/music/pit.mp3'};

/* ---- 01_preamble.js ---- */

'use strict';

/* ---- 02_constants.js ---- */
// ================= 상수 / 정의 =================
const TEAM_COL=['#4f8fd6','#d9534f','#e0a82e','#a56bd6','#f2f2f2'];   // 5인 개인전의 5번째 팀은 흰색
const TEAM_NAME=['아군','적군 A','적군 B','적군 C','적군 D'];   // AI 성향이 정해지기 전(로비·초기)의 임시 이름
// ---- AI 특성(성향) 표: 표기 이름·설명·추첨 가중치는 여기 한 곳에서 바꾼다 ----
const AITRAIT={
  aggressive:{name:'공세형',desc:'빠르게 몰아붙이는 공격 위주. 돌격 전술을 자주 쓰고 수비 병력은 적게 둔다.',w:.2},
  defensive:{name:'수비형',desc:'참호·기관총·벙커로 진지를 굳히고 천천히 진군한다.',w:.2},
  tricky:{name:'교란형',desc:'덤불 매복과 측면 우회로 허를 찌른다.',w:.2},
  balanced:{name:'균형형',desc:'정면·측면·매복을 고르게 섞는 표준형.',w:.2},
  swarm:{name:'군집형',desc:'폭발 드론을 대량 생산해 한꺼번에 적진에 돌입시킨다.',w:.2}
};
// 특성이 아직 없으면 가중치대로 하나 뽑아 A.persona 에 넣는다(이미 있으면 그대로 둔다 — 여러 곳에서 불려도 안전)
function aiRollPersona(A){
  if(A.persona)return A.persona;
  let r=Math.random()*Object.values(AITRAIT).reduce((a,t)=>a+t.w,0),pick='balanced';
  for(const k in AITRAIT){r-=AITRAIT[k].w;if(r<=0){pick=k;break;}}
  A.persona=pick;if(A.side===undefined)A.side=Math.random()<.5?-1:1;return pick;
}
// ---- 표기 이름 형식: 이름을 바꾸고 싶으면 이 함수들만 고치면 된다 ----
//   trait: 특성 이름 · dup: 같은 특성이 둘 이상일 때 구분용 알파벳('A','B',…) 또는 ''
const TEAMNAME={
  player:()=>'아군',
  auto:trait=>`아군 · 자동(${trait})`,          // 플레이어가 자동 전투를 켠 경우
  enemy:(trait,dup)=>dup?`${trait} ${dup}`:trait,   // 예: '공세형', 같은 특성이 둘이면 '공세형 A'
  ally:(trait,dup)=>dup?`동맹 ${trait} ${dup}`:`동맹 ${trait}`   // 동맹 되찾기 모드
};
const SPEED=2.1, DIG_WORK=4, MAXW=5, VIS_R=9.5;
const RIFLE={dmg:14,int:.95,range:8,cost:.5,acc:.9};
const RK=['money','bullets','metal','wood'];
const RN={money:'달러',bullets:'총알',metal:'금속',wood:'나무'};
const OB={
  tree:{n:'나무',hp:60,absorb:.25,block:false,demo:4,gain:{wood:[7,13]}},
  rock:{n:'바위',hp:240,absorb:.6,block:true,demo:8,gain:{metal:[22,40]}},
  house:{n:'폐가',building:true,ammo:12,hp:320,absorb:.55,block:true,demo:14,gain:{wood:[8,12],metal:[2,4],money:[10,30]},slots:3,gun:{dmg:20,int:.8,range:9.5,cost:.6,acc:.9},collapse:25},
  shed:{n:'헛간',building:true,ammo:6,hp:170,absorb:.45,block:true,demo:8,gain:{wood:[5,9],money:[0,14]},slots:1,gun:{dmg:16,int:.9,range:8.5,cost:.5,acc:.9},collapse:12},
  ruin:{n:'무너진 건물',building:true,ammo:4,size:2,hp:300,absorb:.68,block:false,demo:11,gain:{metal:[3,7],wood:[1,4]},slots:2,gun:{dmg:15,int:.9,range:8,cost:.5,acc:.85},collapse:6},
  warehouse:{n:'창고',building:true,ammo:24,size:2,hp:640,absorb:.6,block:true,demo:20,gain:{wood:[12,20],metal:[8,14],money:[20,50]},slots:4,gun:{dmg:18,int:.75,range:9,cost:.55,acc:.9},collapse:20},
  apartment:{n:'콘크리트 아파트',building:true,ammo:45,size:3,hp:1400,absorb:.74,block:true,demo:34,gain:{metal:[18,30],wood:[4,8],money:[40,90]},slots:6,gun:{dmg:22,int:.7,range:11,cost:.6,acc:.92},collapse:30},
  rubble:{n:'건물 잔해',nodemo:true,size:1,hp:420,absorb:.7,block:false,slots:1,gun:{dmg:14,int:.95,range:7.5,cost:.5,acc:.82},collapse:0},
  rubble2:{n:'건물 잔해',nodemo:true,size:2,hp:850,absorb:.72,block:false,slots:2,gun:{dmg:15,int:.9,range:8,cost:.5,acc:.85},collapse:0},
  rubble3:{n:'건물 잔해',nodemo:true,size:3,hp:1500,absorb:.76,block:false,slots:4,gun:{dmg:16,int:.9,range:8.5,cost:.5,acc:.86},collapse:0},
  fence:{n:'울타리',hp:110,absorb:.35,block:false,demo:3,gain:{wood:[2,4]},slots:1,gun:{dmg:16,int:.85,range:8.5,cost:.5,acc:.9},collapse:6},
  crate:{n:'보급 상자',hp:40,absorb:.2,block:false,demo:2,gain:'crate'},
  sandbag:{n:'모래주머니',hp:150,absorb:.5,block:false,demo:2,build:3,cost:{money:6,wood:2}},
  wire:{n:'철조망',hp:70,absorb:.1,block:false,demo:2,build:3,cost:{metal:3,wood:1}},
  tower:{n:'감시탑',hp:230,absorb:.5,block:false,demo:6,build:12,cost:{money:20,wood:14,metal:4},slots:1,gun:{dmg:26,int:1.1,range:11,cost:1,acc:.95},collapse:30},
  mg:{n:'기관총좌',hp:260,absorb:.6,block:false,demo:6,build:14,cost:{money:40,wood:6,metal:12,bullets:20},slots:2,gun:{dmg:9,int:.2,range:9.5,cost:.5,acc:.8},collapse:18},
  bunker:{n:'벙커',hp:900,absorb:.75,block:true,size:2,demo:16,build:40,cost:{money:50,wood:16,metal:14},slots:4,gun:{dmg:16,int:.6,range:8.5,cost:.5,acc:.9},collapse:12},
  mortar:{n:'박격포 진지',hp:300,absorb:.45,block:false,demo:9,build:34,cost:{money:55,wood:8,metal:22,bullets:30},slots:2,range:16,interval:7.5,shell:58,trenchDmg:105},
  medbay:{n:'의무 막사',hp:380,absorb:.5,block:false,demo:10,build:26,cost:{money:48,wood:18,metal:8},slots:2,staff:1,beds:2,heal:5,healRange:5.2,retreatAt:.45},
  workshop:{n:'공방',building:true,size:2,hp:560,absorb:.55,block:true,demo:16,build:24,cost:{metal:100}},
  drone:{n:'폭발 드론',size:1,build:12,cost:{metal:50}},
  // 차량은 작업 시스템의 비용·제작 시간만 공유하며, 장애물 대신 독립 엔티티로 생성된다.
  tank:{n:'전차',size:1,build:48,cost:{money:130,metal:45,bullets:60}},
  truck:{n:'수송트럭',size:1,build:28,cost:{money:75,metal:18,wood:6,bullets:10}},
  heli:{n:'헬리콥터',size:1,build:50,cost:{money:140,metal:50,bullets:60}}
};
const BUILDS=['sandbag','wire','tower','mg','bunker','mortar','medbay','workshop','tank','truck','heli','drone'];
const VEH={
  tank:{hp:850,speed:1.25,range:12,interval:3.5,damage:38,ammo:4,blast:1.35,trenchDmg:72,armor:.35,crew:3},
  truck:{hp:430,speed:4.2,range:0,interval:0,damage:0,ammo:0,blast:0,trenchDmg:0,armor:.15,cargo:180,supply:2.2,supplyRange:5.5,crew:1,seats:8},
  heli:{hp:340,speed:3.3,range:0,interval:0,damage:0,ammo:0,blast:0,trenchDmg:0,armor:.1,crew:1,seats:4,air:true,rangeBonus:4,takeoff:2.4,landing:2.2},
  drone:{hp:95,speed:5.4,range:0,interval:0,damage:0,ammo:0,blast:0,trenchDmg:0,armor:0,crew:0,air:true}
};
let G=null;
const WEATHER={clear:{name:'맑음',icon:'☀',sight:1,acc:1,speed:1,work:1},rain:{name:'비',icon:'🌧',sight:.82,acc:.88,speed:.86,work:.82},snow:{name:'눈',icon:'❄',sight:.72,acc:.78,speed:.72,work:.68},fog:{name:'안개',icon:'〰',sight:.52,acc:.76,speed:1,work:1},storm:{name:'폭풍우',icon:'⛈',sight:.66,acc:.8,speed:.8,work:.7},blizzard:{name:'폭설',icon:'🌨',sight:.5,acc:.68,speed:.6,work:.5}};
function weatherSight(){return WEATHER[G?.weather?.type||'clear'].sight*(G?.weather?.night?.72:1);}
function weatherAccuracy(){return WEATHER[G?.weather?.type||'clear'].acc*(G?.weather?.night?.84:1);}
function weatherSpeed(){return WEATHER[G?.weather?.type||'clear'].speed;}
function weatherWork(){return WEATHER[G?.weather?.type||'clear'].work;}
let controlGroups=Array.from({length:5},()=>[]);

/* ---- 03_util.js ---- */
// ================= 유틸 / 난수 =================
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const rint=(r,a,b)=>a+Math.floor(r()*(b-a+1));
function hashStr(s){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
  return ()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return (h^=h>>>16)>>>0;};}
function mulberry(a){return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function lat(r){const a=new Float32Array(1024);for(let i=0;i<1024;i++)a[i]=r();return a;}
function vn(l,x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const a=l[((yi&31)<<5)|(xi&31)],b=l[((yi&31)<<5)|((xi+1)&31)],c=l[(((yi+1)&31)<<5)|(xi&31)],d=l[(((yi+1)&31)<<5)|((xi+1)&31)];
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
const inb=(x,y)=>x>=0&&y>=0&&x<G.w&&y<G.h;
function fxPush(f){if(G.fx.length<400)G.fx.push(f);}

// ================= 툴팁 · 능력치 표시 (일괄) =================
// 목록(상점·건설·무기고·강화)에는 기본적으로 능력치 한 줄(statLine)만 보이고, 설명문은 마우스를 올리면 툴팁으로 뜬다.
// 새 항목 추가 방법: 해당 데이터(WEAP·EXP·OB·VEH·UPT …)에 수치와 desc 만 넣으면 된다.
//   · 새 종류가 필요하면 tipReg('종류', (id,n)=>({t:이름, col:색, stats:[[라벨,값],…], d:설명, ex:부가문구})) 로 한 번 등록
//   · 템플릿에서는 `${tipStats('종류:id')}` 로 능력치 줄, `${tipAttr('종류:id')}` 로 호버 속성을 붙인다.
const TIPREG={};
function tipReg(kind,fn){TIPREG[kind]=fn;}
function tipGet(key){const p=String(key).split(':'),f=TIPREG[p[0]];if(!f)return null;try{return f(p[1],p[2]);}catch(e){return null;}}
function statLine(stats){return (stats||[]).filter(s=>s&&s[1]!==undefined&&s[1]!==null&&s[1]!=='').map(s=>`${s[0]} ${s[1]}`).join(' · ');}
function tipStats(key){const d=tipGet(key);return d?statLine(d.stats):'';}
function statRows(key){const d=tipGet(key);return d?(d.stats||[]).filter(x=>x&&x[1]!==undefined&&x[1]!=='').map(x=>`${x[0]} ${x[1]}`).join('<br>'):'';}
function tipAttr(key){return `data-tip="${key}"`;}
(function(){
  const el=document.createElement('div');el.id='tip';el.hidden=true;document.body.appendChild(el);
  let cur=null;
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function show(k,e){
    const d=tipGet(k);if(!d||(!d.d&&!(d.stats&&d.stats.length))){el.hidden=true;return;}
    if(cur!==k){cur=k;
      el.innerHTML=`<b${d.col?` style="color:${d.col}"`:''}>${esc(d.t||'')}</b>${d.stats&&d.stats.length?`<div class="ts">${d.stats.filter(x=>x&&x[1]!==undefined&&x[1]!=='').map(x=>`<div><span>${esc(x[0])}</span> ${esc(x[1])}</div>`).join('')}</div>`:''}${d.d?`<div class="td">${esc(d.d)}</div>`:''}${d.ex?`<div class="ts">${esc(d.ex)}</div>`:''}`;}
    el.hidden=false;
    const W=innerWidth,H=innerHeight,w=el.offsetWidth,h=el.offsetHeight;
    let x=e.clientX+14,y=e.clientY+16;if(x+w>W-6)x=Math.max(6,e.clientX-w-14);if(y+h>H-6)y=Math.max(6,e.clientY-h-12);
    el.style.left=x+'px';el.style.top=y+'px';
  }
  document.addEventListener('mousemove',e=>{
    const t=e.target&&e.target.closest?e.target.closest('[data-tip]'):null;
    if(!t){if(!el.hidden){el.hidden=true;cur=null;}return;}
    show(t.dataset.tip,e);
  },{passive:true});
  document.addEventListener('mouseleave',()=>{el.hidden=true;cur=null;});
  document.addEventListener('scroll',()=>{el.hidden=true;cur=null;},true);
})();
// 공통 종류: 건물(OB) · 차량(VEH)
const OBDESC={
  sandbag:'가벼운 엄폐물. 병사가 지나갈 수 있고 총탄을 일부 막아 줍니다. 강화하면 통행 불가 방벽이 됩니다.',
  wire:'넘어가는 모든 적에게 체력 피해를 줍니다. 방어선 앞에 깔아 두세요.',
  tower:'주둔 병사의 사거리와 성능을 높이는 감시 시설. 강화하면 엄폐·저격 진지가 됩니다.',
  mg:'HESCO 방벽 초소. 2명이 주둔해 속사하며 강화하면 위장·방호가 좋아집니다.',
  bunker:'튼튼한 콘크리트 거점. 4명이 주둔하고 주둔병의 무기 성능 평균이 전원에게 적용됩니다.',
  mortar:'병사 없이 근거리 목표를 자동 사격하는 감시포. 강화하면 소이포·SAM 터렛이 됩니다.',
  medbay:'부상병을 치료하는 구급함. 주둔할 수 없는 장애물이며 강화하면 동시에 치료하는 인원이 늘어납니다.',
  tank:'중장갑 전차. 승무원 3명이 필요하며 사거리가 길고 범위 피해를 줍니다.',
  truck:'병력과 보급품을 실어 나르는 수송트럭. 가까운 아군 참호에 탄약을 공급합니다.',
  heli:'병력을 태워 빠르게 이동시키는 수송 헬리콥터.'
};
// 건물·차량 공통 능력치 순서: 체력 | 주둔 | 피해(단일/광역) | 사거리 | 건설 | 재료
function dmgText(one,area){return [one?'단일 '+one:'',area?'광역 '+area:''].filter(Boolean).join(' / ')||'—';}
tipReg('ob',id=>{
  const d=OB[id],v=VEH[id],g=d.gun,c=Object.entries(d.cost||{}).map(([k,n])=>`${RN[k]} ${n}`).join(' · ');
  const one=v?v.damage:g?g.dmg:0,area=v?(v.blast?v.damage:0):d.shell||0,rng=v?v.range:g?g.range:d.range;
  return {t:d.n,stats:[['체력',v?v.hp:d.hp],['주둔',v?(v.seats?v.seats+'명 탑승':'—'):d.slots?d.slots+'명':'—'],['피해',dmgText(one,area)],['사거리',rng||'—'],['건설',d.build+'초'],['재료',c]],d:OBDESC[id]||d.desc};
});
