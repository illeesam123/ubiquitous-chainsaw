// ================= 세력(제삼자) 레지스트리 · 캠프 종류 =================
// 새 적군/동맹 세력을 추가하려면:  addFaction({id,name,team,col,hostile,sprOwn,spawnCamp})  한 번 호출하면 된다.
//  - team     : 유닛/구조물이 쓰는 팀 번호(0~3 은 플레이어/AI 전용, 자경단=9, 새 세력은 10+)
//  - hostile  : true 면 모든 플레이어 팀의 적, false 면 동맹(isAllyT 로 판정)
//  - sprOwn   : 자연 생성 구조물(탑·포·지뢰…)이 빌려 쓸 기존 SVG 의 팀 칸(새 SVG 를 굽지 않고 기존 에셋 재사용)
//  - spawnCamp: (rnd,camp)=>void  캠프에 세력 병력을 배치
// 새 캠프 종류는 addCampKind({id,w,faction,build}) — w 는 뽑힐 가중치, build(r,x,y,camp)는 캠프 내용을 놓는다.
const FACTIONS={};
function addFaction(d){d.hostile=d.hostile!==false;d.sprOwn=d.sprOwn==null?1:d.sprOwn;FACTIONS[d.id]=d;return d;}
const facById=(id)=>FACTIONS[id]||null;
const facByTeam=(t)=>{for(const k in FACTIONS)if(FACTIONS[k].team===t)return FACTIONS[k];return null;};
const FAC_SPR_TYPES=new Set(['tower','mortar','mine','bunker','mg']);   // 세력 소유 구조물: 기존 팀 SVG 재사용
// 세력 동맹 판정: 비적대 세력은 모든 플레이어 팀과 동맹
{const _al=isAllyT;isAllyT=function(a,b){
  if(_al(a,b))return true;
  const fa=facByTeam(a),fb=facByTeam(b);
  if(fa&&!fa.hostile&&b>=0&&b<=3)return true;
  if(fb&&!fb.hostile&&a>=0&&a<=3)return true;
  if(fa&&fb&&fa===fb)return true;
  return false;
};}
// 자연 생성 구조물의 스프라이트 키: 세력(기본 자경단)의 sprOwn 칸으로 바꿔 기존 SVG 를 쓴다
{const _sk=sprKey;sprKey=function(o,biome){
  const k=_sk(o,biome);
  if(!k||!o.natural||!FAC_SPR_TYPES.has(o.type))return k;
  const f=FACTIONS[o.fac||'militia'];if(!f)return k;
  const a=k.split('|');a[7]=String(f.sprOwn);
  if(SPR.kr){const b=SPR.kr.split('|');b[7]=String(f.sprOwn);SPR.kr=b.join('|');}
  return a.join('|');
};}
// ---- 자경단 ----
addFaction({id:'militia',name:'자경단',team:9,col:'#222',hostile:true,sprOwn:1,
  spawnCamp(rnd,c){
    G.militia=G.militia||[];
    const f=c.flag&&G.obSet.has(c.flag)?c.flag:null,cx0=f?f.x+.5:c.x+.5,cy0=f?f.y+.5:c.y+.5;
    const g=milGroup(cx0,cy0,f?3:4,f?{fixed:true,flag:f}:{});
    g.n=milFill(rnd,g,milGuns(rnd,3+Math.floor(rnd()*4),.25),3.2,.35);
    if(g.n<=0)G.militia.splice(G.militia.indexOf(g),1);
    for(const tw of c.towers||[]){if(!G.obSet.has(tw))continue;const tg=milGroup(tw.x+.5,tw.y+.5,1.6,{fixed:true,post:tw});tg.n=milFill(rnd,tg,['sniper'],1.4,0);if(tg.n<=0)G.militia.splice(G.militia.indexOf(tg),1);}
  }});
// ---- 캠프 종류 ----
const CAMP_KINDS={};
function addCampKind(d){CAMP_KINDS[d.id]=d;return d;}
function pickCampKind(r){
  const L=Object.values(CAMP_KINDS),tot=L.reduce((a,k)=>a+(k.w||1),0);let v=r()*tot;
  for(const k of L){v-=(k.w||1);if(v<=0)return k;}return L[0];
}
