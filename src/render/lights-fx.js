// ================================================================
// 렌더: 투광등·탐색등 그리기 + 건축물 주변 빛 (밤·비·안개에서 보이도록)
// ================================================================
{const _fi=facilityIcon;facilityIcon=function(type){
  if(type==='flood')return `<svg viewBox="0 0 96 50" role="img" aria-label="투광등"><rect x="1" y="1" width="94" height="48" rx="3" fill="#171a12"/><path d="M48 44V20" stroke="#8a8f78" stroke-width="4"/><rect x="36" y="10" width="24" height="12" rx="2" fill="#e9e2b8" stroke="#6a705d" stroke-width="2"/><path d="M30 28L14 44M48 28v16M66 28l16 16" stroke="#ffe9a0" stroke-width="3" opacity=".7"/></svg>`;
  if(type==='search')return `<svg viewBox="0 0 96 50" role="img" aria-label="탐색등"><rect x="1" y="1" width="94" height="48" rx="3" fill="#171a12"/><path d="M40 44l4-22h8l4 22z" fill="#667078" stroke="#aab3bc" stroke-width="2"/><rect x="38" y="12" width="20" height="11" rx="3" fill="#d6dde6" stroke="#667078" stroke-width="2"/><path d="M58 17L90 4v26z" fill="#ffffff" opacity=".35"/></svg>`;
  return _fi(type);
};}
{const _dof=drawObFull;drawObFull=function(o){
  const t=o.type;if(t!=='flood'&&t!=='search')return _dof(o);
  const z=cam.z,fl=o.fl>0,L=c=>fl?'#fff':c,cxw=o.x+.5,cyw=o.y+.5,[sx,sy]=toS(cxw,cyw);
  shadowAt(cxw+.05,cyw+.04,9,4);
  if(t==='flood'){
    wline(pt(cxw,cyw,0),pt(cxw,cyw,26),L('#4a4f42'),2.6);
    wbox(cxw-.16,cyw-.16,cxw+.16,cyw+.16,0,3,L('#6d7261'),L('#4a4f42'),L('#33372d'),'#1c1e17');
    wbox(cxw-.3,cyw-.14,cxw+.3,cyw+.14,25,31,L('#f1ecc8'),L('#bdb68a'),L('#8a8460'),'#3d3a22');
    cx.fillStyle='rgba(255,246,200,.95)';cx.beginPath();cx.ellipse(sx,sy-25*z,5*z,2.2*z,0,0,6.3);cx.fill();
  }else{
    const a=searchAng(o),dx=Math.cos(a),dy=Math.sin(a);
    wbox(cxw-.2,cyw-.2,cxw+.2,cyw+.2,0,14,L('#8f98a2'),L('#667078'),L('#4a5259'),'#1c2023');
    wline(pt(cxw,cyw,14),pt(cxw,cyw,19),L('#4a5259'),3);
    wbox(cxw-.2,cyw-.2,cxw+.2,cyw+.2,19,26,L('#d6dde6'),L('#9aa3ad'),L('#6f7882'),'#2a2f34');
    wline(pt(cxw,cyw,23),pt(cxw+dx*.45,cyw+dy*.45,23),L('#e8edf2'),5);
    cx.fillStyle='rgba(255,255,240,.95)';const p=pt(cxw+dx*.5,cyw+dy*.5,23);cx.beginPath();cx.ellipse(p[0],p[1],3*z,2*z,0,0,6.3);cx.fill();
  }
};}
const LFX={cv:null,ctx:null,w:0,h:0,scale:.5};
function lightsDark(){return clamp(Math.max(WFX.night,WFX.rain*(.45+.2*WFX.storm),WFX.fog*.6,WFX.snow*.3),0,1);}
function drawLightsFx(){
  if(!G||!G.obSet||!G.weather)return;
  const D=lightsDark();if(D<.04)return;
  const s=LFX.scale,bw=Math.max(1,Math.ceil(W*s)),bh=Math.max(1,Math.ceil(H*s));
  if(!LFX.cv||LFX.w!==bw||LFX.h!==bh){LFX.cv=document.createElement('canvas');LFX.cv.width=bw;LFX.cv.height=bh;LFX.ctx=LFX.cv.getContext('2d');LFX.w=bw;LFX.h=bh;}
  const b=LFX.ctx;b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-over';b.clearRect(0,0,bw,bh);
  const o0=toS(0,0),ex=toS(1,0),ey=toS(0,1),mx=ex[0]-o0[0],my=ex[1]-o0[1],nx=ey[0]-o0[0],ny=ey[1]-o0[1];
  b.setTransform(s*mx,s*my,s*nx,s*ny,s*o0[0],s*o0[1]);b.globalCompositeOperation='lighter';
  const pad=10*64*cam.z,glow=(x,y,R,col,a)=>{const g=b.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(.55,`rgba(${col},${a*.38})`);g.addColorStop(1,`rgba(${col},0)`);b.fillStyle=g;b.beginPath();b.arc(x,y,R,0,6.2832);b.fill();};
  let n=0;
  for(const o of G.obSet){
    const t=o.type;if(LIGHT.skip.has(t)||o.hp<=0)continue;if(o.natural&&!OB[t].building)continue;
    const cxw=o.x+o.size/2,cyw=o.y+o.size/2,p=toS(cxw,cyw);
    if(p[0]<-pad||p[0]>W+pad||p[1]<-pad||p[1]>H+pad)continue;
    if(n++>260)break;
    if(t==='flood'){glow(cxw,cyw,LIGHT.flood.r,'255,244,208',.8*D);continue;}
    if(t==='search'){
      const R=LIGHT.search.r,a=searchAng(o),hf=LIGHT.search.half,g=b.createRadialGradient(cxw,cyw,.4,cxw,cyw,R);
      g.addColorStop(0,`rgba(236,245,255,${.9*D})`);g.addColorStop(.5,`rgba(228,240,255,${.42*D})`);g.addColorStop(1,'rgba(228,240,255,0)');
      b.fillStyle=g;b.beginPath();b.moveTo(cxw,cyw);b.arc(cxw,cyw,R,a-hf,a+hf);b.closePath();b.fill();
      glow(cxw,cyw,2.4,'255,244,210',.35*D);continue;
    }
    if(t==='lamp'){glow(cxw,cyw,LIGHT.lamp.r,'255,230,150',.45*D);continue;}
    glow(cxw,cyw,2.6+o.size*.5,'255,216,150',.3*D);
  }
  b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation='source-over';
  cx.save();cx.setTransform(DPR,0,0,DPR,0,0);cx.globalCompositeOperation='lighter';cx.imageSmoothingEnabled=true;cx.drawImage(LFX.cv,0,0,W,H);cx.restore();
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
