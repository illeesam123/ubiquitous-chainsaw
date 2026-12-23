// ================================================================
// 렌더: 투광등·탐색등 그리기 + 건축물 주변 빛 (밤·비·안개에서 보이도록)
// ================================================================
{const _fi=facilityIcon;facilityIcon=function(type){
  const bg='<rect x="1" y="1" width="94" height="48" rx="3" fill="#171a12"/>';
  if(type==='flood')return `<svg viewBox="0 0 96 50" role="img" aria-label="투광등">${bg}<path d="M34 38l14-6 14 6-14 6z" fill="#a3a69d" stroke="#2b2d28" stroke-width="1.5"/><path d="M44 36V16M52 36V16M44 30l8-6M52 30l-8-6M44 24l8-6" stroke="#6d726a" stroke-width="2" fill="none"/><path d="M28 10l20-8 20 8v8l-20 8-20-8z" fill="#33373a" stroke="#111315" stroke-width="1.5"/><path d="M33 12l8-3v6l-8 3zM44 9l8-3v6l-8 3zM55 12l8-3v6l-8 3z" fill="#fff6c8" stroke="#8a7e44" stroke-width="1"/><path d="M20 30l-9 11M48 30v14M76 30l9 11" stroke="#ffe9a0" stroke-width="2.4" opacity=".55"/></svg>`;
  if(type==='search')return `<svg viewBox="0 0 96 50" role="img" aria-label="탐색등">${bg}<path d="M30 40l16-7 16 7-16 7z" fill="#a3a69d" stroke="#2b2d28" stroke-width="1.5"/><path d="M42 38V22h8v16z" fill="#8d96a0" stroke="#262c32" stroke-width="1.5"/><path d="M36 20l12-6 12 6-12 6z" fill="#6f7882" stroke="#262c32" stroke-width="1.5"/><path d="M38 16l22-9 10 5-22 9z" fill="#b8c1c9" stroke="#2a3036" stroke-width="2"/><ellipse cx="66" cy="9.5" rx="3" ry="5.5" transform="rotate(-24 66 9.5)" fill="#fffbe0" stroke="#4a525a"/><path d="M70 8L94 -2v24z" fill="#fff" opacity=".28"/></svg>`;
  return _fi(type);
};}
// ---- 새 디자인(벡터 → SVG 스프라이트로 굽는다: tools/bake-lights.js) ----
// 투광등: 콘크리트 받침 + 철골 마스트 + 3구 램프 뱅크(양면 렌즈) / 탐색등: 받침 + 기둥 + 턴테이블, 회전하는 머리(요크 + 원통 + 렌즈)는 16방향 스프라이트
SPR_TYPES.add('flood');SPR_UNIFORM.add('flood');SPR_TYPES.add('search');SPR_UNIFORM.add('search');
function lightsEll(x,y,rx,ry){const o=[];for(let i=0;i<16;i++){const a=i/16*6.2832;o.push([x+Math.cos(a)*rx,y+Math.sin(a)*ry]);}return o;}
function drawFloodBody(o,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5,tc=(!o.natural&&o.team>=0)?TEAM_COL[o.team]:null;
  shadowAt(cxw+.1,cyw+.08,17,7);
  wbox(cxw-.32,cyw-.32,cxw+.32,cyw+.32,0,3.4,'#a3a69d',L('#80847b'),L('#62665e'),'#2b2d28');
  if(tc)wbox(cxw-.33,cyw-.33,cxw+.33,cyw+.33,1.2,2.6,tc,tc,tc,null);
  // 철골 마스트: 기둥 2개 + X 가새
  const lg=(dx,h0,h1,d1)=>wline(pt(cxw+dx,cyw+.1,h0),pt(cxw+dx*d1,cyw+.1*d1,h1),L('#5d625a'),2);
  lg(-.13,3.4,31,.6);lg(.13,3.4,31,.6);
  for(const [h0,h1] of [[6,14],[14,22],[22,30]]){
    const w0=.13-(h0-3.4)/27.6*.05,w1=.13-(h1-3.4)/27.6*.05;
    wline(pt(cxw-w0,cyw+.1,h0),pt(cxw+w1,cyw+.1,h1),L('#7a7f76'),1.1);wline(pt(cxw+w0,cyw+.1,h0),pt(cxw-w1,cyw+.1,h1),L('#7a7f76'),1.1);
  }
  wbox(cxw-.1,cyw-.1,cxw+.1,cyw+.1,3.4,31,'#8a8f86',L('#6d726a'),L('#52574f'),null);
  wbox(cxw-.2,cyw-.2,cxw+.2,cyw+.2,30,32,'#6d726a',L('#4f544c'),L('#3a3e37'),'#22241f');
  // 램프 뱅크
  wbox(cxw-.44,cyw-.13,cxw+.44,cyw+.13,32,40.5,'#4a4f4a',L('#33373a'),L('#23272a'),'#111315');
  const yb=cyw+.13+.004,xb=cxw+.44+.004;
  for(const a of [-.38,-.04,.3]){
    poly([pt(cxw+a,yb,33.4),pt(cxw+a+.14,yb,33.4),pt(cxw+a+.14,yb,39),pt(cxw+a,yb,39)],L('#fff6c8'),'#8a7e44',.8);
    poly([pt(cxw+a+.035,yb,35),pt(cxw+a+.105,yb,35),pt(cxw+a+.105,yb,37.6),pt(cxw+a+.035,yb,37.6)],L('#ffffff'));
  }
  poly([pt(xb,cyw-.07,33.4),pt(xb,cyw+.07,33.4),pt(xb,cyw+.07,39),pt(xb,cyw-.07,39)],L('#e6d98e'),'#8a7e44',.8);
  wline(pt(cxw,cyw,40.5),pt(cxw,cyw,50),L('#34383a'),1.2);cx.fillStyle=L('#e5493a');cx.beginPath();cx.arc(pt(cxw,cyw,50)[0],pt(cxw,cyw,50)[1],1.6*z,0,6.3);cx.fill();
}
function drawSearchBody(o,L){
  const z=cam.z,cxw=o.x+.5,cyw=o.y+.5,tc=(!o.natural&&o.team>=0)?TEAM_COL[o.team]:null;
  shadowAt(cxw+.1,cyw+.08,17,7);
  wbox(cxw-.34,cyw-.34,cxw+.34,cyw+.34,0,3,'#a3a69d',L('#80847b'),L('#62665e'),'#2b2d28');
  if(tc)wbox(cxw-.35,cyw-.35,cxw+.35,cyw+.35,1,2.2,tc,tc,tc,null);
  wbox(cxw-.2,cyw-.2,cxw+.2,cyw+.2,3,14,'#8d96a0',L('#6c7680'),L('#505a64'),'#262c32');
  wbox(cxw-.24,cyw-.24,cxw+.24,cyw+.24,11,14,'#a4adb7',L('#7f8993'),L('#5f6973'),'#262c32');   // 턴테이블 받침
  // 사다리 + 배전함
  for(const dx of [-.05,.05])wline(pt(cxw+dx,cyw+.205,3),pt(cxw+dx,cyw+.205,12),L('#444b52'),1);
  for(let h=5;h<12;h+=2.2)wline(pt(cxw-.05,cyw+.205,h),pt(cxw+.05,cyw+.205,h),L('#444b52'),.8);
  wbox(cxw+.21,cyw-.1,cxw+.31,cyw+.08,3,8,'#5d666f',L('#49515a'),L('#363d44'),'#1c2025');
  cx.fillStyle=L('#e5493a');const ph=pt(cxw+.31,cyw,6);cx.fillRect(ph[0]-.5*z,ph[1]-.5*z,1.6*z,1.6*z);
  poly(lightsEll(pt(cxw,cyw,14.5)[0],pt(cxw,cyw,14.5)[1],9*z,4.6*z),'#6f7882','#262c32',1);
}
// 머리: a = 보기 좌표 방향(라디안). 요크(U자 받침) + 원통 + 렌즈
function drawSearchHead(cxw,cyw,a,fl){
  const z=cam.z,L=c=>fl?'#fff':c,dx=Math.cos(a),dy=Math.sin(a),px=-dy,py=dx,H=22,front=(dx+dy)>=-.001;
  const c0=[cxw-dx*.26,cyw-dy*.26],c1=[cxw+dx*.3,cyw+dy*.3];
  // 요크: 좌우 기둥 + 아래 연결
  for(const sd of [-1,1]){
    wline(pt(cxw+px*.2*sd,cyw+py*.2*sd,14.5),pt(cxw+px*.2*sd,cyw+py*.2*sd,H),L('#59626b'),2.6);
  }
  wline(pt(cxw-px*.2,cyw-py*.2,14.5),pt(cxw+px*.2,cyw+py*.2,14.5),L('#59626b'),2.4);
  // 원통(캡슐)
  const a0=pt(c0[0],c0[1],H),a1=pt(c1[0],c1[1],H);
  wline(a0,a1,L('#2a3036'),12);wline(a0,a1,L('#b8c1c9'),9.4);wline([a0[0],a0[1]-2*z],[a1[0],a1[1]-2*z],L('#e9eef2'),2.6);wline([a0[0],a0[1]+2.4*z],[a1[0],a1[1]+2.4*z],L('#8b949c'),2);
  // 환기 줄무늬
  for(const k of [.2,.34,.48]){const q=pt(c0[0]+(c1[0]-c0[0])*k,c0[1]+(c1[1]-c0[1])*k,H+4.6);const q2=pt(c0[0]+(c1[0]-c0[0])*k,c0[1]+(c1[1]-c0[1])*k,H-4.6);wline(q,q2,L('#6f7882'),.8);}
  // 렌즈 (보는 쪽을 향할 때만 보인다)
  const ring=(r,rh)=>{const o=[];for(let i=0;i<16;i++){const t=i/16*6.2832,u=Math.cos(t)*r,v=Math.sin(t)*rh;o.push(pt(c1[0]+px*u,c1[1]+py*u,H+v));}return o;};
  if(front){poly(ring(.19,7.4),L('#4a525a'),'#1f2429',1);poly(ring(.155,6),L('#fffbe0'));poly(ring(.08,3.2),L('#ffffff'));}
  else{poly(ring(.17,6.6),L('#59626b'),'#262c32',1);}
}
{const _dof=drawObFull;drawObFull=function(o){
  const t=o.type;if(t!=='flood'&&t!=='search')return _dof(o);
  const fl=o.fl>0,L=c=>fl?'#fff':c;
  if(t==='flood')drawFloodBody(o,L);else drawSearchBody(o,L);
};}
// 탐색등 머리 스프라이트(16방향). 없으면 벡터로 직접 그린다.
function sprBakeSearchHead(q){const c=10.5;return sprRecord(()=>drawSearchHead(c,c,q*Math.PI/8,false),c,c);}
{const _d=drawOb;drawOb=function(o){
  const r=_d.apply(this,arguments);
  if(o.type==='search'&&!REC){
    const a=searchAng(o),va=vFace(a),q=((Math.round(va/(Math.PI/8))%16)+16)%16,e=sprGetX('sh|'+q);
    if(e&&e.ready&&!e.fail&&!(o.fl>0)){const [sx,sy]=toS(o.x+.5,o.y+.5);sprBlit(e,sx,sy,cam.z,false);}
    else drawSearchHead(o.x+.5,o.y+.5,a,o.fl>0);
  }
  return r;
};}
const LFX={cv:null,ctx:null,w:0,h:0,scale:.5};
function lightsDark(){return clamp(Math.max(WFX.night,WFX.rain*(.45+.2*WFX.storm),WFX.fog*.6,WFX.snow*.3),0,1);}
// 빛은 타일마다 할당된 밝기(lightGrid)를 그대로 칠한다 — 가시성 판정과 화면이 항상 같은 영역을 가리킨다.
function drawLightsFx(){
  if(!G||!G.obSet||!G.weather)return;
  const D=lightsDark();if(D<.04)return;
  const g=lightGrid(),tn=LIGHT.tn,cells=LIGHT.cells,w=G.w;if(!cells||!cells.length)return;
  const s=LFX.scale,bw=Math.max(1,Math.ceil(W*s)),bh=Math.max(1,Math.ceil(H*s));
  if(!LFX.cv||LFX.w!==bw||LFX.h!==bh){LFX.cv=document.createElement('canvas');LFX.cv.width=bw;LFX.cv.height=bh;LFX.ctx=LFX.cv.getContext('2d');LFX.w=bw;LFX.h=bh;}
  const b=LFX.ctx;b.setTransform(s,0,0,s,0,0);b.globalCompositeOperation='source-over';b.clearRect(0,0,W,H);
  const Q=8,buckets=[[],[]].map(()=>Array.from({length:Q+1},()=>[])),m=70*cam.z;
  for(let k=0;k<cells.length;k++){
    const i=cells[k],tx=i%w,ty=(i/w)|0,p=toS(tx+.5,ty+.5);
    if(p[0]<-m||p[0]>W+m||p[1]<-m||p[1]>H+m)continue;
    buckets[tn[i]][Math.max(1,Math.round(Math.min(1,g[i])*Q))].push(tx,ty);
  }
  const cols=['255,232,186','190,214,248'];
  for(let c=0;c<2;c++)for(let q=1;q<=Q;q++){
    const arr=buckets[c][q];if(!arr.length)continue;
    b.fillStyle=`rgba(${cols[c]},${(q/Q)*.42*D})`;b.beginPath();
    for(let k=0;k<arr.length;k+=2){
      const x=arr[k],y=arr[k+1],a=toS(x,y),bq=toS(x+1,y),cq=toS(x+1,y+1),d=toS(x,y+1);
      b.moveTo(a[0],a[1]);b.lineTo(bq[0],bq[1]);b.lineTo(cq[0],cq[1]);b.lineTo(d[0],d[1]);b.closePath();
    }
    b.fill();
  }
  // 탐색등 렌즈 점광(지상 22 높이)
  for(const o of G.obSet){
    if(o.type!=='search'||o.hp<=0)continue;
    const a=searchAng(o),l=pt(o.x+.5+Math.cos(a)*.3,o.y+.5+Math.sin(a)*.3,22);
    if(l[0]<-40||l[0]>W+40||l[1]<-40||l[1]>H+40)continue;
    const r=11*cam.z,lg=b.createRadialGradient(l[0],l[1],0,l[0],l[1],r);lg.addColorStop(0,`rgba(255,244,214,${.4*D})`);lg.addColorStop(1,'rgba(255,244,214,0)');
    b.fillStyle=lg;b.fillRect(l[0]-r,l[1]-r,r*2,r*2);
  }
  b.setTransform(1,0,0,1,0,0);
  cx.save();cx.setTransform(DPR,0,0,DPR,0,0);cx.globalCompositeOperation='screen';cx.globalAlpha=.9;cx.imageSmoothingEnabled=true;cx.filter='blur(2px)';cx.drawImage(LFX.cv,0,0,W,H);cx.restore();
}
{const _dw=drawWeatherOverlay;drawWeatherOverlay=function(){const r=_dw.apply(this,arguments);try{drawLightsFx();}catch(e){if(!LFX.err){LFX.err=1;console.error('lights',e);}}return r;};}

// ---- 어두운 상태: 적이 반투명해진다. 빛(밝은 타일)에 들어오거나 사격하면 또렷해진다 ----
// 표적 시인성 = 날씨·밤 시야 + (1-시야)×타일 밝기  → 0.3 이하는 거의 투명(최저 .14), 0.85 이상은 완전 불투명
function enemyVis(e){
  if(!G||!G.obSet||!G.weather)return 1;
  const ws=weatherSight();
  let t=1;
  if(ws<.999&&!isAllyT(e.team,0)&&!(e.reveal>0)&&!(e.muz>0)&&!(e.fl>0)){
    const s=ws+(1-ws)*lightAt(e.x,e.y);t=clamp((s-.3)/.55,.14,1);
  }
  const a=e._va==null?t:e._va+(t-e._va)*.18;e._va=a;return a;
}
{const _du=drawUnit;drawUnit=function(u){
  const a=enemyVis(u);if(a>=.99)return _du(u);
  const g=cx.globalAlpha;cx.globalAlpha=g*a;try{return _du(u);}finally{cx.globalAlpha=g;}
};}
{const _dv=drawVehicle;drawVehicle=function(v){
  const a=enemyVis(v);if(a>=.99)return _dv(v);
  const g=cx.globalAlpha;cx.globalAlpha=g*a;try{return _dv(v);}finally{cx.globalAlpha=g;}
};}

// ---- 폭설·폭우 실루엣: 조명 근처 대상은 덜 가려진다 / 보급 헬기도 같은 실루엣 규칙을 따른다 ----
// SILM: 현재 그리는 대상에 곱하는 실루엣 배율(1=그대로). 밝은 타일 위의 대상은 최대 85%까지 원래 색으로 돌아온다.
var SILM=1;
function silLitMul(x,y){if(WFX.sil<.01||!G||!G.obSet)return 1;return 1-.85*Math.min(1,lightAt(x,y)*1.3);}
for(const [nm,pos] of [['drawUnit',u=>[u.x,u.y]],['drawVehicle',v=>[v.x,v.y]],['drawOb',o=>[o.x+(o.size||1)/2,o.y+(o.size||1)/2]]]){
  const f=globalThis[nm]||eval(nm);
  const w=function(e){
    if(WFX.sil<.01)return f.apply(this,arguments);
    const p=pos(e);SILM=silLitMul(p[0],p[1]);
    try{return f.apply(this,arguments);}finally{SILM=1;}
  };
  eval(nm+'=w');
}
{const _dh=drawHeliPose;drawHeliPose=function(ps,col){
  const k=WFX.sil;if(k<.01)return _dh(ps,col);
  const m=1-k*silLitMul(ps.x,ps.y),g=cx.filter;
  cx.filter=`brightness(${m.toFixed(2)})`;
  try{return _dh(ps,col);}finally{cx.filter=g||'none';}
};}
