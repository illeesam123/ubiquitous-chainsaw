// ================================================================
// 시뮬: 조명 — 타일별 밝기 격자 · 투광등(flood) · 탐색등(search)
// ================================================================
// 밝은 타일에 있는 표적은 밤·비·안개에도 더 멀리서 보인다.
//  - 건축물 근처: 기본 약한 밝기 (반경 약 3칸)
//  - 투광등: 지름 13칸(반경 6.5)을 중심에서 가장자리로 줄어드는 그라데이션으로 밝힌다
//  - 탐색등: 반경 13칸 부채꼴이 계속 회전하며 비춘다 (중심에서 멀어질수록·부채꼴 가장자리일수록 약해짐)
// 사거리 판정(shotQ)은 날씨·밤으로 줄어든 시야를 '표적 타일 밝기'만큼 되돌려 쓴다: 실효 시야 = ws + (1-ws)·밝기
const LIGHT={g:null,tn:null,cells:null,t:-9,n:-1,gid:null,base:.34,flood:{r:6.5,a:1},search:{r:13,half:.4,rot:1.3,a:1},lamp:{r:4,a:.6},
  skip:new Set(['tree','rock','crate','rubble','rubble2','rubble3','fence','wire','sandbag','mine','mineAT','minePulse','minebox','ruin','heliport'])};
OB.flood={n:'투광등',hp:130,absorb:.3,block:false,demo:4,build:10,cost:{money:30,wood:4,metal:6}};
OB.search={n:'탐색등',hp:170,absorb:.35,block:false,demo:5,build:16,cost:{money:55,wood:6,metal:12}};
OBDESC.flood='사방을 밝히는 투광등. 지름 13칸을 중심이 가장 밝은 그라데이션으로 비춰, 밤·비·안개에도 이 안의 적이 더 멀리서 보입니다.';
OBDESC.search='회전하는 탐색등. 반경 13칸 부채꼴이 빠르게 돌며 비추고, 빛이 닿는 칸의 적은 밤·비·안개에도 더 멀리서 보입니다.';
BUILDS.splice(BUILDS.indexOf('medbay')+1,0,'flood','search');
LODH.flood=22;LODC.flood=['#e9e2b8','#9aa08a','#6a705d'];LODH.search=24;LODC.search=['#d6dde6','#8f98a2','#667078'];
function searchAng(o){return G.time*LIGHT.search.rot+(o.id|0)*1.7+o.x*.31;}
function lightGrid(){
  const L=LIGHT,w=G.w,h=G.h,n=G.obSet.size;
  if(L.g&&L.gid===G&&L.g.length===w*h&&G.time-L.t<.2&&G.time>=L.t&&L.n===n)return L.g;
  const ok=L.g&&L.gid===G&&L.g.length===w*h,g=ok?L.g:new Float32Array(w*h),tn=ok?L.tn:new Uint8Array(w*h);g.fill(0);tn.fill(0);L.g=g;L.tn=tn;L.gid=G;L.t=G.time;L.n=n;
  const put=(cx0,cy0,R,fn,cool)=>{
    const x0=Math.max(0,Math.floor(cx0-R)),x1=Math.min(w-1,Math.ceil(cx0+R)),y0=Math.max(0,Math.floor(cy0-R)),y1=Math.min(h-1,Math.ceil(cy0+R));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x+.5-cx0,dy=y+.5-cy0,d=Math.hypot(dx,dy);if(d>R)continue;const v=fn(dx,dy,d);if(v>g[y*w+x]){g[y*w+x]=v;tn[y*w+x]=cool?1:0;}}
  };
  for(const o of G.obSet){
    const t=o.type;if(L.skip.has(t)||o.hp<=0)continue;
    if(o.natural&&!OB[t].building)continue;
    const cxw=o.x+o.size/2,cyw=o.y+o.size/2;
    if(t==='flood'){const R=L.flood.r;put(cxw,cyw,R,(dx,dy,d)=>L.flood.a*(1-d/R));continue;}
    if(t==='search'){
      const R=L.search.r,a=searchAng(o),hf=L.search.half;
      put(cxw,cyw,R,(dx,dy,d)=>{
        if(d<1.1)return .55;
        let da=Math.atan2(dy,dx)-a;da=Math.abs(Math.atan2(Math.sin(da),Math.cos(da)));
        if(da>=hf)return 0;
        return L.search.a*(1-.8*d/R)*(1-.5*da/hf);
      },1);
      put(cxw,cyw,L.base*0+2.5,(dx,dy,d)=>L.base*(1-d/2.5));
      continue;
    }
    if(t==='lamp'){const R=L.lamp.r;put(cxw,cyw,R,(dx,dy,d)=>L.lamp.a*(1-d/R));continue;}
    const R=2.6+o.size*.5;
    put(cxw,cyw,R,(dx,dy,d)=>L.base*(1-d/R));
  }
  let n2=0;for(let i=0;i<g.length;i++)if(g[i]>.02)n2++;
  const cl=new Int32Array(n2);n2=0;for(let i=0;i<g.length;i++)if(g[i]>.02)cl[n2++]=i;L.cells=cl;
  return g;
}
function lightAt(x,y){
  const tx=Math.floor(x),ty=Math.floor(y);if(tx<0||ty<0||tx>=G.w||ty>=G.h)return 0;
  return lightGrid()[ty*G.w+tx];
}
// 밝은 타일에 드러난 표적은 피격 확률이 오른다. 시야가 나쁠 때(밤·비·안개)만 작동하고, 가산 보너스 +30% 이하 · 결과 명중률 95% 이하로 제한한다.
LIGHT.hit={k:.45,maxMul:.3,cap:.95};
function litAcc(acc,t){
  if(!t||!G||!G.obSet)return acc;
  const ws=weatherSight();if(ws>=.999)return acc;
  const Lv=lightAt(t.x,t.y);if(Lv<=.01)return acc;
  const H=LIGHT.hit,mul=1+Math.min(H.maxMul,H.k*Lv*(1-ws));
  return Math.min(acc*mul,Math.max(acc,H.cap));
}
// 표적 타일이 밝을수록 '유효 거리제곱'을 줄여 더 멀리서도 잡히게 한다 (맑은 낮에는 영향 없음)
{const _sq=shotQ;shotQ=function(a,b,q,lim,arc){
  if(b&&G&&G.obSet){const ws=weatherSight();if(ws<.999){const Lv=lightAt(b.x,b.y);if(Lv>.01){const f=ws/(ws+(1-ws)*Lv);q*=f*f;}}}
  return _sq(a,b,q,lim,arc);
};}
