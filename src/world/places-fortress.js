// ================================================================
// world · places-fortress
// 합쳐진 모듈(원래 파일): 71_fortress.js, 95b_factions.js, 96_camps.js
// ================================================================

/* ---- 71_fortress.js ---- */
// ================= fortress 시드 =================
// 4면이 1층 평지인 정사각 맵. 한가운데에 거대한 호수 + 그 안의 네모난 섬. 섬의 모서리마다 4층짜리 절벽 계단이 솟아 있고,
// 그 위 2강화 감시탑에는 움직이지 않는 자경단 저격수가 올라가 있다. 섬 안에는 금광석이 가득한 동굴 입구·벙커·소이포가 흩어져 있고,
// 호수에서 섬으로는 사방에서 좁은 둑길 하나씩만 이어진다. 맵의 네 귀퉁이에는 언덕과 마을(자경단 · 2강화 감시포=SAM 터렛)이 있다.
function fortressGeo(){
  const w=G.w,h=G.h,m=Math.min(w,h);
  return {w,h,m,cx:Math.round((w-1)/2),cy:Math.round((h-1)/2),LH:Math.round(m*.27),IH:Math.round(m*.15),CL:8};   // CL: 모서리 절벽 한 변(칸)
}
// 귀퉁이 언덕 높이 지도(48_layers.js genHills 가 G._hillF 를 쓴다)
function fortressHillF(){
  const g=fortressGeo(),F=new Int8Array(G.N),hr=Math.round(g.m*.1);
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    const hx=sx<0?Math.round(g.m*.1):G.w-1-Math.round(g.m*.1),hy=sy<0?Math.round(g.m*.1):G.h-1-Math.round(g.m*.1);
    for(let y=hy-hr-3;y<=hy+hr+3;y++)for(let x=hx-hr-3;x<=hx+hr+3;x++){
      if(x<1||y<1||x>=G.w-1||y>=G.h-1)continue;
      const d=Math.hypot(x-hx,y-hy)+(hsh(x*.9,y*1.1)-.5)*2.4;
      const f=d<hr*.5?2:d<hr?1:0;if(f>F[y*G.w+x])F[y*G.w+x]=f;
    }
  }
  return F;
}
const FORT_T={id:-1,name:'자경단',res:{bullets:1e9,money:0,wood:0,metal:0}};   // 중립 포탑이 쓰는 가상 팀(탄약 무한)
function fortCorner(g,sx,sy,a,b){return [sx<0?g.cx-g.IH+a:g.cx+g.IH-a,sy<0?g.cy-g.IH+b:g.cy+g.IH-b];}
function genFortress(r){
  const g=fortressGeo(),w=G.w,h=G.h,bio=G.biome,nat=(t,x,y,lv)=>{const o=addOb(t,x,y,-1);if(!o)return null;o.natural=true;o.team=-1;o.occTeam=-1;o.fort=true;if(lv){o.lv=lv;o.max=Math.round(o.max*(t==='mortar'?1.1:1.35));o.hp=o.max;}return o;};
  // 1) 깨끗한 평지로 정리(바이옴 물웅덩이 제거) + 호수 · 섬
  for(let i=0;i<G.N;i++){if(G.tt[i]===2||G.tt[i]===4){G.tt[i]=0;G.mm[i]=0;G.ground[i]=tileColor(bio,0,hsh(i%w,(i/w)|0));}}
  const inLake=(x,y)=>Math.pow(Math.abs(x-g.cx),3)+Math.pow(Math.abs(y-g.cy),3)<=Math.pow(g.LH,3);
  const inIsle=(x,y)=>Math.abs(x-g.cx)<=g.IH&&Math.abs(y-g.cy)<=g.IH;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    if(!inLake(x,y)||inIsle(x,y))continue;const i=y*w+x;
    G.tt[i]=2;G.mm[i]=0;G.dec[i]=0;G.ground[i]=tileColor(bio,2,hsh(x,y));G.gq[i]=Math.min(3,(hsh(x,y)*4)|0);G.lv[i]=GROUND_LV;G.sl[i]=0;G.trench[i]=0;G.road[i]=0;
  }
  for(let y=g.cy-g.IH;y<=g.cy+g.IH;y++)for(let x=g.cx-g.IH;x<=g.cx+g.IH;x++){const i=y*w+x;G.tt[i]=0;G.mm[i]=0;G.dec[i]=0;G.ground[i]=tileColor(bio,0,hsh(x,y));G.lv[i]=GROUND_LV;G.sl[i]=0;}
  // 2) 사방 둑길(폭 3): 호수 가장자리 ↔ 섬
  for(let d=g.IH+1;d<=g.LH+1;d++)for(let k=-1;k<=1;k++)for(const [x,y] of [[g.cx+k,g.cy-d],[g.cx+k,g.cy+d],[g.cx-d,g.cy+k],[g.cx+d,g.cy+k]]){if(x>0&&y>0&&x<w-1&&y<h-1&&G.tt[y*w+x]===2)G.up[y*w+x]=1;}
  // 3) 섬 모서리: 4층 절벽 계단(칸 간격 2칸, 한 층씩 올라가는 벽)
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])for(let a=0;a<g.CL;a++)for(let b=0;b<g.CL;b++){
    const [x,y]=fortCorner(g,sx,sy,a,b),i=y*w+x,F=4-Math.floor(Math.max(a,b)/2);
    G.lv[i]=GROUND_LV+2*F;G.sl[i]=0;G.road[i]=0;G.trench[i]=0;
  }
  G.hill=true;
  // 4) 섬 내부: 금광 동굴 · 입구 · 벙커 · 소이포
  fortressCaves(r,g);
  const free=(x,y,s)=>{for(let dy=0;dy<s;dy++)for(let dx=0;dx<s;dx++){const i=(y+dy)*w+x+dx;if(!inb(x+dx,y+dy)||G.obst[i]||G.tt[i]===2||G.mouth[i]||G.lv[i]!==GROUND_LV||G.sl[i])return false;}return true;};
  const farCorner=(x,y)=>{for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const [qx,qy]=fortCorner(g,sx,sy,0,0);if(Math.abs(x-qx)<g.CL+1&&Math.abs(y-qy)<g.CL+1)return false;}return true;};
  const placed=[],spot=(s,gap)=>{for(let t=0;t<200;t++){const x=g.cx+rint(r,-g.IH+2,g.IH-2-s+1),y=g.cy+rint(r,-g.IH+2,g.IH-2-s+1);
    if(!farCorner(x,y)||!free(x,y,s)||placed.some(p=>Math.hypot(p[0]-x,p[1]-y)<gap))continue;placed.push([x,y]);return [x,y];}return null;};
  for(let k=0;k<Math.max(6,Math.round(g.m/12));k++){const p=spot(2,5);if(p)nat('bunker',p[0],p[1],0);}
  for(let k=0;k<Math.max(6,Math.round(g.m/12));k++){const p=spot(1,5);if(p)nat('mortar',p[0],p[1],1);}   // 소이포
  // 모서리 절벽 위 2강화 감시탑: 꼭대기 + 3층 가장자리 두 곳
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]])for(const [a,b] of [[0,0],[3,0],[0,3]]){const [x,y]=fortCorner(g,sx,sy,a,b);nat('tower',x,y,2);}
  // 5) 귀퉁이 마을(+ 2강화 감시포 SAM 터렛)
  G.fort={cx:g.cx,cy:g.cy,LH:g.LH,IH:g.IH,villages:[]};
  const vc=Math.round(g.m*.2),VC=[];
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    const cx=sx<0?vc:w-1-vc,cy=sy<0?vc:h-1-vc,R=6,hs=[];VC.push([cx,cy]);
    const gap=(x,y,s)=>hs.every(p=>Math.max(x-(p.x+p.s),p.x-(x+s),y-(p.y+p.s),p.y-(y+s))>=1);
    roadLine(cx-R-1,cy,cx+R+1,cy,1,false,r);roadLine(cx,cy-R-1,cx,cy+R+1,1,false,r);
    const plan=['apartment','warehouse'];for(let j=0;j<rint(r,5,7);j++)plan.push('house');for(let j=0;j<rint(r,2,3);j++)plan.push('shed');for(let j=0;j<rint(r,1,2);j++)plan.push('ruin');
    for(const type of plan){const sz=OB[type].size||1;for(let t=0;t<80;t++){const x=cx+Math.round((r()+r()-1)*R)-(sz>>1),y=cy+Math.round((r()+r()-1)*R)-(sz>>1);if(!gap(x,y,sz))continue;if(addOb(type,x,y)){hs.push({x,y,s:sz});break;}}}
    for(let j=0;j<rint(r,3,6);j++){const x=cx+rint(r,-R-1,R+1),y=cy+rint(r,-R-1,R+1);if(inb2(x,y)&&gap(x,y,1))addOb('fence',x,y);}
    const sam=[];for(let t=0,n=0;t<120&&n<2;t++){const x=cx+rint(r,-R-2,R+2),y=cy+rint(r,-R-2,R+2);if(!gap(x,y,1)||!free(x,y,1)||sam.some(p=>Math.hypot(p[0]-x,p[1]-y)<5))continue;if(nat('mortar',x,y,2)){sam.push([x,y]);hs.push({x,y,s:1});n++;}}
    G.fort.villages.push({x:cx,y:cy,R});
  }
  for(let i=0;i<4;i++)roadLine(VC[i][0],VC[i][1],VC[(i+1)%4][0],VC[(i+1)%4][1],2,false,r);
  // 6) 들판에 드문 나무·바위
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
    if(inLake(x,y)||G.road[y*w+x]||G.lv[y*w+x]!==GROUND_LV||G.sl[y*w+x]||VC.some(v=>Math.hypot(v[0]-x,v[1]-y)<9))continue;
    if(r()<.012)addOb(r()<.7?'tree':'rock',x,y);
  }
}
// 섬 아래 금광 동굴: 중앙 대형 방 + 사방 입구방 + 사선 방, 철로로 연결
function fortressCaves(r,g){
  const w=G.w,h=G.h,carve=(x,y)=>{if(inb(x,y)&&G.tt[y*w+x]!==2)G.under[y*w+x]=CAVE;};
  const room=(cx,cy,R)=>{for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(Math.hypot(dx,dy)<R+.3-r()*.5)carve(cx+dx,cy+dy);};
  const link=(ax,ay,bx,by)=>{let x=ax,y=ay;while(x!==bx||y!==by){if(x!==bx&&(y===by||r()<.6))x+=Math.sign(bx-x);else y+=Math.sign(by-y);carve(x,y);carve(x+1,y);carve(x,y+1);G.urail[y*w+x]=1;}};
  const off=Math.round(g.IH*.64);
  room(g.cx,g.cy,6);
  const mouths=[[g.cx+off,g.cy],[g.cx-off,g.cy],[g.cx,g.cy+off],[g.cx,g.cy-off]];
  for(const [x,y] of mouths){room(x,y,3);link(g.cx,g.cy,x,y);}
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const x=g.cx+sx*Math.round(g.IH*.45),y=g.cy+sy*Math.round(g.IH*.45);room(x,y,3);link(g.cx,g.cy,x,y);}
  for(const [x,y] of mouths){const i=y*w+x;const o=G.obst[i];if(o)removeOb(o);G.trench[i]=0;G.mouth[i]=1;G.under[i]=CAVE;G.urail[i]=0;G.trans.push(i);}
}
// 광석: 철광석 대부분을 금광석으로 바꾸고, 동굴 가장자리에 금광석을 대량으로 심는다
const _newGameF=newGame;
newGame=function(cfg){
  const g=_newGameF(cfg)||G;
  if(g.special!=='fortress'||!g.ore)return g;
  const w=g.w,h=g.h,r=mulberry(hashStr(g.cfg.seed+'#gold')),adj=(i)=>{const x=i%w,y=(i/w)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy;if(a<0||b<0||a>=w||b>=h||!g.under[b*w+a])return true;}return false;};
  for(let i=0;i<g.N;i++){
    if(g.under[i]!==CAVE||g.mouth[i])continue;
    if(g.ore[i]===1&&r()<.85)g.ore[i]=2;
    else if(!g.ore[i]&&!g.urail[i]&&adj(i)&&r()<.5)g.ore[i]=2;
  }
  return g;
};
// ---- 자경단 배치 ----
function genFortressMilitia(rnd){
  G.militia=[];
  const cap=(g)=>{for(const c of G.civs.filter(q=>q.grp===g)){if(g.post&&milFree(g.post)>0)milEnter(c,g.post);}};
  for(const o of G.obSet){
    if(!o.natural)continue;const sz=OB[o.type].size||1,cx=o.x+sz/2,cy=o.y+sz/2;
    if(o.type==='tower'&&o.fort){const g=milGroup(cx,cy,1.8,{fixed:true,stay:true,post:o});milFill(rnd,g,['sniper','sniper'],2,0);cap(g);}   // 탑에서 내려오지 않는 저격수
    else if(o.type==='bunker'){const g=milGroup(cx,cy,2.2,{fixed:true,post:o});milFill(rnd,g,['lmg','lmg','assault','assault'],sz/2+1.6,.3);cap(g);}
    else if(o.type==='mortar'&&o.fort&&(o.lv|0)===1){const g=milGroup(cx,cy,2,{fixed:true});milFill(rnd,g,['lmg','assault','sniper'],2,.2);}
  }
  const F=G.fort;if(!F)return;
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const x=F.cx+sx*Math.round(F.IH*.5),y=F.cy+sy*Math.round(F.IH*.5),p=milSpot(rnd,x,y,3);if(p){const g=milGroup(p[0]+.5,p[1]+.5,6);milFill(rnd,g,milGuns(rnd,9,.25),4,.5);}}   // 섬 순찰대
  for(const v of F.villages){   // 마을 순찰대 + 집 거점
    const g=milGroup(v.x,v.y,8);milFill(rnd,g,milGuns(rnd,9+Math.floor(rnd()*4),.2),5,.5);
    for(const o of G.obSet){if(!o.natural||!['house','warehouse','apartment'].includes(o.type)||Math.hypot(o.x-v.x,o.y-v.y)>v.R+2||rnd()>.45)continue;milPostGroup(rnd,o);}
  }
  G.militia=G.militia.filter(g=>g.n>0);
}

/* ---- 95b_factions.js ---- */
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

/* ---- 96_camps.js ---- */
// ================= 버려진 캠프 · 추락 잔해 · 거점 철거 보상 =================
// 자연 생성: 버려진 캠프(철조망·모래주머니·천막·모닥불·보급 상자 1~2개·포탄 구덩이·폐건물, 자경단 깃대 0~1개)와
// 대형 잔해(추락한 헬리콥터·파손된 전투기 파편, 주변 금속 파편·구덩이). 자경단 거점(감시탑·벙커·기관총좌 등) 철거에도 보상을 준다.
const CAMP={perMap:16000,minGap:16};
OB.tent={n:'버려진 천막',size:2,hp:140,absorb:.4,block:true,demo:4,gain:{wood:[8,14]},desc:'누군가 버리고 간 낡은 천막. 해체하면 목재를 얻습니다.'};
OB.miltent={n:'자경단 텐트',size:2,hp:260,absorb:.5,block:true,demo:8,gain:{wood:[10,16],money:[25,60],bullets:[10,25]},desc:'자경단이 쓰는 검고 붉은 텐트. 온전한 상태로 남아 있습니다.'};
OB.campfire={n:'꺼진 모닥불',size:1,hp:30,absorb:0,block:false,demo:1.5,gain:{wood:[2,4]},desc:'식어 버린 모닥불 자리.'};
OB.milflag={n:'자경단 깃대',size:1,hp:90,absorb:.1,block:false,demo:3,gain:{money:[30,60],bullets:[15,35]},desc:'자경단이 영역 표시로 꽂아 둔 검은 깃발. 뽑아내면 약탈품을 얻습니다.'};
OB.scrap={n:'금속 파편',size:1,hp:80,absorb:.25,block:false,demo:3,gain:{metal:[10,18]},desc:'추락한 기체에서 떨어져 나온 금속 파편.'};
OB.wreckheli={n:'추락한 헬리콥터',size:3,hp:450,absorb:.6,block:true,demo:14,gain:{metal:[26,44]},desc:'불에 그을린 채 추락한 헬리콥터 잔해. 엄폐물이 되며 분해하면 금속이 나옵니다.'};
OB.wreckjet={n:'파손된 전투기',size:3,hp:520,absorb:.6,block:true,demo:16,gain:{metal:[30,50]},desc:'동체가 꺾인 전투기 파편. 엄폐물이 되며 분해하면 금속이 나옵니다.'};
const CAMPT=['tent','miltent','campfire','milflag','scrap','wreckheli','wreckjet'];
for(const k of CAMPT)OBDESC[k]=OB[k].desc;
LODH.tent=14;LODH.miltent=37;LODC.miltent=['#2b2b2e','#1b1b1e','#101012'];LODH.campfire=3;LODH.milflag=34;LODH.scrap=4;LODH.wreckheli=14;LODH.wreckjet=10;
LODC.tent=['#b3a578','#8e8159','#6a5f40'];LODC.campfire=['#4a4540','#363230','#262321'];LODC.milflag=['#2a2a2a','#1c1c1c','#121212'];LODC.scrap=['#9aa0a6','#757b81','#565b61'];
LODC.wreckheli=['#5d6b4a','#4a563a','#3b462e'];LODC.wreckjet=['#8a9096','#6f757c','#575c63'];
for(const k of CAMPT){SPR_TYPES.add(k);SPR_UNIFORM.add(k);}
// ---- 그리기 (SVG 굽기용 원본 · 실제 게임은 baked SVG 사용) ----
{const _dof=drawObFull;drawObFull=function(o){
  if(!CAMPT.includes(o.type))return _dof(o);
  const z=cam.z,fl=o.fl>0,L=c=>fl?'#fff':c,s=o.size,cxw=o.x+s/2,cyw=o.y+s/2,[sx,sy]=toS(cxw,cyw),t=o.type;
  const ell=(x,y,rx,ry,fill,line)=>{cx.fillStyle=fill;cx.beginPath();cx.ellipse(x,y,rx*z,ry*z,0,0,6.3);cx.fill();if(line){cx.strokeStyle=line;cx.lineWidth=Math.max(1,z);cx.stroke();}};
  if(t==='tent'||t==='miltent'){
    const mt=t==='miltent',P=mt?['#2e2e32','#1d1d20','#121214','#8a2a24','#16161a']:['#8e8159','#6a5f40','#b3a578','#8a6f4a','#2a251a'];
    shadowAt(cxw+.1,cyw+.1,24,10);
    const RH=mt?37:18,R0=pt(cxw-.85,cyw,RH),R1=pt(cxw+.85,cyw,RH),E00=pt(cxw-.85,cyw-.9,0),E10=pt(cxw+.85,cyw-.9,0),E01=pt(cxw-.85,cyw+.9,0),E11=pt(cxw+.85,cyw+.9,0);
    poly([E00,E10,R1,R0],L(P[0]),mt?'#050505':'#4a4129');
    poly([E10,E11,R1],L(P[1]),mt?'#050505':'#3a3322');
    poly([E01,E11,R1,R0],L(mt?'#3a3a40':P[2]),mt?'#050505':'#4a4129');
    if(mt){poly([R0,R1,pt(cxw+.85,cyw+.1,RH-2),pt(cxw-.85,cyw+.1,RH-2)],L(P[3]));poly([pt(cxw-.85,cyw+.9,0),pt(cxw+.85,cyw+.9,0),pt(cxw+.85,cyw+.9,3),pt(cxw-.85,cyw+.9,3)],L(P[3]));wline(pt(cxw,cyw,RH),pt(cxw,cyw,RH+13),'#222',1.6);cx.fillStyle=L('#111');cx.fillRect(sx,sy-(RH+13)*z,9*z,6*z);cx.fillStyle=L('#9c2a24');cx.fillRect(sx,sy-(RH+11)*z,9*z,1.6*z);}
    poly([pt(cxw+.85,cyw-.2,0),pt(cxw+.85,cyw+.25,0),pt(cxw+.85,cyw+.1,mt?24:10),pt(cxw+.85,cyw-.1,mt?24:10)],L(P[4]));
    poly([pt(cxw-.5,cyw+.55,4),pt(cxw-.1,cyw+.55,4),pt(cxw-.1,cyw+.62,9),pt(cxw-.5,cyw+.62,9)],L(mt?'#7a2420':P[3]));
    wline(pt(cxw-.85,cyw+.9,0),pt(cxw-1.2,cyw+1.15,0),'#5a4a2a',1);wline(pt(cxw+.85,cyw+.9,0),pt(cxw+1.2,cyw+1.15,0),'#5a4a2a',1);
  }else if(t==='campfire'){
    shadowAt(cxw,cyw,10,4);
    ell(sx,sy,9,4.4,L('#2c2a27'));
    for(let i=0;i<7;i++){const a=i*0.9+.3;ell(sx+Math.cos(a)*8*z,sy+Math.sin(a)*3.9*z-1*z,2.8,1.8,L(i%2?'#7c7770':'#625e58'),'#2a2825');}
    ell(sx,sy,5,2.4,L('#1a1816'));
    wline(pt(cxw-.2,cyw-.1,1),pt(cxw+.2,cyw+.1,2),L('#3a2a1a'),1.6);wline(pt(cxw-.2,cyw+.12,1),pt(cxw+.2,cyw-.1,2),L('#2a1e12'),1.6);
  }else if(t==='milflag'){
    shadowAt(cxw,cyw,8,3.4);
    ell(sx,sy,6,2.8,L('#6d6a62'),'#33312c');ell(sx+2*z,sy-1*z,3,1.6,L('#8a867c'));
    wline(pt(cxw,cyw,1),pt(cxw,cyw,36),L('#2a2a2a'),2);
    cx.fillStyle=L('#141414');cx.fillRect(sx,sy-36*z,17*z,11*z);cx.strokeStyle='#000';cx.lineWidth=Math.max(1,z);cx.strokeRect(sx,sy-36*z,17*z,11*z);
    cx.fillStyle=L('#9c2a24');cx.fillRect(sx,sy-33*z,17*z,2.6*z);
    cx.fillStyle=L('#d8d4c8');cx.beginPath();cx.arc(sx+8.5*z,sy-30.5*z,1.7*z,0,6.3);cx.fill();
    cx.fillStyle=L('#c8a34a');cx.beginPath();cx.arc(sx,sy-36.6*z,1.3*z,0,6.3);cx.fill();
  }else if(t==='scrap'){
    shadowAt(cxw,cyw,12,5);
    poly([pt(cxw-.35,cyw-.2,1),pt(cxw+.05,cyw-.35,1),pt(cxw+.2,cyw-.05,1),pt(cxw-.2,cyw+.1,1)],L('#9aa0a6'),'#4a4e52');
    poly([pt(cxw+.05,cyw+.05,2),pt(cxw+.4,cyw-.05,2),pt(cxw+.42,cyw+.28,3),pt(cxw+.1,cyw+.3,2)],L('#757b81'),'#3a3e42');
    poly([pt(cxw-.38,cyw+.12,1),pt(cxw-.1,cyw+.2,5),pt(cxw-.02,cyw+.38,1)],L('#a8aeb4'),'#454a4e');
    poly([pt(cxw+.12,cyw-.4,1),pt(cxw+.3,cyw-.28,4),pt(cxw+.34,cyw-.1,1)],L('#6a5a4a'),'#2e261c');
    cx.fillStyle='#d8a23a';cx.beginPath();cx.arc(sx+4*z,sy-2*z,1.1*z,0,6.3);cx.fill();
  }else if(t==='wreckheli'){
    ell(sx,sy,42,20,'rgba(10,8,6,.42)');shadowAt(cxw+.1,cyw+.1,40,17);
    wbox(cxw-.9,cyw-.55,cxw+.5,cyw+.45,2,13,L('#5d6b4a'),L('#4a563a'),L('#3b462e'),'#1f2418');
    wbox(cxw-1.3,cyw-.38,cxw-.9,cyw+.3,2,9,L('#4d5a3c'),L('#3b4a3a'),L('#2e3a2a'),'#1f2418');
    poly([pt(cxw-1.28,cyw+.31,4),pt(cxw-.92,cyw+.31,4),pt(cxw-.92,cyw+.31,8),pt(cxw-1.28,cyw+.31,7)],L('#223338'),'#11191b');
    wbox(cxw+.5,cyw-.12,cxw+1.45,cyw+.12,6,10,L('#566444'),L('#44503a'),L('#38442e'),'#1f2418');
    poly([pt(cxw+1.3,cyw,9),pt(cxw+1.55,cyw,20),pt(cxw+1.7,cyw,10)],L('#566444'),'#1f2418');
    wline(pt(cxw-.15,cyw,13),pt(cxw-.15,cyw,17),'#2a2a2a',1.6);
    wline(pt(cxw-.15,cyw,17),pt(cxw-1.2,cyw-.7,12),'#2c2f2a',2);wline(pt(cxw-.15,cyw,17),pt(cxw+.9,cyw+.75,10),'#2c2f2a',2);
    wline(pt(cxw+.5,cyw+1.05,.5),pt(cxw+1.4,cyw+.95,.5),'#2c2f2a',2);
    cx.fillStyle='rgba(20,16,12,.55)';cx.beginPath();cx.ellipse(sx-4*z,sy-12*z,9*z,3.4*z,0,0,6.3);cx.fill();
    wline(pt(cxw-.4,cyw+.46,5),pt(cxw+.3,cyw+.46,9),'rgba(180,90,40,.7)',1.2);
  }else if(t==='wreckjet'){
    ell(sx,sy,44,21,'rgba(10,8,6,.4)');shadowAt(cxw+.1,cyw+.1,42,17);
    poly([pt(cxw-.3,cyw+.25,4),pt(cxw+.5,cyw+.25,4),pt(cxw+.2,cyw+1.4,3),pt(cxw-.7,cyw+1.25,3)],L('#7d838a'),'#3a3e44');
    poly([pt(cxw-.2,cyw-.25,4),pt(cxw+.4,cyw-.25,4),pt(cxw+.25,cyw-.7,3),pt(cxw-.1,cyw-.6,3)],L('#7d838a'),'#3a3e44');
    wbox(cxw-1.15,cyw-.27,cxw+.95,cyw+.27,2,9,L('#9aa0a6'),L('#7c828a'),L('#5e646b'),'#30343a');
    poly([pt(cxw-1.15,cyw-.27,9),pt(cxw-1.5,cyw-.1,6),pt(cxw-1.35,cyw+.1,3),pt(cxw-1.15,cyw+.27,2),pt(cxw-1.15,cyw+.27,9)],L('#6a7078'),'#30343a');
    poly([pt(cxw-.6,cyw-.1,9),pt(cxw-.3,cyw-.1,9),pt(cxw-.2,cyw+.1,12),pt(cxw-.7,cyw+.1,11)],L('#223a44'),'#10181c');
    poly([pt(cxw+.65,cyw,9),pt(cxw+1.05,cyw,24),pt(cxw+1.35,cyw,10)],L('#8a9096'),'#30343a');
    cx.fillStyle='#b4423a';cx.beginPath();cx.arc(sx+9*z,sy-8*z,2.2*z,0,6.3);cx.fill();
    cx.fillStyle='rgba(22,18,14,.5)';cx.beginPath();cx.ellipse(sx-12*z,sy-6*z,10*z,3.4*z,0,0,6.3);cx.fill();
  }
};}
// ---- 철거 보상: 자연 생성 거점(감시탑·벙커·기관총좌·박격포)은 gain 이 없어 보상이 없었다 → 설치 비용의 55%를 돌려준다 ----
{const _ft=finishTask;finishTask=function(t){
  if(t&&t.kind==='demo'){
    const o=G.obst[t.idx],d=o&&OB[o.type];
    if(o&&o.natural&&!o.fun&&d&&!d.gain&&d.cost){
      const T=G.teams[t.team],got=[];
      for(const k of ['money','wood','metal','bullets']){const c=d.cost[k];if(!c)continue;const v=Math.max(1,Math.round(c*.55*(.85+Math.random()*.3)));T.res[k]+=v;got.push('+'+v+(RN[k]||k));}
      if(t.team===0&&got.length){G.lastGain='거점 해체 '+got.join(' ');G.gainShow=3;}
    }
  }
  return _ft(t);
};}
// ---- 생성 ----
function campFree(x,y,r,maxOb){
  let n=0;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    const xx=x+dx,yy=y+dy;if(!inb(xx,yy))return false;
    const i=yy*G.w+xx;if(G.tt[i]===2||G.tt[i]===4||G.road[i])return false;
    if(G.obst[i])if(++n>maxOb)return false;
  }
  return true;
}
function campPlace(r,type,cx0,cy0,rad,tries){
  for(let k=0;k<(tries||30);k++){
    const a=r()*6.283,d=r()*rad,x=Math.round(cx0+Math.cos(a)*d),y=Math.round(cy0+Math.sin(a)*d);
    if(inb(x,y)&&(!OB[type].size||OB[type].size<2||(x>0&&y>0))){const o=addOb(type,x,y);if(o)return o;}
  }
  return null;
}
function campCraters(r,cx0,cy0,rad,n){
  for(let k=0,m=0;k<n*6&&m<n;k++){
    const x=Math.round(cx0+(r()*2-1)*rad),y=Math.round(cy0+(r()*2-1)*rad);if(!inb(x,y))continue;
    const i=y*G.w+x;if(G.obst[i]||G.tt[i]===2||G.tt[i]===4||G.road[i]||G.trench[i])continue;G.trench[i]=255;m++;
    if(r()<.5){const dx=r()<.5?1:0,dy=1-dx,j=(y+dy)*G.w+x+dx;if(inb(x+dx,y+dy)&&!G.obst[j]&&G.tt[j]!==2&&G.tt[j]!==4&&!G.road[j]&&!G.trench[j])G.trench[j]=255;}
  }
}
// ---- 캠프 종류 정의 (새 종류는 addCampKind 로 추가) ----
const campOwn=(o,fac)=>{if(o){o.fac=fac;}return o;};
addCampKind({id:'abandoned',w:1,faction:null,build(r,x,y,camp){
  for(let k=0;k<rint(r,1,3);k++)campPlace(r,'tent',x,y,2.8,24);
  campPlace(r,'campfire',x,y,1.6,10);
}});
addCampKind({id:'militia',w:1,faction:'militia',build(r,x,y,camp){   // 온전한 검붉은 텐트, 감시탑·감시포 1~2개씩, 불 켜진 모닥불, 사방에 지뢰
  const F=camp.faction;
  for(let k=0;k<rint(r,1,2);k++)campOwn(campPlace(r,'miltent',x,y,2.8,24),F);
  camp.towers=[];for(let k=0;k<rint(r,1,2);k++){const o=campOwn(campPlace(r,'tower',x,y,3.6,24),F);if(o)camp.towers.push(o);}
  for(let k=0;k<rint(r,1,2);k++)campOwn(campPlace(r,'mortar',x,y,3.2,24),F);
  const cf=campPlace(r,'campfire',x,y,1.6,10);if(cf)cf.lit=true;
  for(let k=0,m=0;k<80&&m<rint(r,9,14);k++){const a=r()*6.283,d=1.5+r()*5.6;if(campOwn(addOb('mine',Math.round(x+Math.cos(a)*d),Math.round(y+Math.sin(a)*d)),F))m++;}
}});
function genCamps(r){
  G.camps=[];
  const w=G.w,h=G.h,n=Math.max(1,Math.round(w*h/CAMP.perMap)+(r()<.5?1:0)),sites=[];
  const pick=(rad,maxOb)=>{
    for(let t=0;t<120;t++){
      const x=rint(r,14,w-15),y=rint(r,14,h-15);
      if(sites.some(s=>Math.hypot(s[0]-x,s[1]-y)<CAMP.minGap+10))continue;
      if(campFree(x,y,rad,maxOb)){sites.push([x,y]);return [x,y];}
    }
    return null;
  };
  // 버려진 캠프
  for(let c=0;c<n;c++){
    const s=pick(5,5);if(!s)break;const [x,y]=s;
    const kind=pickCampKind(r),camp={x,y,flag:null,kind:kind.id,faction:kind.faction||null};G.camps.push(camp);
    // 철조망 고리(출입구 틈 2~3곳)
    const gaps=[r()*6.28,r()*6.28,r()*6.28],R=4.6;
    for(let k=0;k<22;k++){
      const a=k/22*6.283;if(gaps.some(g=>Math.abs(Math.atan2(Math.sin(a-g),Math.cos(a-g)))<.38))continue;
      const wx=Math.round(x+Math.cos(a)*R),wy=Math.round(y+Math.sin(a)*R);if(inb(wx,wy))addOb('wire',wx,wy);
    }
    for(let k=0;k<rint(r,2,4);k++)campPlace(r,'sandbag',x,y,3.4,12);
    kind.build(r,x,y,camp);
    const crates=rint(r,1,2);for(let k=0;k<crates;k++)campPlace(r,'crate',x,y,2.6,16);
    for(let k=0;k<rint(r,0,2);k++)campPlace(r,r()<.5?'shed':'ruin',x,y,3.4,30);
    if(r()<.35)campPlace(r,'house',x,y,3.4,30);
    for(let k=0;k<rint(r,2,4);k++)campPlace(r,'fence',x,y,4,12);
    if(r()<.5){camp.flag=campPlace(r,'milflag',x,y,1.6,16);}   // 자경단 전용 깃대 0~1개
    campCraters(r,x,y,5.6,rint(r,4,8));
  }
  // 추락 잔해: 지도마다 1~2곳
  const nc=1+(r()<.55?1:0);
  for(let c=0;c<nc;c++){
    const s=pick(4,3);if(!s)break;const [x,y]=s;
    const type=r()<.5?'wreckheli':'wreckjet',big=addOb(type,x-1,y-1);
    if(!big)continue;
    for(let k=0;k<rint(r,4,8);k++)campPlace(r,'scrap',x,y,5.2,12);
    campCraters(r,x,y,4.6,rint(r,2,5));
    if(r()<.5)campPlace(r,'rock',x,y,5,12);
  }
}
{const _gm=genMap;genMap=function(r){
  const res=_gm(r);
  try{if(!G.special&&!G.cfg.flat&&!G.cfg.noCamps)genCamps(mulberry(hashStr(G.cfg.seed+'#camp')()));}catch(e){console.error('캠프 생성 오류',e);}
  return res;
};}
// 캠프 세력 병력: 세력마다 spawnCamp 가 배치한다
{const _gc=genCivs;genCivs=function(){
  _gc();
  if(!G.camps||!G.camps.length||G.campMil)return;
  G.campMil=true;
  const rnd=mulberry(hashStr((G.cfg.seed||'')+'#campmil'));
  for(const c of G.camps){const f=c.faction&&FACTIONS[c.faction];if(f&&f.spawnCamp&&!G.cfg.noCampTroops)f.spawnCamp(rnd,c);}
  if(G.milTotal!=null)G.milTotal=G.civs.filter(c=>c.mil).length;
};}
