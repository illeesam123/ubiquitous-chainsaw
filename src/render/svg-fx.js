// ================================================================
// 렌더: SVG 보조·캠프 이펙트·참호
// 합쳐진 모듈(원래 파일): 73_svg-misc.js, 97_camp-fx.js, 103_trench-svg.js
// ================================================================

/* ---- 73_svg-misc.js ---- */
// ================= 광석 · 동굴 입구 · 수직갱 뚜껑 · 투척물 드롭 → SVG 에셋 =================
// 절차적 그리기(drawOre 등)는 이제 에셋을 굽는 용도로만 쓰고(REC), 게임 안에서는 assets/sprites/*.svg 를 찍는다.
// 굽기: node tools/bake-misc.js  (비파괴 — 기존 에셋은 지우지 않는다)
const _doBase=drawOre;
function oreVar(x,y,k){return k===3?(hsh(x*3.1,y*1.3)>.5?0:1):((hsh(x*1.3,y*.7)*3)|0)%3;}
drawOre=function(x,y,i){
  if(REC)return _doBase(x,y,i);
  const k=G.ore[i],e=sprGetX('ore|'+k+'|'+oreVar(x,y,k));if(!sprOk(e))return;
  const z=cam.z,[sx,sy]=toS(x,y);sprBlit(e,sx,sy,z,true);
  const t=G.tasks.get(tkey('mine',i));
  if(t&&t.prog>0){const by=sy+16*z;cx.fillStyle='rgba(0,0,0,.6)';cx.fillRect(sx-12*z,by-30*z,24*z,4);cx.fillStyle='#d9ad4e';cx.fillRect(sx-12*z,by-30*z,24*z*(t.prog/t.work),4);}
};
const _dmBase=drawMouth;
drawMouth=function(x,y){if(REC)return _dmBase(x,y);const e=sprGetX('mouth|0');if(!sprOk(e))return;const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,true);};
const _dhBase=drawShaftHatch;
drawShaftHatch=function(x,y){if(REC)return _dhBase(x,y);const e=sprGetX('hatch|0');if(!sprOk(e))return;const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,true);};
function dropExpDraw(sx,sy,z,k){const col=EXP[k].col;
  cx.fillStyle='#2a2a24';cx.fillRect(sx-2.4*z,sy-7*z,4.8*z,6*z);cx.fillStyle=col;cx.fillRect(sx-2.4*z,sy-4.6*z,4.8*z,2.4*z);
  cx.fillStyle=k==='molotov'?'#ffb84a':'#bbb';cx.fillRect(sx-1*z,sy-9.5*z,2*z,2.6*z);}
// 덤불(바이옴 × 변형 4) · 지하 철로(연결 마스크 E1 W2 S4 N8)
const _dbuBase=drawBush;
function bushVar(x,y){return (hsh(x,y)*4)|0;}
drawBush=function(x,y){
  if(REC)return _dbuBase(x,y);
  const e=sprGetX('bush|'+G.biome+'|'+bushVar(x,y));if(!sprOk(e))return;
  const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,true);
};
const _durBase=drawUndRail,RAILD=[[1,0],[-1,0],[0,1],[0,-1]];
drawUndRail=function(x,y,i){
  if(REC)return _durBase(x,y,i);
  let m=0;for(let k=0;k<4;k++){const nx=x+RAILD[k][0],ny=y+RAILD[k][1];if(inb(nx,ny)&&G.urail[ny*G.w+nx]&&G.under[ny*G.w+nx])m|=1<<k;}
  const e=sprGetX('urail|'+m);if(!sprOk(e))return;
  const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,true);
};
function sprBakeMisc(){
  const o={},put=(k,fn,wx,wy)=>{const s=sprRecord(fn,wx,wy);if(s)o[k]=s;};
  const bake=(i0,kind,v,wx,wy)=>{const i=i0;const so=G.ore[i];G.ore[i]=kind;try{put('ore|'+kind+'|'+v,()=>_doBase(wx,wy,i),wx,wy);}finally{G.ore[i]=so;}};
  for(const kind of [1,2,3])for(let v=0;v<(kind===3?2:3);v++){
    let fx=0,fy=0;for(let a=8;a<60&&!fx;a++)for(let b=8;b<60;b++)if(oreVar(a,b,kind)===v){fx=a;fy=b;break;}
    bake(fy*G.w+fx,kind,v,fx,fy);
  }
  put('mouth|0',()=>_dmBase(10,10),10.5,10.5);
  put('hatch|0',()=>_dhBase(10,10),10.5,10.5);
  for(const k of EXPK)put('dropx|'+k,()=>dropExpDraw(0,0,1,k),0,0);
  for(let m=0;m<16;m++){const L=RAILD.filter((_,k)=>m>>k&1);put('urail|'+m,()=>railGfx(10,10,L.length?L:[],false),10.5,10.5);}
  for(const bk of BIOME_KEYS){G.biome=bk;for(let v=0;v<4;v++){let fx=0,fy=0;for(let a=8;a<80&&!fx;a++)for(let b=8;b<80;b++)if(bushVar(a,b)===v){fx=a;fy=b;break;}put('bush|'+bk+'|'+v,()=>_dbuBase(fx,fy),fx+.5,fy+.5);}}
  return o;
}

/* ---- 97_camp-fx.js ---- */
// ================= 불·연기 블룸 애니메이션 + 화염병 드론 SVG 표식 =================
// 켜진 모닥불·공방 굴뚝의 불/연기 입자는 98_vfx.js(통합 이미터)가 그린다. 여기서는 밤 조명과 굴뚝 좌표, 드론 SVG 표식을 맡는다.
// 화염병 드론의 병·불꽃은 SVG(dronefire|bottle, dronefire|flame)로 그린다.
const CHIM={0:[[3,-47]],1:[[11,-70],[34,-52]],2:[[6,-95],[35,-64]]};   // 공방 굴뚝 끝(앵커 기준, z=1 픽셀)
function fxGlow(sx,sy,r,rgb,a){
  const g=cx.createRadialGradient(sx,sy,0,sx,sy,r);
  g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(.45,`rgba(${rgb},${a*.4})`);g.addColorStop(1,`rgba(${rgb},0)`);
  cx.fillStyle=g;cx.fillRect(sx-r,sy-r,r*2,r*2);
}
// (연기·불 입자는 98_vfx.js 의 통합 이미터가 그린다)
{const _cl=collectLights;collectLights=function(){
  const L=_cl.apply(this,arguments),z=cam.z;
  for(const o of G.obSet)if(o.type==='campfire'&&o.lit){const [sx,sy]=toS(o.x+.5,o.y+.5);if(sx<-120||sx>W+120||sy<-120||sy>H+120)continue;L.push({x:sx,y:sy-4*z,r:(96+8*Math.sin(G.time*11+o.x))*z,a:.85,c:'255,170,80'});}
  return L;
};}
// ---- 화염병 드론 표식: 기존 절차 그리기 대신 SVG ----
{const _dv2=drawVehicle;drawVehicle=function(v){
  _dv2(v);
  if(v.type!=='drone'||v.dead||!droneArmed(v))return;
  const eb=sprGetX('dronefire|bottle'),ef=sprGetX('dronefire|flame');
  if(!sprOk(eb))return;
  const z=cam.z,[sx,sy]=toS(v.x,v.y),bob=Math.sin((v.anim||0)*7)*2*z,fl=.8+.2*Math.sin((v.anim||0)*14);
  sprBlit(eb,sx,sy-3*z+bob,z,false);
  if(sprOk(ef)){cx.globalAlpha=.7+.3*fl;sprBlit(ef,sx,sy-3*z+bob,z,false);cx.globalAlpha=1;}
};}

/* ---- 103_trench-svg.js ---- */
// ================= 참호 타일 SVG =================
// 참호는 이제 assets/sprites/trench_<팀>_<연결마스크>_<균열>.svg 한 장을 찍는다(tools/bake-trench.js 로 굽는다).
//  - 마스크: 서(1)·북(2)·동(4)·남(8) 이웃이 같은 층의 참호이면 비트가 선다(화면 기준).
//  - 깊이는 벽 높이(PIT_PX)만 낮게 그려 '파인 듯한' 착시를 주고, 칸 밖으로는 흙더미 입술만 나온다 → 경사면·다른 층에서도 형태가 깨지지 않는다.
//  - 물 찬 구덩이(애니메이션)와 파일이 아직 없을 때는 예전 벡터 그리기로 되돌아간다.
const TRSVG={on:true};
function trMask(x,y){
  const w=G.w,nb=(va,vb)=>{const [dx,dy]=unrotDir(va,vb),a=x+dx,b=y+dy;const q=inb(a,b)?G.trench[b*w+a]:0;return q>0&&q!==255&&trLvSame(x,y,a,b)?1:0;};
  return nb(-1,0)|nb(0,-1)<<1|nb(1,0)<<2|nb(0,1)<<3;
}
function trenchSvgOn(){if(!TRSVG.on||typeof SPRITE_MANIFEST==='undefined')return false;return !!SPRITE_MANIFEST['trench|1|0|0'];}
const _dttSvg=drawTrenchTile;
drawTrenchTile=function(x,y,v){
  if(REC||!TRSVG.on||(G.flood&&G.flood[y*G.w+x]))return _dttSvg(x,y,v);
  const hp=G.trenchHP[y*G.w+x]||0,e=sprGetX('trench|'+v+'|'+trMask(x,y)+'|'+(hp>0&&hp<80?1:0));
  if(!sprOk(e))return _dttSvg(x,y,v);
  const [sx,sy]=toS(x+.5,y+.5);sprBlit(e,sx,sy,cam.z,true);
};
